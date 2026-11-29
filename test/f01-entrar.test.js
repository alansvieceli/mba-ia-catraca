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

const request = (path, { cookie, ...options } = {}) =>
  fetch(url + path, { redirect: 'manual', ...options, headers: { ...options.headers, ...(cookie && { cookie }) } });
const post = (path, fields, options) => request(path, { ...options, method: 'POST', body: new URLSearchParams(fields) });
const login = (email, senha = 'catraca123') => post('/entrar', { email, senha });

test('GET /entrar mostra o formulário com email e senha', async () => {
  const res = await request('/entrar');
  assert.equal(res.status, 200);
  const html = await res.text();
  assert.match(html, /name="email"/);
  assert.match(html, /name="senha"/);
});

test('as três contas da seed entram e vão para a própria área', async () => {
  const targets = { 'organizador.a': '/organizador', 'organizador.b': '/organizador', participante: '/' };
  for (const [user, target] of Object.entries(targets)) {
    const res = await login(`${user}@catraca.local`);
    assert.equal(res.status, 303, user);
    assert.equal(res.headers.get('location'), target, user);
    const cookie = res.headers.get('set-cookie');
    assert.match(cookie, /^sid=[0-9a-f]{64};/);
    for (const flag of ['HttpOnly', 'SameSite=Lax', 'Path=/']) assert.ok(cookie.includes(flag), flag);
  }
});

test('o e-mail vale com outra caixa e com espaços nas pontas', async () => {
  const res = await login('  Participante@CATRACA.local ');
  assert.equal(res.status, 303);
});

test('credencial errada, campo ausente ou não texto respondem 401, sem cookie', async () => {
  const email = 'participante@catraca.local';
  const cases = {
    'senha errada': { body: new URLSearchParams({ email, senha: 'errada' }) },
    'e-mail desconhecido': { body: new URLSearchParams({ email: 'ninguem@exemplo.test', senha: 'catraca123' }) },
    'sem senha': { body: new URLSearchParams({ email }) },
    'sem e-mail': { body: new URLSearchParams({ senha: 'catraca123' }) },
    'e-mail repetido': { body: new URLSearchParams([['email', email], ['email', email], ['senha', 'catraca123']]) },
    'senha repetida': { body: new URLSearchParams([['email', email], ['senha', 'catraca123'], ['senha', 'catraca123']]) },
    'byte nulo': { body: new URLSearchParams({ email: `${email}\0`, senha: 'catraca123' }) },
    'sem corpo': {},
    'corpo JSON': { body: JSON.stringify({ email, senha: 'catraca123' }), headers: { 'content-type': 'application/json' } },
  };
  for (const [name, options] of Object.entries(cases)) {
    const res = await request('/entrar', { ...options, method: 'POST' });
    assert.equal(res.status, 401, name);
    assert.equal(res.headers.get('set-cookie'), null, name);
    assert.match(await res.text(), /E-mail ou senha inválidos/, name);
  }
});

test('o cabeçalho mostra os links ao visitante e o nome e o botão Sair a quem entrou', async () => {
  const visitor = await (await request('/')).text();
  assert.match(visitor, /<a href="\/entrar">Entrar<\/a>/);
  assert.match(visitor, /<a href="\/cadastro">Criar conta<\/a>/);
  assert.doesNotMatch(visitor, /action="\/sair"/);

  const cookie = (await login('participante@catraca.local')).headers.get('set-cookie').split(';')[0];
  const logged = await (await request('/', { cookie })).text();
  assert.match(logged, /Participante/);
  assert.match(logged, /action="\/sair"/);
  assert.doesNotMatch(logged, /href="\/entrar"/);
});

test('só o organizador tem no cabeçalho o link para a área de organizador', async () => {
  const header = async (user) => {
    const cookie = (await login(`${user}@catraca.local`)).headers.get('set-cookie').split(';')[0];
    return (await (await request('/', { cookie })).text()).split('</header>')[0];
  };
  assert.match(await header('organizador.a'), /<a href="\/organizador">Meus eventos<\/a>/);
  assert.doesNotMatch(await header('participante'), /href="\/organizador"/);
  assert.doesNotMatch(await (await request('/')).text(), /href="\/organizador"/);
});

test('entrar de novo no mesmo navegador invalida a sessão anterior', async () => {
  const first = (await login('organizador.a@catraca.local')).headers.get('set-cookie').split(';')[0];
  const fields = { email: 'participante@catraca.local', senha: 'errada' };
  assert.equal((await post('/entrar', fields, { cookie: first })).status, 401);
  assert.equal((await request('/organizador', { cookie: first })).status, 200, 'entrada errada mantém a sessão');

  const again = await post('/entrar', { ...fields, senha: 'catraca123' }, { cookie: first });
  assert.equal(again.status, 303);
  const second = again.headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/organizador', { cookie: second })).status, 403);

  const old = await request('/organizador', { cookie: first });
  assert.equal(old.status, 303);
  assert.equal(old.headers.get('location'), '/entrar');
});

test('depois de sair, o cookie antigo deixa de valer', async () => {
  const cookie = (await login('organizador.a@catraca.local')).headers.get('set-cookie').split(';')[0];
  assert.equal((await request('/organizador', { cookie })).status, 200);

  const out = await post('/sair', {}, { cookie });
  assert.equal(out.status, 303);
  assert.equal(out.headers.get('location'), '/');
  assert.match(out.headers.get('set-cookie'), /^sid=;.*Expires=Thu, 01 Jan 1970/);

  const old = await request('/organizador', { cookie });
  assert.equal(old.status, 303);
  assert.equal(old.headers.get('location'), '/entrar');
});

// O navegador não manda o cookie em POST vindo de outro site: a resposta não pode apagá-lo.
test('sair sem sessão redireciona e não mexe no cookie', async () => {
  const res = await post('/sair', {});
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/');
  assert.equal(res.headers.get('set-cookie'), null);
});
