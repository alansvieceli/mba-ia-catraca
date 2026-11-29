import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

const configured = process.env.PARTNER_API_KEY;
const run = randomBytes(4).toString('hex');
let server;
let url;

before(async () => {
  delete process.env.PARTNER_API_KEY;
  // Atraso longo: nenhuma recusa ou aprovação muda as vagas no meio da rajada.
  process.env.GATEWAY_DELAY_FACTOR = '100';
  server = await start(0);
  url = `http://localhost:${server.address().port}/api/partner/events`;
});

after(async () => {
  if (configured !== undefined) process.env.PARTNER_API_KEY = configured;
  server?.close();
  await pool.end();
});

test('30 compras simultâneas por HTTP em cada um de 2 eventos novos de lotação 5: 5 vezes 202 e 25 vezes 409', async () => {
  for (let round = 1; round <= 2; round++) {
    const { rows: [{ id }] } = await pool.query(
      `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
       SELECT id, $1, now() + interval '1 day', 'Bar', 5, 100, 'published' FROM users
       WHERE email = 'organizador.a@catraca.local' RETURNING id`,
      [`Rajada HTTP ${run}`],
    );
    const statuses = await Promise.all(Array.from({ length: 30 }, async (_, i) => {
      const res = await fetch(`${url}/${id}/purchases`, {
        method: 'POST',
        headers: { 'x-api-key': 'catraca-parceiro-dev', 'content-type': 'application/json' },
        body: JSON.stringify({ buyerEmail: `carga${i}@example.com`, cardNumber: '4000000000000001' }),
      });
      await res.arrayBuffer();
      return res.status;
    }));
    assert.equal(statuses.filter((s) => s === 202).length, 5, `rodada ${round}: ${statuses}`);
    assert.equal(statuses.filter((s) => s === 409).length, 25, `rodada ${round}: ${statuses}`);
    const { rows: [{ n }] } = await pool.query(
      `SELECT count(*)::int AS n FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
      [id],
    );
    assert.equal(n, 5, `rodada ${round}`);
  }
});
