import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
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

const post = (path, fields) =>
  fetch(url + path, { method: 'POST', redirect: 'manual', body: new URLSearchParams(fields) });
// Domínio próprio de cada execução: o banco é compartilhado com os outros arquivos de teste.
const domain = `${randomBytes(4).toString('hex')}.test`;
const accounts = async (email) =>
  (await pool.query('SELECT * FROM users WHERE lower(email) = lower($1)', [email])).rows;
const total = async () =>
  (await pool.query('SELECT count(*)::int AS n FROM users WHERE email LIKE $1', [`%${domain}`])).rows[0].n;

test('GET /cadastro mostra o formulário com nome, email e senha', async () => {
  const res = await fetch(`${url}/cadastro`);
  assert.equal(res.status, 200);
  const html = await res.text();
  for (const field of ['nome', 'email', 'senha']) assert.match(html, new RegExp(`name="${field}"`));
});

test('cadastro cria participante, grava só o hash e permite entrar', async () => {
  const email = `nova@${domain}`;
  const res = await post('/cadastro', { nome: ' Pessoa Nova ', email: ` Nova@${domain} `, senha: 'segredo123' });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/entrar');
  const [user] = await accounts(email);
  assert.equal(user.name, 'Pessoa Nova');
  assert.equal(user.email, email);
  assert.equal(user.role, 'participant');
  assert.match(user.password_hash, /^scrypt\$[0-9a-f]{32}\$[0-9a-f]{128}$/);
  assert.equal((await post('/entrar', { email, senha: 'segredo123' })).status, 303);
});

test('e-mail repetido, inclusive com outra caixa, responde 422 sem criar conta', async () => {
  const email = `repetido@${domain}`;
  assert.equal((await post('/cadastro', { nome: 'Um', email, senha: 'segredo123' })).status, 303);
  for (const again of [email, email.toUpperCase(), ` ${email} `]) {
    const res = await post('/cadastro', { nome: 'Outro', email: again, senha: 'outra123' });
    assert.equal(res.status, 422, again);
    assert.match(await res.text(), /E-mail já cadastrado/);
  }
  assert.equal((await accounts(email)).length, 1);
});

test('cadastros simultâneos do mesmo e-mail criam uma única conta', async () => {
  const email = `corrida@${domain}`;
  const statuses = await Promise.all(
    Array.from({ length: 10 }, async () => (await post('/cadastro', { nome: 'N', email, senha: 's' })).status),
  );
  assert.deepEqual(statuses.sort(), [303, ...Array(9).fill(422)]);
  assert.equal((await accounts(email)).length, 1);
});

test('campo ausente, vazio, não texto ou e-mail mal formado responde 422 sem criar conta', async () => {
  const ok = { nome: 'Nome', email: `invalido@${domain}`, senha: 'segredo123' };
  const cases = {
    'nome vazio': { ...ok, nome: '' },
    'nome só com espaços': { ...ok, nome: '   ' },
    'sem nome': { email: ok.email, senha: ok.senha },
    'sem e-mail': { nome: ok.nome, senha: ok.senha },
    'sem senha': { nome: ok.nome, email: ok.email },
    'senha vazia': { ...ok, senha: '' },
    'sem arroba': { ...ok, email: `invalido.${domain}` },
    'duas arrobas': { ...ok, email: `a@b@${domain}` },
    'espaço no meio': { ...ok, email: `in valido@${domain}` },
    'e-mail longo demais': { ...ok, email: `${randomBytes(4000).toString('hex')}@${domain}` },
    'nome repetido': [...Object.entries(ok), ['nome', 'Outro']],
    'byte nulo': { ...ok, nome: 'a\0b' },
    vazio: {},
  };
  const before = await total();
  for (const [name, fields] of Object.entries(cases)) {
    const res = await post('/cadastro', fields);
    assert.equal(res.status, 422, name);
    assert.match(await res.text(), /Preencha nome, e-mail válido e senha/, name);
  }
  assert.equal(await total(), before);
});

test('pedir papel de organizador no cadastro cria participante', async () => {
  const email = `papel@${domain}`;
  const res = await post('/cadastro', { nome: 'Papel', email, senha: 's', role: 'organizer', papel: 'organizer' });
  assert.equal(res.status, 303);
  assert.equal((await accounts(email))[0].role, 'participant');
});

test('nome com HTML sai escapado', async () => {
  const email = `html@${domain}`;
  await post('/cadastro', { nome: `<b>x</b> & "y" 'z'`, email, senha: 's' });
  const cookie = (await post('/entrar', { email, senha: 's' })).headers.get('set-cookie').split(';')[0];
  const html = await (await fetch(url, { headers: { cookie } })).text();
  assert.ok(html.includes('&lt;b&gt;x&lt;/b&gt; &amp; &quot;y&quot; &#39;z&#39;'));
  assert.ok(!html.includes('<b>x</b>'));
});
