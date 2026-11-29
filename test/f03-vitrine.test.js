import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { resolveDue } from '../src/gateway.js';
import { start } from '../src/server.js';

let server;
let url;
let a;
let p;
let q;
const run = randomBytes(4).toString('hex');

const request = (path, cookie, fields, method = fields ? 'POST' : 'GET') =>
  fetch(url + path, {
    method,
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });
const text = async (path, cookie) => (await request(path, cookie)).text();
const login = async (email, senha) =>
  (await request('/entrar', null, { email, senha })).headers.get('set-cookie').split(';')[0];

before(async () => {
  // Atraso longo: o ingresso fica pendente até o teste antecipar a resposta.
  process.env.GATEWAY_DELAY_FACTOR = '100';
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  a = await login('organizador.a@catraca.local', 'catraca123');
  p = await login('participante@catraca.local', 'catraca123');
  const email = `vitrine${run}@example.com`;
  await request('/cadastro', null, { nome: 'Outra', email, senha: 'segredo123' });
  q = await login(email, 'segredo123');
});

after(async () => {
  server?.close();
  await pool.end();
});

async function newEvent(name, capacity = 5, status = 'published') {
  const { rows: [{ id }] } = await pool.query(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents, status)
     SELECT id, $1, '2099-01-01T00:00:00Z', 'Bar', $2, 10000, $3 FROM users
     WHERE email = 'organizador.a@catraca.local' RETURNING id`,
    [`${name} ${run}`, capacity, status],
  );
  return id;
}
const buy = (id, cookie, cartao = '4000000000000001', extra = {}) =>
  request(`/eventos/${id}/comprar`, cookie, { cartao, ...extra });
const tickets = async (id) =>
  (await pool.query('SELECT * FROM tickets WHERE event_id = $1 ORDER BY id', [id])).rows;
// A linha de "Meus ingressos" que cita o código.
const line = async (cookie, code) =>
  (await text('/meus-ingressos', cookie)).split('\n').find((l) => l.includes(code));
const count = (html, part) => html.split(part).length - 1;

test('o participante recebe o formulário de compra; visitante e organizador não', async () => {
  const id = await newEvent('Formulario');
  const form = `action="/eventos/${id}/comprar"`;
  const mine = await text(`/eventos/${id}`, p);
  assert.ok(mine.includes(form) && mine.includes('name="cartao"'));
  const visitor = await text(`/eventos/${id}`);
  assert.ok(!visitor.includes('name="cartao"'));
  assert.match(visitor, /<a href="\/entrar">Entrar para comprar<\/a>/);
  const organizer = await text(`/eventos/${id}`, a);
  assert.ok(!organizer.includes('name="cartao"'));
  assert.ok(organizer.includes('Só participantes compram ingressos'));
});

test('visitante e organizador não compram', async () => {
  const id = await newEvent('Sem compra');
  const visitor = await buy(id);
  assert.equal(visitor.status, 303);
  assert.equal(visitor.headers.get('location'), '/entrar');
  assert.equal((await buy(id, a)).status, 403);
  assert.equal((await tickets(id)).length, 0);
});

test('a compra aparece pendente em "Meus ingressos" e depois confirmada', async () => {
  const id = await newEvent('Compra');
  const res = await buy(id, p, '4000000000000001', { quantidade: '3', status: 'confirmed', channel: 'partner' });
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), '/meus-ingressos');
  const [ticket, ...others] = await tickets(id);
  assert.equal(others.length, 0);
  assert.equal(ticket.channel, 'web');
  let item = await line(p, ticket.code);
  for (const part of ['<tr>', `Compra ${run}`, 'pendente', '</tr>']) assert.ok(item.includes(part), part);
  await pool.query(`UPDATE tickets SET resolve_at = now() - interval '1 minute' WHERE id = $1`, [ticket.id]);
  await resolveDue();
  item = await line(p, ticket.code);
  assert.ok(item.includes('confirmado') && !item.includes('pendente'));
  assert.match(await text('/', p), /<a href="\/meus-ingressos">Meus ingressos<\/a>/);
  for (const cookie of [a, undefined]) assert.ok(!(await text('/', cookie)).includes('href="/meus-ingressos"'));
});

test('cartão com espaços é aceito; fora dos 16 dígitos, repetido ou ausente não cria ingresso', async () => {
  const id = await newEvent('Cartao');
  const bad = [
    { cartao: '400000000000000' }, { cartao: '40000000000000011' }, { cartao: '400000000000000a' },
    { cartao: '4000-0000-0000-0001' }, { cartao: '' }, { x: '1' },
    [['cartao', '4000000000000001'], ['cartao', '4000000000000001']],
  ];
  for (const fields of bad) {
    const res = await request(`/eventos/${id}/comprar`, p, fields);
    assert.equal(res.status, 422, JSON.stringify(fields));
    const html = await res.text();
    assert.ok(html.includes('Informe um cartão com 16 dígitos'), JSON.stringify(fields));
    assert.ok(html.includes('name="cartao"'));
  }
  assert.equal((await tickets(id)).length, 0);
  assert.equal((await buy(id, p, ' 4000 0000 0000 0001 ')).status, 303);
  assert.equal((await tickets(id)).length, 1);
});

test('sem vaga, a página e a tentativa mostram "Ingressos esgotados", sem criar ingresso', async () => {
  const id = await newEvent('Cheio', 1);
  assert.equal((await buy(id, p)).status, 303);
  for (const cookie of [p, q, a, undefined]) {
    const html = await text(`/eventos/${id}`, cookie);
    assert.equal(count(html, 'Ingressos esgotados'), 1);
    assert.ok(!html.includes('name="cartao"'));
  }
  const res = await buy(id, q);
  assert.equal(res.status, 409);
  assert.equal(count(await res.text(), 'Ingressos esgotados'), 1);
  assert.equal((await tickets(id)).length, 1);
});

test('rascunho, cancelado e inexistente respondem 404 na compra, sem dado do evento', async () => {
  const hidden = [await newEvent('Rascunho', 5, 'draft'), await newEvent('Cancelado', 5, 'cancelled')];
  for (const id of [...hidden, 999999999, 'abc']) {
    for (const cartao of ['4000000000000001', '123']) {
      const res = await buy(id, p, cartao);
      assert.equal(res.status, 404, `${id} ${cartao}`);
      assert.ok(!(await res.text()).includes(run));
    }
  }
  for (const id of hidden) assert.equal((await tickets(id)).length, 0);
});

test('cada participante vê só os próprios ingressos, do mais novo ao mais antigo, com os cinco rótulos', async () => {
  const id = await newEvent('<b>Rotulos</b>\r\n', 10);
  const labels = {
    pending: 'pendente', confirmed: 'confirmado', declined: 'recusado', cancelled: 'cancelado', refunded: 'estornado',
  };
  for (const status of Object.keys(labels)) {
    await buy(id, p);
    await pool.query(
      'UPDATE tickets SET status = $2 WHERE id = (SELECT max(id) FROM tickets WHERE event_id = $1)',
      [id, status],
    );
  }
  await buy(id, q);
  const all = await tickets(id);
  const other = all.pop();
  const mine = await text('/meus-ingressos', p);
  for (const ticket of all) {
    const item = await line(p, ticket.code);
    assert.ok(item.startsWith('<tr>') && item.endsWith('</tr>'), item);
    assert.ok(item.includes(`&lt;b&gt;Rotulos&lt;/b&gt;`), item);
    assert.deepEqual(item.match(/pendente|confirmado|recusado|cancelado|estornado/g), [labels[ticket.status]]);
    assert.ok(!(await text('/meus-ingressos', q)).includes(ticket.code));
  }
  assert.ok(!mine.includes(other.code));
  assert.ok((await line(q, other.code)).includes('pendente'));
  const positions = all.map((ticket) => mine.indexOf(ticket.code));
  assert.deepEqual(positions, [...positions].sort((x, y) => y - x));
});

test('"Meus ingressos" sem compras, sem sessão e de organizador', async () => {
  const email = `nova${run}@example.com`;
  await request('/cadastro', null, { nome: 'Nova', email, senha: 'segredo123' });
  const cookie = await login(email, 'segredo123');
  assert.ok((await text('/meus-ingressos', cookie)).includes('Você ainda não tem ingressos'));
  const visitor = await request('/meus-ingressos');
  assert.equal(visitor.status, 303);
  assert.equal(visitor.headers.get('location'), '/entrar');
  assert.equal((await request('/meus-ingressos', a)).status, 403);
});
