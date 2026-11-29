import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { cancelEvent } from '../src/cancel.js';
import { applySchema, pool } from '../src/db.js';
import { resolveDue } from '../src/gateway.js';
import { seed } from '../src/seed.js';

const run = randomBytes(4).toString('hex');

before(async () => {
  await applySchema();
  await seed();
});

after(() => pool.end());

async function newEvent(status = 'published') {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', 10, 10000, $2 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Cancela ${run}`, status],
  );
  return id;
}
// Ingresso inserido direto no banco, com aprovação do gateway só daqui a 1 hora. Devolve o código.
async function newTicket(eventId, status = 'pending', mark = null, db = pool) {
  const code = randomBytes(4).toString('hex').toUpperCase();
  await db.query(
    `INSERT INTO tickets (event_id, channel, status, code, price_cents, gateway_result, resolve_at, checked_in_at)
     VALUES ($1, 'partner', $2, $3, 10000, 'confirmed', now() + interval '1 hour', $4)`,
    [eventId, status, code, mark],
  );
  return code;
}
const tickets = async (eventId) =>
  (await pool.query('SELECT * FROM tickets WHERE event_id = $1 ORDER BY id', [eventId])).rows;
const statuses = async (eventId) => (await tickets(eventId)).map((t) => t.status);
const eventStatus = async (eventId) =>
  (await pool.query('SELECT status FROM events WHERE id = $1', [eventId])).rows[0].status;
// Antecipa o prazo do gateway dos ingressos dos eventos e roda uma volta do laço.
async function answer(...eventIds) {
  await pool.query(`UPDATE tickets SET resolve_at = now() - interval '1 minute' WHERE event_id = ANY($1)`, [eventIds]);
  await resolveDue();
}

// Outra transação executa hold e segura as travas. O cancelamento é disparado e, quando já está
// esperando por ela, release decide o desfecho; blocked é o processo do banco que está parado.
async function cancelWhileHeld(eventId, hold, release = (holder) => holder.query('COMMIT')) {
  const holder = await pool.connect();
  let attempt;
  try {
    await holder.query('BEGIN');
    await hold(holder);
    const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
    // O desfecho é guardado já, para uma rejeição não ficar sem tratamento.
    attempt = cancelEvent(eventId).then((value) => ({ value }), (error) => ({ error }));
    const waiting = async () =>
      (await pool.query('SELECT pid, query FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rows[0];
    let blocked;
    for (let i = 0; i < 200 && !(blocked = await waiting()); i++) await sleep(25);
    assert.ok(blocked, 'o cancelamento não está esperando a outra transação');
    await release(holder, blocked, attempt);
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  return attempt;
}

test('cada ingresso vai para o status do cancelamento, e os do evento vizinho ficam intactos', async () => {
  const id = await newEvent();
  const neighbor = await newEvent();
  const used = new Date('2020-01-01T00:00:00Z');
  for (const [status, mark] of [['confirmed'], ['confirmed', used], ['pending'], ['declined'], ['cancelled'], ['refunded', used]]) {
    await newTicket(id, status, mark);
  }
  await newTicket(neighbor, 'confirmed', used);
  await newTicket(neighbor, 'pending');
  const before = await tickets(id);
  const untouched = await tickets(neighbor);
  assert.equal(await cancelEvent(id), true);
  assert.equal(await eventStatus(id), 'cancelled');
  const expected = ['refunded', 'refunded', 'cancelled', 'declined', 'cancelled', 'refunded'];
  // Só o status muda: código, preço e marca de check-in ficam como estavam.
  assert.deepEqual(await tickets(id), before.map((ticket, i) => ({ ...ticket, status: expected[i] })));
  assert.equal(await eventStatus(neighbor), 'published');
  assert.deepEqual(await tickets(neighbor), untouched);
});

test('rascunho e evento já cancelado devolvem false, sem mudança', async () => {
  for (const status of ['draft', 'cancelled']) {
    const id = await newEvent(status);
    await newTicket(id, 'pending');
    assert.equal(await cancelEvent(id), false, status);
    assert.equal(await eventStatus(id), status);
    assert.deepEqual(await statuses(id), ['pending'], status);
  }
});

test('de dois cancelamentos simultâneos, um só age', async () => {
  const id = await newEvent();
  await newTicket(id, 'confirmed');
  assert.deepEqual((await Promise.all([cancelEvent(id), cancelEvent(id)])).sort(), [false, true]);
  assert.deepEqual(await statuses(id), ['refunded']);
});

test('falha no comando dos ingressos desfaz o cancelamento inteiro', async () => {
  const id = await newEvent();
  const held = await newTicket(id, 'confirmed');
  await newTicket(id, 'pending');
  // Com um ingresso preso por outra transação, o comando é interrompido no meio da execução.
  const { error } = await cancelWhileHeld(
    id,
    (holder) => holder.query('SELECT 1 FROM tickets WHERE code = $1 FOR UPDATE', [held]),
    async (holder, blocked, attempt) => {
      assert.match(blocked.query, /UPDATE tickets/);
      await pool.query('SELECT pg_cancel_backend($1)', [blocked.pid]);
      await attempt;
    },
  );
  assert.equal(error?.code, '57014', 'o cancelamento deveria falhar');
  assert.equal(await eventStatus(id), 'published');
  assert.deepEqual(await statuses(id), ['confirmed', 'pending']);
});

test('pendente confirmado por outra transação durante o cancelamento termina estornado', async () => {
  const id = await newEvent();
  const approved = await newTicket(id, 'pending');
  const refused = await newTicket(id, 'pending');
  await newTicket(id, 'pending');
  const { value } = await cancelWhileHeld(id, (holder) => holder.query(
    `UPDATE tickets SET status = CASE code WHEN $1 THEN 'confirmed' ELSE 'declined' END WHERE code IN ($1, $2)`,
    [approved, refused],
  ));
  assert.equal(value, true);
  assert.deepEqual(await statuses(id), ['refunded', 'declined', 'cancelled']);
});

test('ingresso inserido por quem segura o evento é cancelado junto', async () => {
  const id = await newEvent();
  const { value } = await cancelWhileHeld(id, async (holder) => {
    await holder.query('SELECT 1 FROM events WHERE id = $1 FOR UPDATE', [id]);
    await newTicket(id, 'pending', null, holder);
  });
  assert.equal(value, true);
  assert.deepEqual(await statuses(id), ['cancelled']);
});

test('resposta do gateway vencida depois do cancelamento não muda status', async () => {
  const id = await newEvent();
  const control = await newEvent();
  await newTicket(id, 'pending');
  await newTicket(id, 'confirmed');
  const declined = await newTicket(id, 'pending');
  await pool.query(`UPDATE tickets SET gateway_result = 'declined' WHERE code = $1`, [declined]);
  await newTicket(control, 'pending');
  await cancelEvent(id);
  await answer(id, control);
  assert.deepEqual(await statuses(id), ['cancelled', 'refunded', 'cancelled']);
  // O evento não cancelado mostra que a volta do laço aplicou as respostas vencidas.
  assert.deepEqual(await statuses(control), ['confirmed']);
});
