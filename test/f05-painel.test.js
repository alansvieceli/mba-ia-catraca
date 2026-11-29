import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { applySchema, pool } from '../src/db.js';
import { eventPanel } from '../src/panel.js';
import { seed } from '../src/seed.js';

const run = randomBytes(4).toString('hex');

before(async () => {
  await applySchema();
  await seed();
});

after(() => pool.end());

async function newEvent(capacity, status = 'published') {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, now() + interval '1 day', 'Bar', $2, 99900, $3 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`Painel ${run}`, capacity, status],
  );
  return id;
}
// "count" ingressos iguais, inseridos direto no banco, sem resposta do gateway por 1 hora.
async function insert(eventId, count, status, { channel = 'partner', price = 77700, used = false } = {}) {
  for (let i = 0; i < count; i++) {
    await pool.query(
      `INSERT INTO tickets (event_id, user_id, channel, status, code, price_cents, gateway_result, resolve_at, checked_in_at)
       VALUES ($1, (SELECT id FROM users WHERE $2::text = 'web' AND email = 'participante@catraca.local'),
               $2::text, $3, $4, $5, 'confirmed', now() + interval '1 hour', CASE WHEN $6::boolean THEN now() END)`,
      [eventId, channel, status, randomBytes(8).toString('hex'), price, used],
    );
  }
}

test('ingressos dos dois canais em todos os status dão os seis números', async () => {
  const id = await newEvent(40);
  await insert(id, 1, 'confirmed', { channel: 'web', price: 10000, used: true });
  await insert(id, 1, 'confirmed', { price: 15000, used: true });
  await insert(id, 1, 'confirmed', { channel: 'web', price: 100050 });
  await insert(id, 1, 'confirmed', { price: 20000 });
  await insert(id, 1, 'confirmed', { price: 5000 });
  await insert(id, 1, 'pending', { channel: 'web' });
  await insert(id, 2, 'pending');
  await insert(id, 6, 'declined');
  await insert(id, 7, 'cancelled');
  await insert(id, 1, 'refunded', { channel: 'web', used: true });
  await insert(id, 3, 'refunded');
  // Venda de outro evento não entra na conta.
  await insert(await newEvent(5), 2, 'confirmed', { used: true });
  assert.deepEqual(await eventPanel(id), {
    confirmed: 5, pending: 3, checkedIns: 2, availableSeats: 32, revenueCents: 150050, refunded: 4,
  });
});

test('sem ingresso, tudo zerado e as vagas iguais à lotação', async () => {
  for (const status of ['draft', 'published']) {
    assert.deepEqual(await eventPanel(await newEvent(3, status)), {
      confirmed: 0, pending: 0, checkedIns: 0, availableSeats: 3, revenueCents: 0, refunded: 0,
    });
  }
});

test('sem confirmados a Receita é zero, e estornado com marca não conta como check-in', async () => {
  const id = await newEvent(5);
  await insert(id, 1, 'pending');
  await insert(id, 1, 'refunded', { used: true });
  assert.deepEqual(await eventPanel(id), {
    confirmed: 0, pending: 1, checkedIns: 0, availableSeats: 4, revenueCents: 0, refunded: 1,
  });
});

test('evento cancelado tem 0 vagas disponíveis, com ou sem ingresso ocupando vaga', async () => {
  for (const sold of [0, 1]) {
    const id = await newEvent(5, 'cancelled');
    await insert(id, sold, 'confirmed');
    assert.equal((await eventPanel(id)).availableSeats, 0);
  }
});
