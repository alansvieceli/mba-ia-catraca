import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { pool } from '../src/db.js';
import { resolveDue } from '../src/gateway.js';
import { start } from '../src/server.js';
import { purchase } from '../src/tickets.js';

let server;
let url;
let a;
let b;
let participant;
const run = randomBytes(4).toString('hex');
// O evento e os ingressos do passo a passo: os testes rodam em ordem sobre eles.
let id;
let path;
let c1;
let c2;
let t3;
let t4;

const request = (target, cookie, fields, method = fields ? 'POST' : 'GET') =>
  fetch(url + target, {
    method,
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });

async function loggedAs(user) {
  const fields = { email: `${user}@catraca.local`, senha: 'catraca123' };
  return (await request('/entrar', null, fields)).headers.get('set-cookie').split(';')[0];
}

const form = (changes) => ({
  nome: `Entrada ${run}`, inicio: '2099-03-10T21:00', local: 'Bar', lotacao: '2', preco: '100,00', ...changes,
});
async function newEvent(cookie, changes) {
  const location = (await request('/organizador/eventos', cookie, form(changes))).headers.get('location');
  await request(`${location}/publicar`, cookie, undefined, 'POST');
  return Number(location.split('/').at(-1));
}

// Antecipa a resposta do gateway das pendências do evento e a aplica.
async function answer(eventId) {
  await pool.query(`UPDATE tickets SET resolve_at = now() - interval '1 minute' WHERE event_id = $1 AND status = 'pending'`, [eventId]);
  await resolveDue();
}
const partnerBuy = async (eventId, end = '0001') =>
  (await purchase({ eventId, cardNumber: `400000000000${end}`, channel: 'partner', buyerEmail: 'ana@example.com' })).ticket.code;
const marked = async (code) =>
  (await pool.query('SELECT checked_in_at IS NOT NULL AS yes FROM tickets WHERE code = $1', [code])).rows[0].yes;
const page = async () => (await request(path, a)).text();

// A abertura do painel, cada número e o fechamento ficam em linhas próprias.
function assertPanel(html, [confirmed, pending, checkedIns, seats, revenue, refunded]) {
  const lines = html.split('\n');
  const from = lines.indexOf('<table id="painel">');
  assert.ok(from >= 0, 'sem a linha de abertura do painel');
  assert.deepEqual(lines.slice(from + 1, lines.indexOf('</table>', from) + 1), [
    `<tr><th>Confirmados</th><td>${confirmed}</td></tr>`,
    `<tr><th>Pendentes</th><td>${pending}</td></tr>`,
    `<tr><th>Check-ins</th><td>${checkedIns}</td></tr>`,
    `<tr><th>Vagas disponíveis</th><td>${seats}</td></tr>`,
    `<tr><th>Receita</th><td>${revenue}</td></tr>`,
    `<tr><th>Estornados</th><td>${refunded}</td></tr>`,
    '</table>',
  ]);
}
function assertForm(html, eventId = id) {
  assert.ok(html.includes(`<form method="post" action="/organizador/eventos/${eventId}/checkin">`));
  assert.equal(html.split('name="codigo"').length, 2);
}
// A mensagem ocupa uma linha inteira do HTML; sem mensagem, o elemento não existe.
const message = (html) => html.match(/^<p id="checkin-resultado">([^<]*)<\/p>$/m)?.[1];

async function checkin(codigo, expected) {
  const res = await request(`${path}/checkin`, a, { codigo });
  assert.equal(res.status, 200, codigo);
  const html = await res.text();
  assert.equal(message(html), expected, codigo);
  return html;
}

before(async () => {
  // Atraso longo: o ingresso fica pendente até o teste antecipar a resposta.
  process.env.GATEWAY_DELAY_FACTOR = '100';
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  a = await loggedAs('organizador.a');
  b = await loggedAs('organizador.b');
  participant = await loggedAs('participante');
  id = await newEvent(a);
  path = `/organizador/eventos/${id}`;
});

after(async () => {
  server?.close();
  await pool.end();
});

