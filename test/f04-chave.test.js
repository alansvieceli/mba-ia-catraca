import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

const KEY = 'catraca-parceiro-dev';
const configured = process.env.PARTNER_API_KEY;
let server;
let url;
let event;

before(async () => {
  delete process.env.PARTNER_API_KEY;
  server = await start(0);
  url = `http://localhost:${server.address().port}/api/partner`;
  ({ rows: [{ id: event }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', 5, 100, 'published' FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Chave ${randomBytes(4).toString('hex')}`],
  ));
});

after(async () => {
  if (configured !== undefined) process.env.PARTNER_API_KEY = configured;
  server?.close();
  await pool.end();
});

// As três rotas do contrato, como [método, caminho].
const routes = (eventId = event, ticketId = 1) => [
  ['GET', '/events'],
  ['POST', `/events/${eventId}/purchases`],
  ['GET', `/tickets/${ticketId}`],
];

function request([method, path], key, body = JSON.stringify({ buyerEmail: 'ana@example.com', cardNumber: '4000000000000001' }), type = 'application/json') {
  const headers = key === undefined ? {} : { 'x-api-key': key };
  if (method === 'GET') return fetch(url + path, { headers });
  return fetch(url + path, { method, headers: { ...headers, 'content-type': type }, body });
}

async function unauthorized(res, message) {
  assert.equal(res.status, 401, message);
  assert.match(res.headers.get('content-type'), /^application\/json/, message);
  assert.equal(await res.text(), '{"error":"unauthorized"}', message);
}

test('sem a chave certa, as três rotas respondem 401 e nada é criado', async () => {
  for (const key of [undefined, '', 'errada', `${KEY}x`, KEY.slice(0, -1), KEY.toUpperCase()]) {
    for (const route of routes()) await unauthorized(await request(route, key), `${route.join(' ')} com ${key}`);
  }
  const { rows: [{ n }] } = await pool.query('SELECT count(*)::int AS n FROM tickets WHERE event_id = $1', [event]);
  assert.equal(n, 0);
});

test('a chave é conferida antes do corpo, do evento e do ingresso', async () => {
  const [, purchase] = routes();
  for (const body of ['{"buyerEmail":', '{}']) await unauthorized(await request(purchase, undefined, body), body);
  for (const type of ['application/json', 'application/x-www-form-urlencoded']) {
    await unauthorized(await request(purchase, undefined, 'a'.repeat(200_000), type), `corpo grande, ${type}`);
  }
  for (const route of routes(999999999, 999999999)) await unauthorized(await request(route), route.join(' '));
});

test('PARTNER_API_KEY substitui a chave padrão, e vazia vale a padrão', async () => {
  try {
    process.env.PARTNER_API_KEY = 'outra-chave';
    for (const route of routes()) {
      await unauthorized(await request(route, KEY), route.join(' '));
      assert.notEqual((await request(route, 'outra-chave', '{}')).status, 401, route.join(' '));
    }
    process.env.PARTNER_API_KEY = '';
    for (const route of routes()) {
      await unauthorized(await request(route, ''), route.join(' '));
      assert.notEqual((await request(route, KEY, '{}')).status, 401, route.join(' '));
    }
  } finally {
    delete process.env.PARTNER_API_KEY;
  }
});
