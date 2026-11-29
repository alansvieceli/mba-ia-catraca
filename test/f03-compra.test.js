import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { applySchema, pool } from '../src/db.js';
import { updateEvent } from '../src/events.js';
import { resolveDue } from '../src/gateway.js';
import { seed } from '../src/seed.js';
import { availableSeats, purchase } from '../src/tickets.js';

const run = randomBytes(4).toString('hex');

before(async () => {
  // Atraso longo: nenhum ingresso daqui é resolvido sem o teste mandar.
  process.env.GATEWAY_DELAY_FACTOR = '100';
  await applySchema();
  await seed();
});

after(() => pool.end());

async function newEvent(capacity, status = 'published', price = 10000) {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', $2, $3, $4 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Compra ${run}`, capacity, price, status],
  );
  return id;
}
const tickets = async (eventId) =>
  (await pool.query('SELECT * FROM tickets WHERE event_id = $1 ORDER BY id', [eventId])).rows;
const buy = (eventId, end = '0001', extra) =>
  purchase({
    eventId, cardNumber: `400000000000${end}`, channel: 'partner', buyerEmail: 'ana@example.com', ...extra,
  });
// Antecipa a resposta do gateway das pendências do evento e a aplica.
async function answer(eventId) {
  await pool.query(`UPDATE tickets SET resolve_at = now() - interval '1 minute' WHERE event_id = $1 AND status = 'pending'`, [eventId]);
  await resolveDue();
}

test('os erros saem na ordem cartão, evento, vaga, e nenhum cria ingresso', async () => {
  const draft = await newEvent(1, 'draft');
  const cancelled = await newEvent(1, 'cancelled');
  const full = await newEvent(1);
  await buy(full);
  const badCards = ['400000000000000', '40000000000000011', '400000000000000a', '4000 0000 0000 0001', '', undefined, 4000000000000001];
  for (const eventId of [draft, full, 999999999]) {
    for (const cardNumber of badCards) {
      assert.deepEqual(await buy(eventId, '0001', { cardNumber }), { error: 'invalid_request' }, String(cardNumber));
    }
  }
  for (const eventId of [draft, cancelled, 999999999, 'abc', '99999999999999999999', '1.5', undefined]) {
    assert.deepEqual(await buy(eventId), { error: 'event_not_available' }, String(eventId));
  }
  assert.deepEqual(await buy(full), { error: 'sold_out' });
  assert.equal((await tickets(draft)).length, 0);
  assert.equal((await tickets(cancelled)).length, 0);
  assert.equal((await tickets(full)).length, 1);
});

test('a compra nasce pendente, com código, canal, comprador e sem o cartão gravado', async () => {
  const eventId = await newEvent(2);
  const { ticket } = await buy(String(eventId));
  assert.equal(ticket.status, 'pending');
  assert.equal(ticket.channel, 'partner');
  assert.equal(ticket.user_id, null);
  assert.equal(ticket.buyer_email, 'ana@example.com');
  assert.equal(ticket.price_cents, 10000);
  assert.equal(ticket.checked_in_at, null);
  assert.match(ticket.code, /^[ABCDEFGHJKLMNPQRSTUVWXYZ23456789]{8}$/);
  assert.ok(!JSON.stringify(await tickets(eventId)).includes('4000000000000001'));
});

test('pendente e confirmado ocupam vaga; a recusa libera', async () => {
  const eventId = await newEvent(2);
  assert.equal(await availableSeats(eventId), 2);
  await buy(eventId, '0001');
  await buy(eventId, '0002');
  assert.equal(await availableSeats(eventId), 0);
  assert.deepEqual(await buy(eventId), { error: 'sold_out' });
  await answer(eventId);
  assert.deepEqual((await tickets(eventId)).map((t) => t.status), ['confirmed', 'declined']);
  assert.equal(await availableSeats(eventId), 1);
  assert.ok((await buy(eventId)).ticket);
  assert.equal(await availableSeats(eventId), 0);
});

test('cancelado e refunded não ocupam vaga; evento cancelado ou inexistente tem zero vagas', async () => {
  const eventId = await newEvent(5);
  await buy(eventId);
  await buy(eventId);
  await pool.query(
    `UPDATE tickets SET status = CASE WHEN id = (SELECT min(id) FROM tickets WHERE event_id = $1)
     THEN 'cancelled' ELSE 'refunded' END WHERE event_id = $1`,
    [eventId],
  );
  assert.equal(await availableSeats(eventId), 5);
  await pool.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [eventId]);
  assert.equal(await availableSeats(eventId), 0);
  assert.equal(await availableSeats(999999999), 0);
});

test('mudar o preço não altera os ingressos já comprados', async () => {
  const eventId = await newEvent(3, 'published', 10000);
  await buy(eventId);
  assert.equal(
    await updateEvent(eventId, {
      name: `Compra ${run}`, startsAt: new Date('2099-01-01T00:00:00Z'), location: 'Bar', capacity: 3, priceCents: 15000,
    }),
    true,
  );
  await buy(eventId);
  assert.deepEqual((await tickets(eventId)).map((t) => t.price_cents), [10000, 15000]);
});

test('cada ingresso recebe um código próprio', async () => {
  const eventId = await newEvent(50);
  const bought = await Promise.all(Array.from({ length: 50 }, () => buy(eventId)));
  assert.equal(new Set(bought.map((b) => b.ticket.code)).size, 50);
});