test('a gestão tem o campo e o painel em rascunho, publicado e cancelado, sem mensagem antes do envio', async () => {
  for (const status of ['draft', 'published', 'cancelled']) {
    const eventId = await newEvent(a, { nome: `Campo ${run}`, lotacao: '5' });
    await pool.query('UPDATE events SET status = $2 WHERE id = $1', [eventId, status]);
    const res = await request(`/organizador/eventos/${eventId}`, a);
    assert.equal(res.status, 200);
    const html = await res.text();
    assertForm(html, eventId);
    assertPanel(html, [0, 0, 0, status === 'cancelled' ? 0 : 5, 'R$ 0,00', 0]);
    assert.ok(!html.includes('checkin-resultado'), status);
  }
});

test('vendas dos dois canais com mudança de preço: Confirmados 3 e Receita R$ 350,00', async () => {
  assert.equal((await request(`/eventos/${id}/comprar`, participant, { cartao: '4000000000000001' })).status, 303);
  ({ rows: [{ code: c1 }] } = await pool.query('SELECT code FROM tickets WHERE event_id = $1', [id]));
  c2 = await partnerBuy(id, '0002');
  assertPanel(await page(), [0, 2, 0, 0, 'R$ 0,00', 0]);
  await answer(id);
  t3 = await partnerBuy(id);
  await answer(id);
  // A edição recusada devolve a página de gestão, também com o painel.
  const rejected = await request(path, a, form({ lotacao: '1' }));
  assert.equal(rejected.status, 422);
  assertPanel(await rejected.text(), [2, 0, 0, 0, 'R$ 200,00', 0]);
  assert.equal((await request(path, a, form({ lotacao: '3', preco: '150,00' }))).status, 303);
  t4 = await partnerBuy(id);
  await answer(id);
  assertPanel(await page(), [3, 0, 0, 0, 'R$ 350,00', 0]);
});

test('o check-in responde a mensagem com o painel já atualizado, e Confirmados não muda', async () => {
  const released = await checkin(c1, 'Entrada liberada');
  assertForm(released);
  assertPanel(released, [3, 0, 1, 0, 'R$ 350,00', 0]);
  await checkin(c1, 'Ingresso já utilizado');
  await checkin(c2, 'Ingresso não confirmado');
  await checkin('ZZZZZZZZ', 'Ingresso inválido para este evento');
  const reloaded = await page();
  assertPanel(reloaded, [3, 0, 1, 0, 'R$ 350,00', 0]);
  assert.equal(message(reloaded), undefined);
  // Ingresso do canal parceiro, digitado em minúsculas e com espaços nas pontas.
  assertPanel(await checkin(` ${t3.toLowerCase()} `, 'Entrada liberada'), [3, 0, 2, 0, 'R$ 350,00', 0]);
});

test('sem corpo, com o campo ausente, repetido ou com byte nulo: código inválido, sem erro e sem marca', async () => {
  const urlencoded = 'application/x-www-form-urlencoded';
  const inputs = [
    [undefined, undefined],
    [urlencoded, 'x=1'],
    [urlencoded, `codigo=${t4}&codigo=${t4}`],
    [urlencoded, 'codigo=%00'],
    [urlencoded, `codigo=${t4}%00`],
    ['application/json', JSON.stringify({ codigo: t4 })],
  ];
  for (const [type, body] of inputs) {
    const headers = { cookie: a, ...(type && { 'content-type': type }) };
    const res = await fetch(`${url}${path}/checkin`, { method: 'POST', redirect: 'manual', headers, body });
    assert.equal(res.status, 200, String(body));
    assert.equal(message(await res.text()), 'Ingresso inválido para este evento', String(body));
  }
  assert.equal(await marked(t4), false);
});

test('código vendido para o evento de outro organizador é inválido aqui', async () => {
  const other = await newEvent(b, { nome: `De B ${run}`, lotacao: '1', preco: '20,00' });
  const c3 = await partnerBuy(other);
  await answer(other);
  await checkin(c3, 'Ingresso inválido para este evento');
  assert.equal(await marked(c3), false);
});

