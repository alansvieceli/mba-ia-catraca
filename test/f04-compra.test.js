import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

const KEY = 'catraca-parceiro-dev';
const configured = process.env.PARTNER_API_KEY;
const run = randomBytes(4).toString('hex');
const EMAIL = '"buyerEmail":"ana@example.com"';
const CARD = '"cardNumber":"4000000000000001"';
const OK = `{${EMAIL},${CARD}}`;
let server;
let url;

before(async () => {
  delete process.env.PARTNER_API_KEY;
  // Atraso longo: o ingresso continua pendente durante o teste.
  process.env.GATEWAY_DELAY_FACTOR = '100';
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
});

after(async () => {
  if (configured !== undefined) process.env.PARTNER_API_KEY = configured;
  server?.close();
  await pool.end();
});

async function newEvent(capacity = 5, status = 'published') {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', $2, 10000, $3 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Parceiro ${run}`, capacity, status],
  );
  return id;
}

async function buy(eventId, body = OK, type = 'application/json', extra = {}) {
  const res = await fetch(`${url}/api/partner/events/${eventId}/purchases`, {
    method: 'POST',
    headers: { 'x-api-key': KEY, ...(type && { 'content-type': type }), ...extra },
    // Como bytes, o fetch não acrescenta um Content-Type por conta própria.
    // null: requisição sem corpo.
    body: body === null ? undefined : Buffer.from(body),
  });
  assert.match(res.headers.get('content-type'), /^application\/json/);
  return { status: res.status, body: await res.json() };
}

const tickets = async (eventId) =>
  (await pool.query('SELECT * FROM tickets WHERE event_id = $1 ORDER BY id', [eventId])).rows;

const invalid = { status: 422, body: { error: 'invalid_request' } };
const unavailable = { status: 404, body: { error: 'event_not_available' } };
const soldOut = { status: 409, body: { error: 'sold_out' } };

// Corpos que não passam: [corpo, Content-Type, cabeçalhos extras].
const BAD = [
  ['{"buyerEmail":'], ['x'], ['[]'], [`[${OK}]`], ['"texto"'], ['null'], [''], [null], ['{}'],
  [`{${EMAIL}}`], [`{${CARD}}`],
  ...['"ana"', '"ana@"', '"@example.com"', '"a b@example.com"', '"a@b@c"', '""', '123', 'null',
    '["ana@example.com"]', '"a\\u0000@example.com"'].map((email) => [`{"buyerEmail":${email},${CARD}}`]),
  ...['"123"', '"400000000000000"', '"40000000000000011"', '"4000 0000 0000 0001"', '"400000000000000a"', '""',
    '4000000000000001', '["4000000000000001"]', 'null'].map((card) => [`{${EMAIL},"cardNumber":${card}}`]),
  [OK, 'text/plain'], [OK, null], [OK, 'application/ld+json'],
  ['buyerEmail=ana@example.com&cardNumber=4000000000000001', 'application/x-www-form-urlencoded'],
  [OK, 'application/json; charset=latin1'],
  [OK, 'application/json', { 'content-encoding': 'compress' }],
  [`{${EMAIL},${CARD},"x":"${'a'.repeat(200_000)}"}`],
];

test('a compra responde 202 com as três chaves exatas, pendente e do canal de parceiro', async () => {
  const eventId = await newEvent();
  for (const type of ['application/json', 'application/json; charset=utf-8']) {
    const { status, body } = await buy(eventId, `{${EMAIL},${CARD},"userId":1,"channel":"web"}`, type);
    assert.equal(status, 202, type);
    const ticket = (await tickets(eventId)).at(-1);
    assert.deepEqual(body, { ticketId: String(ticket.id), code: ticket.code, status: 'pending' });
    assert.equal(ticket.status, 'pending');
    assert.equal(ticket.channel, 'partner');
    assert.equal(ticket.user_id, null);
    assert.equal(ticket.buyer_email, 'ana@example.com');
  }
  assert.equal((await tickets(eventId)).length, 2);
});

test('corpo que não dá para ler ou com campo inválido responde 422, antes do evento e da vaga', async () => {
  const open = await newEvent();
  const full = await newEvent(1);
  await buy(full);
  const draft = await newEvent(5, 'draft');
  const cancelled = await newEvent(5, 'cancelled');
  for (const eventId of [open, full, draft, cancelled, 999999999, 'abc', '%E0%A4%A']) {
    for (const [body, type, extra] of BAD) {
      assert.deepEqual(await buy(eventId, body, type, extra), invalid, `${eventId} ${body?.slice(0, 80)} ${type}`);
    }
  }
  assert.equal((await tickets(open)).length, 0);
  assert.equal((await tickets(full)).length, 1);
  assert.equal((await tickets(draft)).length, 0);
  assert.equal((await tickets(cancelled)).length, 0);
});

test('evento inexistente, rascunho ou cancelado responde 404, mesmo sem vaga', async () => {
  const events = [await newEvent(1, 'draft'), await newEvent(1, 'cancelled')];
  for (const eventId of events) {
    assert.deepEqual(await buy(eventId), unavailable, 'com vaga');
    await pool.query(
      `INSERT INTO tickets (event_id, channel, code, price_cents, gateway_result, resolve_at)
       VALUES ($1, 'partner', $2, 100, 'confirmed', now() + interval '1 hour')`,
      [eventId, `${run}${eventId}`],
    );
    assert.deepEqual(await buy(eventId), unavailable, 'sem vaga');
    assert.equal((await tickets(eventId)).length, 1);
  }
  for (const eventId of [999999999, 0, 'abc', '1.5', '99999999999999999999', '%00', '%E0%A4%A']) {
    assert.deepEqual(await buy(eventId), unavailable, String(eventId));
  }
});

test('sem vaga responde 409 e não cria ingresso', async () => {
  const eventId = await newEvent(1);
  assert.equal((await buy(eventId)).status, 202);
  assert.deepEqual(await buy(eventId), soldOut);
  await pool.query(`UPDATE tickets SET status = 'confirmed' WHERE event_id = $1`, [eventId]);
  assert.deepEqual(await buy(eventId), soldOut);
  assert.equal((await tickets(eventId)).length, 1);
});

test('compra com o e-mail e o cookie do participante não aparece em "Meus ingressos"', async () => {
  const eventId = await newEvent();
  const login = await fetch(`${url}/entrar`, {
    method: 'POST',
    redirect: 'manual',
    body: new URLSearchParams({ email: 'participante@catraca.local', senha: 'catraca123' }),
  });
  const cookie = login.headers.get('set-cookie').split(';')[0];
  const mine = async () => (await fetch(`${url}/meus-ingressos`, { headers: { cookie } })).text();

  const partner = await buy(
    eventId, `{"buyerEmail":"participante@catraca.local",${CARD}}`, 'application/json', { cookie },
  );
  assert.equal(partner.status, 202);
  const web = await fetch(`${url}/eventos/${eventId}/comprar`, {
    method: 'POST',
    redirect: 'manual',
    headers: { cookie },
    body: new URLSearchParams({ cartao: '4000000000000001' }),
  });
  assert.equal(web.status, 303);
  const [first, second] = await tickets(eventId);
  assert.equal(first.user_id, null);
  const html = await mine();
  assert.ok(!html.includes(partner.body.code));
  assert.ok(html.includes(second.code));
});
