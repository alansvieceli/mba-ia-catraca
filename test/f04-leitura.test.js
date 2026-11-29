import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';
import { purchase } from '../src/tickets.js';

const KEY = 'catraca-parceiro-dev';
const configured = process.env.PARTNER_API_KEY;
const run = randomBytes(4).toString('hex');
let server;
let url;

before(async () => {
  delete process.env.PARTNER_API_KEY;
  // Atraso longo: o status só muda quando o teste manda.
  process.env.GATEWAY_DELAY_FACTOR = '100';
  server = await start(0);
  url = `http://localhost:${server.address().port}/api/partner`;
});

after(async () => {
  if (configured !== undefined) process.env.PARTNER_API_KEY = configured;
  server?.close();
  await pool.end();
});

async function newEvent(name, { capacity = 5, status = 'published', startsAt = '2099-03-10T23:30:15Z' } = {}) {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, $2, 'Bar', $3, 12345, $4 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`${name} ${run}`, startsAt, capacity, status],
  );
  return id;
}

async function get(path) {
  const res = await fetch(url + path, { headers: { 'x-api-key': KEY } });
  assert.match(res.headers.get('content-type'), /^application\/json/, path);
  return { status: res.status, body: await res.json() };
}

const listed = async (id) => (await get('/events')).body.find((e) => e.id === String(id));

const buy = async (eventId, extra) =>
  (await purchase({ eventId, cardNumber: '4000000000000001', channel: 'partner', ...extra })).ticket;

test('a listagem responde 200 com as cinco chaves exatas e startsAt em -03:00', async () => {
  // 02:00 UTC cai no dia anterior em -03:00.
  const id = await newEvent('Lista', { capacity: 2, startsAt: '2099-03-11T02:00:15Z' });
  const { status, body } = await get('/events');
  assert.equal(status, 200);
  assert.ok(Array.isArray(body));
  assert.deepEqual(body.find((e) => e.id === String(id)), {
    id: String(id),
    name: `Lista ${run}`,
    startsAt: '2099-03-10T23:00:15-03:00',
    priceCents: 12345,
    availableSeats: 2,
  });
});

test('só publicado é listado, mesmo com data passada', async () => {
  const draft = await newEvent('Rascunho', { status: 'draft' });
  const cancelled = await newEvent('Cancelado', { status: 'cancelled' });
  const past = await newEvent('Passado', { startsAt: '2000-01-01T12:00:00Z' });
  assert.equal(await listed(draft), undefined);
  assert.equal(await listed(cancelled), undefined);
  assert.equal((await listed(past)).startsAt, '2000-01-01T09:00:00-03:00');
});

test('as vagas descontam pendentes e confirmados, e o esgotado continua listado com 0', async () => {
  const id = await newEvent('Vagas', { capacity: 5 });
  for (const status of ['pending', 'confirmed', 'declined', 'cancelled', 'refunded']) {
    const { id: ticketId } = await buy(id);
    await pool.query('UPDATE tickets SET status = $2 WHERE id = $1', [ticketId, status]);
  }
  assert.equal((await listed(id)).availableSeats, 3);
  const full = await newEvent('Esgotado', { capacity: 1 });
  await buy(full);
  assert.equal((await listed(full)).availableSeats, 0);
});

test('o ingresso dos dois canais é consultado com as cinco chaves exatas, status e checkedIn', async () => {
  const eventId = await newEvent('Consulta');
  const { rows: [{ id: userId }] } = await pool.query(
    `SELECT id FROM users WHERE email = 'participante@catraca.local'`,
  );
  for (const ticket of [await buy(eventId), await buy(eventId, { channel: 'web', userId })]) {
    const expected = {
      ticketId: String(ticket.id), code: ticket.code, eventId: String(eventId), status: 'pending', checkedIn: false,
    };
    assert.deepEqual(await get(`/tickets/${ticket.id}`), { status: 200, body: expected }, ticket.channel);
    await pool.query(`UPDATE tickets SET status = 'confirmed', checked_in_at = now() WHERE id = $1`, [ticket.id]);
    assert.deepEqual((await get(`/tickets/${ticket.id}`)).body, { ...expected, status: 'confirmed', checkedIn: true });
    for (const status of ['declined', 'cancelled', 'refunded']) {
      await pool.query('UPDATE tickets SET status = $2, checked_in_at = NULL WHERE id = $1', [ticket.id, status]);
      assert.deepEqual((await get(`/tickets/${ticket.id}`)).body, { ...expected, status });
    }
  }
});

test('ingresso inexistente, id inválido ou o código no lugar do id respondem 404', async () => {
  const { code } = await buy(await newEvent('Inexistente'));
  for (const id of ['999999999', '0', 'abc', '1.5', '99999999999999999999', code, '%00', '%E0%A4%A']) {
    assert.deepEqual(await get(`/tickets/${id}`), { status: 404, body: { error: 'ticket_not_found' } }, id);
  }
});