test('outro organizador, participante e visitante não veem dados nem registram check-in', async () => {
  for (const [cookie, status] of [[b, 404], [participant, 403], [null, 303]]) {
    for (const [target, fields] of [[path], [`${path}/checkin`, { codigo: t4 }]]) {
      const res = await request(target, cookie, fields);
      assert.equal(res.status, status, target);
      if (status === 303) assert.equal(res.headers.get('location'), '/entrar');
      const html = await res.text();
      for (const secret of [run, c1, t4, 'id="painel"', 'Confirmados', 'Receita', '350,00', 'checkin-resultado']) {
        assert.ok(!html.includes(secret), `${status} ${target}: ${secret}`);
      }
    }
  }
  for (const bad of ['999999999', 'abc']) {
    assert.equal((await request(`/organizador/eventos/${bad}/checkin`, a, { codigo: t4 })).status, 404, bad);
  }
  assert.equal(await marked(t4), false);
  await checkin(t4, 'Entrada liberada');
});

test('em evento cancelado o campo continua, responde "Evento cancelado" e o painel tem 0 vagas', async () => {
  // O estorno é montado direto no banco: a ação de cancelar não é desta feature.
  await pool.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [id]);
  await pool.query(`UPDATE tickets SET status = 'refunded' WHERE event_id = $1 AND status = 'confirmed'`, [id]);
  const html = await checkin(c1, 'Evento cancelado');
  assertForm(html);
  assertPanel(html, [0, 0, 0, 0, 'R$ 0,00', 3]);
});

test('cancelado entre a verificação de dono e o check-in: a resposta já traz a situação nova', async () => {
  const eventId = await newEvent(a, { nome: `Na porta ${run}` });
  const code = await partnerBuy(eventId);
  const holder = await pool.connect();
  let attempt;
  try {
    await holder.query('BEGIN');
    await holder.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [eventId]);
    const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
    // A verificação de dono ainda vê o evento publicado; o check-in espera a trava.
    attempt = request(`/organizador/eventos/${eventId}/checkin`, a, { codigo: code });
    const blocked = async () =>
      (await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rowCount > 0;
    for (let i = 0; i < 200 && !(await blocked()); i++) await sleep(25);
    assert.equal(await blocked(), true, 'o check-in não está esperando a trava');
    await holder.query('COMMIT');
  } finally {
    await holder.query('ROLLBACK');
    holder.release();
  }
  const html = await (await attempt).text();
  assert.equal(message(html), 'Evento cancelado');
  assert.ok(html.includes('<dt>Situação</dt><dd>Cancelado</dd>'), 'a situação mostrada é a anterior');
});

// A resposta de um POST deixa o endereço da ação na barra do navegador (R04).
test('abrir o endereço de uma ação leva o dono à gestão, sem agir e sem mostrar nada a outros', async () => {
  const draft = (await request('/organizador/eventos', a, form({ nome: `Barra ${run}` }))).headers.get('location');
  const eventId = await newEvent(a, { nome: `Barra ${run}` });
  const published = `/organizador/eventos/${eventId}`;
  // Confirmado: se o GET fizesse o check-in, a marca apareceria.
  const code = await partnerBuy(eventId);
  await answer(eventId);
  for (const base of [draft, published]) {
    for (const action of ['checkin', 'publicar', 'cancelar']) {
      const target = `${base}/${action}?codigo=${code}`;
      const owner = await request(target, a);
      assert.equal(owner.status, 303, target);
      assert.equal(owner.headers.get('location'), base, target);
      for (const [cookie, status] of [[b, 404], [participant, 403], [null, 303]]) {
        const res = await request(target, cookie);
        assert.equal(res.status, status, target);
        if (status === 303) assert.equal(res.headers.get('location'), '/entrar', target);
        assert.ok(!(await res.text()).includes(run), `${status} ${target}`);
      }
    }
  }
  for (const [base, label] of [[draft, 'Rascunho'], [published, 'Publicado']]) {
    const res = await request(base, a);
    assert.equal(res.status, 200, base);
    assert.ok((await res.text()).includes(`<dt>Situação</dt><dd>${label}</dd>`), `${base}: ${label}`);
  }
  assert.equal(await marked(code), false);
});
