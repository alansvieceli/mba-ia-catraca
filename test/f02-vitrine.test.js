import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { findPublishedEvent, listPublishedEvents } from '../src/events.js';
import { start } from '../src/server.js';

let server;
let url;
let a;
const run = randomBytes(4).toString('hex');

const request = (path, cookie, fields, method = fields ? 'POST' : 'GET') =>
  fetch(url + path, {
    method,
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });
const text = async (path, cookie) => (await request(path, cookie)).text();
const status = async (path) => (await request(path)).status;
// A linha da vitrine que cita o nome.
const line = (html, name) => html.split('\n').find((l) => l.includes(name));

const form = (changes) => ({
  nome: `Vitrine ${run}`, inicio: '2099-03-10T21:00', local: `Terraco ${run}`, lotacao: '2', preco: '150,00', ...changes,
});

async function create(changes) {
  const res = await request('/organizador/eventos', a, form(changes));
  return Number(res.headers.get('location').split('/').at(-1));
}
const publish = (id) => request(`/organizador/eventos/${id}/publicar`, a, undefined, 'POST');

before(async () => {
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  const fields = { email: 'organizador.a@catraca.local', senha: 'catraca123' };
  a = (await request('/entrar', null, fields)).headers.get('set-cookie').split(';')[0];
});

after(async () => {
  server?.close();
  await pool.end();
});

test('rascunho e cancelado ficam fora da vitrine e respondem 404', async () => {
  const draft = await create({ nome: `Oculto ${run}` });
  const cancelled = await create({ nome: `Cancelado ${run}` });
  await pool.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [cancelled]);
  const home = await text('/');
  assert.ok(!home.includes(`Oculto ${run}`));
  assert.ok(!home.includes(`Cancelado ${run}`));
  for (const id of [draft, cancelled]) {
    assert.equal(await status(`/eventos/${id}`), 404);
    assert.equal(await findPublishedEvent(id), null);
  }
  assert.ok(!(await text(`/eventos/${draft}`)).includes(`Oculto ${run}`));
});

test('publicado aparece para visitante, com os dados na própria linha, e reflete a edição', async () => {
  const id = await create({});
  await publish(id);
  const item = line(await text('/'), `Vitrine ${run}`);
  for (const part of [`href="/eventos/${id}"`, '10/03/2099 21:00', `Terraco ${run}`, 'R$ 150,00']) {
    assert.ok(item.includes(part), part);
  }
  const page = await request(`/eventos/${id}`);
  assert.equal(page.status, 200);
  const html = await page.text();
  for (const part of [`Vitrine ${run}`, '10/03/2099 21:00', `Terraco ${run}`, 'R$ 150,00']) {
    assert.ok(html.includes(part), part);
  }

  await request(`/organizador/eventos/${id}`, a, form({
    nome: `Editado ${run}`, inicio: '2099-04-01T20:15', local: `Quintal ${run}`, preco: '175,50',
  }));
  const home = await text('/');
  assert.ok(!home.includes(`Vitrine ${run}`));
  for (const part of ['01/04/2099 20:15', `Quintal ${run}`, 'R$ 175,50']) {
    assert.ok(line(home, `Editado ${run}`).includes(part), part);
    assert.ok((await text(`/eventos/${id}`)).includes(part), part);
  }
});

test('quebra de linha no nome ou no local não parte a linha da vitrine', async () => {
  await publish(await create({ nome: `Duas\r\nlinhas ${run}`, local: `Rua\nsem fim ${run}` }));
  const item = line(await text('/'), `Duas linhas ${run}`);
  for (const part of [`Rua sem fim ${run}`, 'R$ 150,00', '</li>']) assert.ok(item.includes(part), part);
});

test('evento publicado continua na vitrine depois que a data passa', async () => {
  const id = await create({ nome: `Passado ${run}` });
  await publish(id);
  await pool.query(`UPDATE events SET starts_at = now() - interval '1 day' WHERE id = $1`, [id]);
  assert.ok((await text('/')).includes(`Passado ${run}`));
  assert.equal(await status(`/eventos/${id}`), 200);
});

test('vitrine e lista do organizador saem por data de início', async () => {
  // Criados fora de ordem (meio, último, primeiro): a ordem de criação não passa por ordem de data.
  const dates = { Meio: '2098-02-01T10:00', Ultimo: '2098-03-01T10:00', Primeiro: '2098-01-01T10:00' };
  const ids = {};
  for (const [name, inicio] of Object.entries(dates)) {
    ids[name] = await create({ nome: `${name} ${run}`, inicio });
    await publish(ids[name]);
  }
  const expected = [ids.Primeiro, ids.Meio, ids.Ultimo];
  const only = (list) => list.filter((id) => expected.includes(id));
  assert.deepEqual(only((await listPublishedEvents()).map((e) => e.id)), expected);
  const screens = { '/': /href="\/eventos\/(\d+)"/g, '/organizador': /href="\/organizador\/eventos\/(\d+)"/g };
  for (const [path, link] of Object.entries(screens)) {
    const html = await text(path, a);
    assert.deepEqual(only([...html.matchAll(link)].map((m) => Number(m[1]))), expected, path);
  }
  assert.ok(line(await text('/organizador', a), `Meio ${run}`).includes('Publicado'));
});

test('id inexistente ou mal formado responde 404', async () => {
  for (const bad of ['999999999', 'abc', '99999999999999999999', '1.5', '-1']) {
    assert.equal(await status(`/eventos/${bad}`), 404, bad);
  }
});

test('nome e local com HTML saem escapados em todas as telas', async () => {
  const id = await create({ nome: `<b>${run}</b>`, local: `<i>"${run}"</i>` });
  await publish(id);
  const name = `&lt;b&gt;${run}&lt;/b&gt;`;
  const location = `&lt;i&gt;&quot;${run}&quot;&lt;/i&gt;`;
  const pages = ['/', `/eventos/${id}`, `/organizador/eventos/${id}`, '/organizador'];
  for (const path of pages) {
    const html = await text(path, a);
    assert.ok(html.includes(name), path);
    if (path !== '/organizador') assert.ok(html.includes(location), path);
    assert.ok(!html.includes(`<b>${run}`) && !html.includes(`<i>"${run}`), path);
  }
});
