import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { applySchema, pool, transaction } from '../src/db.js';
import { seed } from '../src/seed.js';
import { purchase } from '../src/tickets.js';

const run = randomBytes(4).toString('hex');

before(async () => {
  await applySchema();
  await seed();
});

after(() => pool.end());

async function newEvent(capacity) {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', $2, 100, 'published' FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Rajada ${run}`, capacity],
  );
  return id;
}
const occupied = async (eventId) =>
  (await pool.query(
    `SELECT count(*)::int AS n FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
    [eventId],
  )).rows[0].n;
const buy = (eventId) => purchase({ eventId, cardNumber: '4000000000000001', channel: 'partner' });

test('30 compras simultâneas em cada um de 5 eventos novos de lotação 5: 5 aceitas e 25 sem vaga', async () => {
  for (let round = 1; round <= 5; round++) {
    const eventId = await newEvent(5);
    const results = await Promise.all(Array.from({ length: 30 }, () => buy(eventId)));
    assert.equal(results.filter((r) => r.ticket).length, 5, `rodada ${round}`);
    assert.equal(results.filter((r) => r.error === 'sold_out').length, 25, `rodada ${round}`);
    assert.equal(await occupied(eventId), 5, `rodada ${round}`);
  }
});

test('a compra espera a transação que está ocupando a última vaga e é recusada', async () => {
  const eventId = await newEvent(1);
  const holder = await pool.connect();
  let attempt;
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT 1 FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    await holder.query(
      `INSERT INTO tickets (event_id, channel, code, price_cents, gateway_result, resolve_at)
       VALUES ($1, 'partner', $2, 100, 'confirmed', now() + interval '1 hour')`,
      [eventId, run],
    );
    const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
    let done = false;
    attempt = buy(eventId).finally(() => { done = true; });
    // Só confirma depois de ver a compra parada na trava desta transação (ou já respondida, o que reprova).
    const blocked = async () =>
      (await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rowCount > 0;
    for (let i = 0; i < 200 && !done && !(await blocked()); i++) await sleep(25);
    assert.equal(done, false, 'a compra respondeu sem esperar');
    assert.equal(await blocked(), true, 'a compra não está esperando a trava');
    await holder.query('COMMIT');
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  assert.deepEqual(await attempt, { error: 'sold_out' });
  assert.equal(await occupied(eventId), 1);
});

test('a queda da conexão no meio da transação a rejeita sem encerrar o processo', async () => {
  await assert.rejects(transaction(async (db) => {
    const { rows: [{ pid }] } = await db.query('SELECT pg_backend_pid() AS pid');
    // Entre duas consultas, a queda chega como evento "error" da conexão, não como falha de consulta.
    // Espera pelo "end" sem events.once, que registraria um ouvinte de "error" e esconderia a falta dele.
    const closed = new Promise((resolve) => db.once('end', resolve));
    await pool.query('SELECT pg_terminate_backend($1)', [pid]);
    await closed;
    await db.query('SELECT 1');
  }));
  assert.equal((await pool.query('SELECT 1 AS n')).rows[0].n, 1);
});
