import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

let server;
let url;

before(async () => {
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
});

after(async () => {
  server?.close();
  await pool.end();
});

// Inclui variações de caixa e barra final: o roteador as trata como o mesmo caminho.
const PATHS = ['/organizador', '/organizador/', '/organizador/eventos/1', '/Organizador', '/ORGANIZADOR/eventos/1'];

const request = (method, path, cookie) =>
  fetch(url + path, { method, redirect: 'manual', headers: cookie ? { cookie } : {} });

async function loggedAs(user) {
  const body = new URLSearchParams({ email: `${user}@catraca.local`, senha: 'catraca123' });
  const res = await fetch(`${url}/entrar`, { method: 'POST', redirect: 'manual', body });
  return res.headers.get('set-cookie').split(';')[0];
}

test('visitante é levado à entrada em toda a área de organizador', async () => {
  for (const path of PATHS) {
    for (const method of ['GET', 'POST']) {
      const res = await request(method, path);
      assert.equal(res.status, 303, `${method} ${path}`);
      assert.equal(res.headers.get('location'), '/entrar');
    }
  }
});

test('participante recebe 403 em toda a área de organizador', async () => {
  const cookie = await loggedAs('participante');
  for (const path of PATHS) {
    for (const method of ['GET', 'POST']) {
      const res = await request(method, path, cookie);
      assert.equal(res.status, 403, `${method} ${path}`);
    }
  }
});

test('organizador abre a própria área e passa pela restrição nos subcaminhos', async () => {
  const cookie = await loggedAs('organizador.b');
  const res = await request('GET', '/organizador', cookie);
  assert.equal(res.status, 200);
  assert.match(await res.text(), /Área do organizador/);
  assert.equal((await request('GET', '/organizador/nao-existe', cookie)).status, 404);
});
