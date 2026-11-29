import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

let server;
let url;
let a;
let b;
// Sufixo próprio de cada execução: o banco é compartilhado com os outros arquivos de teste.
const run = randomBytes(4).toString('hex');

const request = (path, cookie, fields) =>
  fetch(url + path, {
    method: fields ? 'POST' : 'GET',
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });

async function loggedAs(user) {
  const fields = { email: `${user}@catraca.local`, senha: 'catraca123' };
  return (await request('/entrar', null, fields)).headers.get('set-cookie').split(';')[0];
}

const form = (changes) => ({
  nome: `Criado ${run}`, inicio: '2099-03-10T21:00', local: 'Porão', lotacao: '2', preco: '100,00', ...changes,
});
const named = async (name) =>
  (await pool.query(
    'SELECT e.*, u.email FROM events e JOIN users u ON u.id = e.owner_id WHERE e.name = $1',
    [name],
  )).rows;

before(async () => {
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  a = await loggedAs('organizador.a');
  b = await loggedAs('organizador.b');
});

after(async () => {
  server?.close();
  await pool.end();
});

test('a lista tem o link de criação e o formulário tem os cinco campos', async () => {
  const list = await request('/organizador', a);
  assert.equal(list.status, 200);
  assert.match(await list.text(), /href="\/organizador\/eventos\/novo"/);
  const res = await request('/organizador/eventos/novo', a);
  assert.equal(res.status, 200);
  const html = await res.text();
  for (const field of ['nome', 'inicio', 'local', 'lotacao', 'preco']) {
    assert.match(html, new RegExp(`name="${field}"`));
  }
});

test('evento válido nasce rascunho, com o dono logado, mesmo que a requisição peça outra coisa', async () => {
  const { rows: [other] } = await pool.query(`SELECT id FROM users WHERE email = 'organizador.b@catraca.local'`);
  const res = await request('/organizador/eventos', a, form({ status: 'published', owner_id: other.id, preco: '150,00' }));
  assert.equal(res.status, 303);
  const [event] = await named(`Criado ${run}`);
  assert.equal(res.headers.get('location'), `/organizador/eventos/${event.id}`);
  assert.equal(event.status, 'draft');
  assert.equal(event.email, 'organizador.a@catraca.local');
  assert.equal(event.location, 'Porão');
  assert.equal(event.capacity, 2);
  assert.equal(event.price_cents, 15000);
  assert.equal(event.starts_at.toISOString(), '2099-03-11T00:00:00.000Z');
});

test('entrada inválida responde 422 com as mensagens, repete o preenchido e não cria', async () => {
  const name = `Invalido ${run}`;
  const cases = [
    [{ inicio: '2020-01-01T10:00' }, 'A data de início precisa estar no futuro'],
    [{ inicio: '2099-02-30T10:00' }, 'Informe uma data de início válida'],
    [{ lotacao: '0' }, 'A lotação deve ser um número inteiro de no mínimo 1'],
    [{ lotacao: '1.5' }, 'A lotação deve ser um número inteiro de no mínimo 1'],
    [{ preco: '0' }, 'Informe um preço em reais maior que zero'],
    [{ local: '' }, 'Informe o local do evento'],
  ];
  for (const [changes, message] of cases) {
    const res = await request('/organizador/eventos', a, form({ nome: name, ...changes }));
    assert.equal(res.status, 422, message);
    const html = await res.text();
    assert.ok(html.includes(message), message);
    assert.ok(html.includes(`value="${name}"`));
  }
  const empty = await request('/organizador/eventos', a, {});
  assert.equal(empty.status, 422);
  assert.match(await empty.text(), /Informe o nome do evento/);
  assert.deepEqual(await named(name), []);
});

test('o formulário devolvido no erro sai escapado', async () => {
  const res = await request('/organizador/eventos', a, form({ nome: '"><b>x</b>', preco: '0' }));
  const html = await res.text();
  assert.ok(html.includes('value="&quot;&gt;&lt;b&gt;x&lt;/b&gt;"'));
  assert.ok(!html.includes('<b>x</b>'));
});

test('cada organizador lista só os próprios eventos', async () => {
  await request('/organizador/eventos', b, form({ nome: `DoB ${run}` }));
  const listA = await (await request('/organizador', a)).text();
  const listB = await (await request('/organizador', b)).text();
  assert.ok(listA.includes(`Criado ${run}`));
  assert.ok(!listA.includes(`DoB ${run}`));
  assert.ok(listB.includes(`DoB ${run}`));
  assert.ok(!listB.includes(`Criado ${run}`));
});

test('cada linha da lista do organizador tem link para a gestão, data e situação', async () => {
  const [event] = await named(`Criado ${run}`);
  const list = await (await request('/organizador', a)).text();
  const item = list.split('\n').find((line) => line.includes(`Criado ${run}`));
  for (const part of [`href="/organizador/eventos/${event.id}"`, '10/03/2099 21:00', 'Rascunho']) {
    assert.ok(item.includes(part), part);
  }
});
