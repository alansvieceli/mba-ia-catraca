import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { seed } from '../src/seed.js';
import { start } from '../src/server.js';

let server;

// A subida aplica o schema e roda a seed pela primeira vez.
before(async () => {
  server = await start(0);
});

after(async () => {
  server?.close();
  await pool.end();
});

test('/health responde 200', async () => {
  const res = await fetch(`http://localhost:${server.address().port}/health`);
  assert.equal(res.status, 200);
});

test('rodar a seed de novo mantém as 3 contas, sem duplicar nem alterar', async () => {
  // Filtra pelos e-mails da seed: outros testes podem criar contas no mesmo banco.
  const emails = ['organizador.a', 'organizador.b', 'participante'].map((u) => `${u}@catraca.local`);
  const accounts = async () => {
    const { rows } = await pool.query('SELECT * FROM users WHERE email = ANY($1) ORDER BY email', [emails]);
    return rows;
  };
  const first = await accounts();
  await seed();
  assert.equal(first.length, 3);
  assert.deepEqual(await accounts(), first);
});
