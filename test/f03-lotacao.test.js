import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { pool } from '../src/db.js';
import { updateEvent } from '../src/events.js';
import { start } from '../src/server.js';

let server;
let url;
let a;
const run = randomBytes(4).toString('hex');

const request = (path, cookie, fields) =>
  fetch(url + path, {
    method: fields ? 'POST' : 'GET',
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });

before(async () => {
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  const fields = { email: 'organizador.a@catraca.local', senha: 'catraca123' };
  a = (await request('/entrar', null, fields)).headers.get('set-cookie').split(';')[0];
});

after(async () => {
  server?.close();
  await pool.end();
});

// Evento publicado do organizador A com um ingresso em cada status pedido.
async function newEvent(capacity, statuses) {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, '2099-01-01T00:00:00Z', 'Bar', $2, 10000, 'published' FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Lotacao ${run}`, capacity],
  );
  for (const status of statuses) await insertTicket(pool, id, status);
  return id;
}
const insertTicket = (db, eventId, status) =>
  db.query(
    `INSERT INTO tickets (event_id, channel, status, code, price_cents, gateway_result, resolve_at)
     VALUES ($1, 'partner', $2, $3, 10000, 'confirmed', now() + interval '1 hour')`,
    [eventId, status, randomBytes(8).toString('hex')],
  );
const row = async (id) => (await pool.query('SELECT * FROM events WHERE id = $1', [id])).rows[0];
const data = (capacity) => ({
  name: `Outro ${run}`, startsAt: new Date('2099-02-01T00:00:00Z'), location: 'Quintal', capacity, priceCents: 20000,
});

test('reduzir abaixo das ocupadas é rejeitado na tela, sem alterar campo algum', async () => {
  const id = await newEvent(5, ['pending', 'confirmed']);
  const before = await row(id);
  const res = await request(`/organizador/eventos/${id}`, a, {
    nome: `Outro ${run}`, inicio: '2099-02-01T10:00', local: 'Quintal', lotacao: '1', preco: '200,00',
  });
  assert.equal(res.status, 422);
  const html = await res.text();
  assert.ok(html.includes('A lotação não pode ser menor que as vagas ocupadas'));
  assert.ok(html.includes('value="Quintal"'), 'o formulário volta com o que foi enviado');
  assert.equal(await updateEvent(id, data(1)), false);
  assert.deepEqual(await row(id), before);
});

test('igualar as ocupadas e aumentar são aceitos', async () => {
  const id = await newEvent(5, ['pending', 'confirmed']);
  for (const capacity of [2, 9]) {
    assert.equal(await updateEvent(id, data(capacity)), true);
    assert.equal((await row(id)).capacity, capacity);
    assert.equal((await row(id)).name, `Outro ${run}`);
  }
});

test('recusado, cancelado e estornado não contam como vaga ocupada', async () => {
  const id = await newEvent(5, ['confirmed', 'declined', 'cancelled', 'refunded']);
  assert.equal(await updateEvent(id, data(1)), true);
  assert.equal((await row(id)).capacity, 1);
});

test('a redução simultânea a uma compra espera por ela e é rejeitada', async () => {
  const id = await newEvent(2, ['pending']);
  const holder = await pool.connect();
  let attempt;
  try {
    await holder.query('BEGIN');
    await holder.query('SELECT 1 FROM events WHERE id = $1 FOR UPDATE', [id]);
    await insertTicket(holder, id, 'pending');
    const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
    let done = false;
    attempt = updateEvent(id, data(1)).finally(() => { done = true; });
    const blocked = async () =>
      (await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rowCount > 0;
    for (let i = 0; i < 200 && !done && !(await blocked()); i++) await sleep(25);
    assert.equal(done, false, 'a edição respondeu sem esperar');
    assert.equal(await blocked(), true, 'a edição não está esperando a trava');
    await holder.query('COMMIT');
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  assert.equal(await attempt, false);
  assert.equal((await row(id)).capacity, 2);
});
