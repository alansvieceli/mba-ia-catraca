import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import pg from 'pg';

// Banco só deste arquivo: o laço do gateway resolve qualquer ingresso vencido que enxerga, então no
// banco compartilhado outro teste poderia resolver os daqui (e o reinício passaria sem o laço).
const database = `f03_gateway_${randomBytes(4).toString('hex')}`;
const admin = new pg.Client();
await admin.connect();
await admin.query(`CREATE DATABASE ${database}`);
process.env.PGDATABASE = database;

const { applySchema, pool } = await import('../src/db.js');
const { gatewayDecision, resolveDue } = await import('../src/gateway.js');
const { seed } = await import('../src/seed.js');

let event;

before(async () => {
  await applySchema();
  await seed();
  ({ rows: [{ id: event }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, 'Gateway', now() + interval '1 day', 'Bar', 100, 100, 'published' FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
  ));
});

after(async () => {
  await pool.end();
  await admin.query(`DROP DATABASE ${database} WITH (FORCE)`);
  await admin.end();
});

// Ingresso com resposta marcada para daqui a "seconds" (negativo: já vencida).
async function ticket(seconds, { status = 'pending', result = 'confirmed' } = {}) {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO tickets (event_id, channel, status, code, price_cents, gateway_result, resolve_at)
     VALUES ($1, 'partner', $2, $3, 100, $4, now() + $5 * interval '1 second') RETURNING id`,
    [event, status, randomBytes(4).toString('hex'), result, seconds],
  );
  return id;
}
const statusOf = async (id) => (await pool.query('SELECT status FROM tickets WHERE id = $1', [id])).rows[0].status;

const FAST = [2500, 3300];
const SLOW = [32000, 36000];
const CASES = [
  ['0001', 'confirmed', FAST], ['0002', 'declined', FAST], ['0003', 'confirmed', SLOW],
  ['0004', 'declined', SLOW], ['1234', 'declined', FAST], ['0000', 'declined', FAST],
];

test('sem GATEWAY_DELAY_FACTOR, ou vazia, o resultado e o atraso seguem o final do cartão', () => {
  const configured = process.env.GATEWAY_DELAY_FACTOR;
  try {
    for (const value of [undefined, '']) {
      if (value === undefined) delete process.env.GATEWAY_DELAY_FACTOR;
      else process.env.GATEWAY_DELAY_FACTOR = value;
      for (const [end, result, [min, max]] of CASES) {
        for (let draw = 0; draw < 5000; draw++) {
          const decision = gatewayDecision(`400000000000${end}`);
          assert.equal(decision.result, result, end);
          assert.ok(decision.delayMs >= min && decision.delayMs <= max, `${end}: ${decision.delayMs}`);
        }
      }
    }
  } finally {
    process.env.GATEWAY_DELAY_FACTOR = configured;
  }
});

test('o fator multiplica o atraso sorteado, vindo do parâmetro ou do ambiente', () => {
  const inside = (delay, [min, max], factor) => assert.ok(delay >= min * factor && delay <= max * factor, `${delay}`);
  inside(gatewayDecision('4000000000000001', 0.01).delayMs, FAST, 0.01);
  inside(gatewayDecision('4000000000000003', 0.01).delayMs, SLOW, 0.01);
  // Os testes rodam com o atraso encurtado.
  assert.equal(process.env.GATEWAY_DELAY_FACTOR, '0.01');
  inside(gatewayDecision('4000000000000003').delayMs, SLOW, 0.01);
});

test('resolveDue resolve só o pendente vencido, com o resultado gravado nele', async () => {
  const confirm = await ticket(-60);
  const decline = await ticket(-60, { result: 'declined' });
  const future = await ticket(3600);
  const others = {};
  for (const status of ['confirmed', 'declined', 'cancelled', 'refunded']) {
    others[status] = await ticket(-60, { status, result: status === 'confirmed' ? 'declined' : 'confirmed' });
  }
  await resolveDue();
  assert.equal(await statusOf(confirm), 'confirmed');
  assert.equal(await statusOf(decline), 'declined');
  assert.equal(await statusOf(future), 'pending');
  for (const [status, id] of Object.entries(others)) assert.equal(await statusOf(id), status);
});

// Sobe o app de verdade (porta 3000 do container de testes) sobre pendências deixadas no banco.
test('ao reiniciar, o app resolve a pendência vencida e mantém a que ainda não venceu', async () => {
  const due = await ticket(-60);
  const later = await ticket(1.5, { result: 'declined' });
  const future = await ticket(3600);
  assert.equal(await statusOf(due), 'pending');
  const app = spawn(process.execPath, ['src/server.js'], { stdio: ['ignore', 'ignore', 'inherit'] });
  try {
    const wait = async (id, expected) => {
      for (let i = 0; i < 100 && (await statusOf(id)) !== expected; i++) await sleep(100);
      assert.equal(await statusOf(id), expected);
    };
    await wait(due, 'confirmed');
    // Vence com o app no ar: só uma volta posterior do laço a resolve.
    await wait(later, 'declined');
    assert.equal(await statusOf(future), 'pending');
  } finally {
    const closed = new Promise((resolve) => app.once('exit', resolve));
    app.kill();
    await closed;
  }
});
