import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';
import { checkIn, checkInMessage } from '../src/checkin.js';
import { applySchema, pool } from '../src/db.js';
import { seed } from '../src/seed.js';

const STATUSES = ['pending', 'confirmed', 'declined', 'cancelled', 'refunded'];
const MARKS = [null, new Date()];
const EVENTS = ['published', 'cancelled'];
const ticket = (status, mark) => ({ status, checked_in_at: mark });
const run = randomBytes(4).toString('hex');

before(async () => {
  await applySchema();
  await seed();
});

after(() => pool.end());

test('sem ingresso do evento com o código: inválido, mesmo em evento cancelado', () => {
  for (const event of EVENTS) {
    assert.equal(checkInMessage(event, undefined), 'Ingresso inválido para este evento', event);
  }
});

test('evento cancelado vem antes de não confirmado, já utilizado e liberação', () => {
  for (const status of STATUSES) {
    for (const mark of MARKS) {
      assert.equal(checkInMessage('cancelled', ticket(status, mark)), 'Evento cancelado', `${status} ${mark}`);
    }
  }
});

test('ingresso não confirmado vem antes de já utilizado', () => {
  for (const status of STATUSES.filter((s) => s !== 'confirmed')) {
    for (const mark of MARKS) {
      assert.equal(checkInMessage('published', ticket(status, mark)), 'Ingresso não confirmado', `${status} ${mark}`);
    }
  }
});

test('confirmado: com marca já foi utilizado, sem marca a entrada é liberada', () => {
  assert.equal(checkInMessage('published', ticket('confirmed', new Date())), 'Ingresso já utilizado');
  assert.equal(checkInMessage('published', ticket('confirmed', null)), 'Entrada liberada');
});

async function newEvent(status = 'published') {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', 10, 10000, $2 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Porta ${run}`, status],
  );
  return id;
}
// Ingresso inserido direto no banco, sem resposta do gateway por 1 hora. Devolve o código.
async function newTicket(eventId, status = 'confirmed', mark = null) {
  const code = randomBytes(4).toString('hex').toUpperCase();
  await pool.query(
    `INSERT INTO tickets (event_id, channel, status, code, price_cents, gateway_result, resolve_at, checked_in_at)
     VALUES ($1, 'partner', $2, $3, 10000, 'confirmed', now() + interval '1 hour', $4)`,
    [eventId, status, code, mark],
  );
  return code;
}
const stored = async (code) =>
  (await pool.query('SELECT status, checked_in_at FROM tickets WHERE code = $1', [code])).rows[0];

test('a liberação grava a marca uma vez, sem mudar o status nem sobrescrever o instante', async () => {
  const id = await newEvent();
  const code = await newTicket(id);
  assert.equal(await checkIn(id, code), 'Entrada liberada');
  const first = await stored(code);
  assert.equal(first.status, 'confirmed');
  assert.ok(first.checked_in_at instanceof Date);
  assert.equal(await checkIn(id, code), 'Ingresso já utilizado');
  assert.deepEqual(await stored(code), first);
});

test('nas outras quatro situações nada é gravado', async () => {
  const open = await newEvent();
  const closed = await newEvent('cancelled');
  // Código de outro evento é inválido, inclusive quando o evento da página está cancelado.
  const cases = [
    [open, await newTicket(closed), 'Ingresso inválido para este evento'],
    [closed, await newTicket(open), 'Ingresso inválido para este evento'],
  ];
  for (const status of STATUSES) {
    cases.push([closed, await newTicket(closed, status), 'Evento cancelado']);
    if (status !== 'confirmed') cases.push([open, await newTicket(open, status), 'Ingresso não confirmado']);
  }
  const used = new Date('2020-01-01T00:00:00Z');
  cases.push([closed, await newTicket(closed, 'confirmed', used), 'Evento cancelado']);
  cases.push([open, await newTicket(open, 'refunded', used), 'Ingresso não confirmado']);
  cases.push([open, await newTicket(open, 'confirmed', used), 'Ingresso já utilizado']);
  for (const [eventId, code, message] of cases) {
    const previous = await stored(code);
    assert.equal(await checkIn(eventId, code), message, `${message} ${previous.status}`);
    assert.deepEqual(await stored(code), previous, `${message} ${previous.status}`);
  }
});

test('pontas e minúsculas são ignoradas; código vazio, ausente, repetido, partido ou com byte nulo é inválido', async () => {
  const id = await newEvent();
  const code = await newTicket(id);
  const split = `${code.slice(0, 4)} ${code.slice(4)}`;
  for (const input of ['', '   ', undefined, [code, code], 12345678, split, `${code}\0`, '\0']) {
    assert.equal(await checkIn(id, input), 'Ingresso inválido para este evento', JSON.stringify(input));
  }
  assert.equal((await stored(code)).checked_in_at, null);
  assert.equal(await checkIn(id, `  ${code.toLowerCase()}\t\r\n`), 'Entrada liberada');
});

test('20 chamadas simultâneas com o mesmo código liberam uma entrada só', async () => {
  const id = await newEvent();
  const code = await newTicket(id);
  const size = pool.options.max;
  // Abre todas as conexões do pool, uma por chamada simultânea, e anota quem são.
  const pids = (await Promise.all(Array.from({ length: size }, () =>
    pool.query('SELECT pg_backend_pid() AS pid, pg_sleep(0.1)')))).map(({ rows }) => rows[0].pid);
  // Fora do pool, que as chamadas ocupam inteiro.
  const holder = new pg.Client();
  const watcher = new pg.Client();
  await Promise.all([holder.connect(), watcher.connect()]);
  const waiting = async () => (await watcher.query(
    `SELECT count(*)::int AS n FROM pg_stat_activity WHERE pid = ANY($1) AND wait_event_type = 'Lock'`,
    [pids],
  )).rows[0].n;
  let attempts;
  try {
    // Com a linha do ingresso segura, nenhuma marca é gravada antes de todas as conexões estarem
    // paradas: sem a trava do evento, todas elas já teriam lido o ingresso ainda sem a marca.
    await holder.query('BEGIN');
    await holder.query('SELECT 1 FROM tickets WHERE code = $1 FOR UPDATE', [code]);
    attempts = Promise.all(Array.from({ length: 20 }, () => checkIn(id, code)));
    for (let i = 0; i < 200 && (await waiting()) < size; i++) await sleep(25);
    assert.equal(await waiting(), size, 'as chamadas não ficaram todas esperando');
    await holder.query('COMMIT');
  } finally {
    // Encerrar a conexão desfaz a transação que tenha ficado aberta.
    await Promise.all([holder.end(), watcher.end()]);
  }
  const messages = await attempts;
  assert.equal(messages.filter((m) => m === 'Entrada liberada').length, 1);
  assert.equal(messages.filter((m) => m === 'Ingresso já utilizado').length, 19);
});

test('o check-in espera a transação que cancela o evento e responde "Evento cancelado"', async () => {
  const id = await newEvent();
  const code = await newTicket(id);
  const holder = await pool.connect();
  let attempt;
  try {
    await holder.query('BEGIN');
    await holder.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [id]);
    const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
    let done = false;
    attempt = checkIn(id, code).finally(() => { done = true; });
    const blocked = async () =>
      (await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rowCount > 0;
    for (let i = 0; i < 200 && !done && !(await blocked()); i++) await sleep(25);
    assert.equal(done, false, 'o check-in respondeu sem esperar');
    assert.equal(await blocked(), true, 'o check-in não está esperando a trava');
    await holder.query('COMMIT');
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  assert.equal(await attempt, 'Evento cancelado');
  assert.equal((await stored(code)).checked_in_at, null);
});
