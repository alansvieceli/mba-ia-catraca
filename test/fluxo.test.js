// Passos 2 a 16 do "Fluxo do avaliador" (ENUNCIADO.md), em sequência. As ações e as conferências são
// por HTTP; o teste controla apenas o banco usado e quando o gateway simulado responde.
import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { isDeepStrictEqual } from 'node:util';
import pg from 'pg';
import { pool } from '../src/db.js';
import { resolveDue, startGateway } from '../src/gateway.js';
import { start } from '../src/server.js';

const KEY = 'catraca-parceiro-dev';
// Atraso dos testes: o cartão 0001 responde em até 0,04 s e o 0004, em 0,32 a 0,36 s.
const FACTOR = 0.01;
// Só para a compra lenta que é cancelada (3,2 a 3,6 s): ela precisa continuar pendente enquanto o
// laço do gateway está ligado, esperando a confirmação da compra rápida.
const CANCELLED_FACTOR = 0.1;
// Banco só deste arquivo: o gateway de um teste não responde os ingressos de outro, e a vitrine
// começa vazia.
const database = `fluxo_${randomBytes(4).toString('hex')}`;
const admin = new pg.Client();
let server;
let url;

before(async () => {
  await admin.connect();
  await admin.query(`CREATE DATABASE ${database}`);
  // O pool do produto lê a variável ao abrir cada conexão, e nenhuma foi aberta ainda.
  process.env.PGDATABASE = database;
  process.env.GATEWAY_DELAY_FACTOR = String(FACTOR);
  delete process.env.PARTNER_API_KEY;
  // Sem o laço do gateway: pendente continua pendente até o teste ligá-lo.
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
});

after(async () => {
  server?.close();
  await pool.end();
  await admin.query(`DROP DATABASE IF EXISTS ${database} WITH (FORCE)`);
  await admin.end();
});

// Requisição do navegador: com fields (ou method POST) envia o formulário.
async function web(target, cookie, fields, method = fields ? 'POST' : 'GET') {
  const res = await fetch(url + target, {
    method,
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });
  return { status: res.status, headers: res.headers, html: await res.text() };
}

async function login(email, senha = 'catraca123') {
  const res = await web('/entrar', null, { email, senha });
  assert.equal(res.status, 303, email);
  return res.headers.get('set-cookie').split(';')[0];
}

// API de parceiros: com body é uma compra; key null omite o cabeçalho.
async function api(target, body, key = KEY) {
  const res = await fetch(`${url}/api/partner${target}`, {
    method: body ? 'POST' : 'GET',
    headers: { ...(key && { 'x-api-key': key }), ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

const buy = (eventId, end, buyerEmail = 'ana@example.com') =>
  api(`/events/${eventId}/purchases`, { buyerEmail, cardNumber: `400000000000${end}` });

async function bought(eventId, end) {
  const { status, body } = await buy(eventId, end);
  assert.deepEqual([status, body.status], [202, 'pending']);
  return body;
}

const statusOf = async ({ ticketId }) => (await api(`/tickets/${ticketId}`)).body.status;
const listing = async () => (await api('/events')).body;
const listed = async (eventId) => (await listing()).find((event) => event.id === eventId);
const onSale = async (eventId) => (await web('/')).html.includes(`href="/eventos/${eventId}"`);

// Liga o laço do gateway até a leitura dar o esperado, como quem recarrega a página. O limite só
// impede que o teste fique preso.
async function waitFor(read, expected) {
  const loop = startGateway();
  const limit = Date.now() + 10_000;
  let value;
  try {
    while (!isDeepStrictEqual((value = await read()), expected) && Date.now() < limit) await sleep(50);
  } finally {
    clearInterval(loop);
  }
  assert.deepEqual(value, expected);
}

const inDays = (days) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 16);
const form = (nome, lotacao, preco, days = 35) => ({ nome, inicio: inDays(days), local: 'Porão', lotacao, preco });

async function create(cookie, fields) {
  const res = await web('/organizador/eventos', cookie, fields);
  assert.equal(res.status, 303, fields.nome);
  const path = res.headers.get('location');
  return { path, id: path.split('/').at(-1), fields };
}

async function publish(cookie, fields) {
  const event = await create(cookie, fields);
  assert.equal((await web(`${event.path}/publicar`, cookie, undefined, 'POST')).status, 303);
  return event;
}

async function panel(cookie, { path }) {
  const { html } = await web(path, cookie);
  return Object.fromEntries(
    [...html.matchAll(/<tr><th>([^<]+)<\/th><td>([^<]+)<\/td><\/tr>/g)].map(([, label, value]) => [label, value]),
  );
}

const numbers = (confirmed, pending, checkIns, seats, revenue, refunded) => ({
  Confirmados: String(confirmed),
  Pendentes: String(pending),
  'Check-ins': String(checkIns),
  'Vagas disponíveis': String(seats),
  Receita: revenue,
  Estornados: String(refunded),
});

async function checkIn(cookie, { path }, codigo) {
  const { html } = await web(`${path}/checkin`, cookie, { codigo });
  return /<p id="checkin-resultado">([^<]*)<\/p>/.exec(html)?.[1];
}

test('fluxo do avaliador, passos 2 a 16, com vitrine e API no mesmo evento', async () => {
  const a = await login('organizador.a@catraca.local');

  // Passo 2: rascunho fora da vitrine e da API.
  const e1 = await create(a, form('Show E1', '2', '100,00'));
  assert.equal(await onSale(e1.id), false);
  assert.ok(!(await web('/')).html.includes('Show E1'));
  assert.deepEqual(await listing(), []);

  // Passo 3: data de ontem rejeitada.
  const past = await web('/organizador/eventos', a, form('Show de ontem', '2', '100,00', -1));
  assert.equal(past.status, 422);
  assert.ok(past.html.includes('A data de início precisa estar no futuro'));
  assert.ok(!(await web('/organizador', a)).html.includes('Show de ontem'));

  // Passo 4: publicado aparece nos dois canais.
  assert.equal((await web(`${e1.path}/publicar`, a, undefined, 'POST')).status, 303);
  assert.equal(await onSale(e1.id), true);
  assert.deepEqual(await listing(), [
    { id: e1.id, name: 'Show E1', startsAt: `${e1.fields.inicio}:00-03:00`, priceCents: 10000, availableSeats: 2 },
  ]);

  // Passo 5: conta nova, compra na vitrine, pendente e depois confirmado.
  const account = { nome: 'Nova Participante', email: 'nova@example.com', senha: 'segredo123' };
  assert.equal((await web('/cadastro', null, account)).status, 303);
  const participant = await login(account.email, account.senha);
  const purchase = await web(`/eventos/${e1.id}/comprar`, participant, { cartao: '4000000000000001' });
  assert.deepEqual([purchase.status, purchase.headers.get('location')], [303, '/meus-ingressos']);
  const mine = async () =>
    [...(await web('/meus-ingressos', participant)).html.matchAll(/<tr><td>(.*?)<\/td><td>(.*?)<\/td><td>(.*?)<\/td><\/tr>/g)]
      .map(([, ...cells]) => cells);
  const [[, , c1]] = await mine();
  assert.deepEqual(await mine(), [['Show E1', 'pendente', c1]]);
  await waitFor(mine, [['Show E1', 'confirmado', c1]]);

  // Passo 6: a compra pendente pela API ocupa a última vaga.
  const t2 = await bought(e1.id, '0004');
  assert.equal((await listed(e1.id)).availableSeats, 0);

  // Passo 7: sem vaga nos dois canais.
  assert.deepEqual(await buy(e1.id, '0001'), { status: 409, body: { error: 'sold_out' } });
  assert.ok((await web(`/eventos/${e1.id}`, participant)).html.includes('Ingressos esgotados'));
  const soldOut = await web(`/eventos/${e1.id}/comprar`, participant, { cartao: '4000000000000001' });
  assert.equal(soldOut.status, 409);
  assert.ok(soldOut.html.includes('Ingressos esgotados'));

  // Passo 8: a recusa libera a vaga.
  await waitFor(() => statusOf(t2), 'declined');
  assert.equal((await listed(e1.id)).availableSeats, 1);
  const t3 = await bought(e1.id, '0001');
  await waitFor(() => statusOf(t3), 'confirmed');

  // Passo 9: lotação e preço; a receita soma o preço de cada compra.
  const reduced = await web(e1.path, a, { ...e1.fields, lotacao: '1' });
  assert.equal(reduced.status, 422);
  assert.ok(reduced.html.includes('A lotação não pode ser menor que as vagas ocupadas'));
  assert.equal((await web(e1.path, a, { ...e1.fields, preco: '150,00', lotacao: '3' })).status, 303);
  const changed = await listed(e1.id);
  assert.deepEqual([changed.priceCents, changed.availableSeats], [15000, 1]);
  const t4 = await bought(e1.id, '0001');
  await waitFor(() => statusOf(t4), 'confirmed');
  assert.deepEqual(await panel(a, e1), numbers(3, 0, 0, 0, 'R$ 350,00', 0));

  // Passo 10: check-in.
  assert.equal(await checkIn(a, e1, c1), 'Entrada liberada');
  assert.equal(await checkIn(a, e1, c1), 'Ingresso já utilizado');
  assert.equal(await checkIn(a, e1, t2.code), 'Ingresso não confirmado');
  assert.equal(await checkIn(a, e1, 'ZZZZZZZZ'), 'Ingresso inválido para este evento');
  assert.deepEqual(await panel(a, e1), numbers(3, 0, 1, 0, 'R$ 350,00', 0));

  // Passo 11: ninguém além do dono vê o evento.
  const b = await login('organizador.b@catraca.local');
  assert.ok(!(await web('/organizador', b)).html.includes('Show E1'));
  // A data aparece nos dois formatos do produto: o do campo de edição e o exibido na página.
  const shownStart = e1.fields.inicio.replace(/(\d+)-(\d+)-(\d+)T(.+)/, '$3/$2/$1 $4');
  const data = new RegExp(
    ['Show E1', 'Porão', 'Painel', 'Confirmados', '150,00', '350,00', e1.fields.inicio, shownStart,
      c1, t2.code, t3.code, t4.code].join('|'),
  );
  const e2 = await publish(b, form('Show E2', '1', '20,00'));
  const [{ id: apiE2 }] = (await listing()).filter((event) => event.name === 'Show E2');
  assert.equal(apiE2, e2.id);
  const c3 = (await bought(apiE2, '0001')).code;
  const seeded = await login('participante@catraca.local');
  for (const [who, cookie, status] of [['B', b, 404], ['participante', seeded, 403], ['visitante', null, 303]]) {
    const res = await web(e1.path, cookie);
    assert.equal(res.status, status, who);
    assert.doesNotMatch(res.html, data, who);
  }
  assert.equal(await checkIn(a, e1, c3), 'Ingresso inválido para este evento');

  // Passo 12: cancelar com uma compra pendente e outra confirmada.
  const e3 = await publish(a, form('Show E3', '5', '50,00'));
  assert.equal((await web(e3.path, a)).status, 200);
  process.env.GATEWAY_DELAY_FACTOR = String(CANCELLED_FACTOR);
  const t5 = await bought(e3.id, '0003');
  process.env.GATEWAY_DELAY_FACTOR = String(FACTOR);
  const t6 = await bought(e3.id, '0001');
  await waitFor(() => statusOf(t6), 'confirmed');
  assert.equal(await statusOf(t5), 'pending');
  assert.equal((await web(`${e3.path}/cancelar`, a, undefined, 'POST')).status, 303);

  // Passo 13: fora dos dois canais, status do cancelamento já na resposta e sem edição.
  assert.equal(await onSale(e3.id), false);
  assert.equal(await listed(e3.id), undefined);
  assert.deepEqual(await buy(e3.id, '0001'), { status: 404, body: { error: 'event_not_available' } });
  assert.deepEqual([await statusOf(t6), await statusOf(t5)], ['refunded', 'cancelled']);
  assert.ok(!(await web(e3.path, a)).html.includes('name="nome"'));
  assert.equal((await web(e3.path, a, { ...e3.fields, preco: '1,00' })).status, 409);

  // Passo 14: a resposta lenta vence depois do cancelamento e não muda nada. Em vez de esperar, o
  // prazo vai um minuto para o passado, porque o relógio do banco pode recuar durante a espera.
  await pool.query(`UPDATE tickets SET resolve_at = now() - interval '1 minute' WHERE id = $1`, [t5.ticketId]);
  await resolveDue();
  assert.equal(await statusOf(t5), 'cancelled');
  assert.equal(await checkIn(a, e3, t6.code), 'Evento cancelado');
  assert.deepEqual(await panel(a, e3), numbers(0, 0, 0, 0, 'R$ 0,00', 1));

  // Passo 15: 30 compras simultâneas em cada um de dois eventos novos.
  for (const name of ['Show E4', 'Show E5']) {
    const event = await publish(a, form(name, '5', '10,00'));
    const results = await Promise.all(
      Array.from({ length: 30 }, (_, i) => buy(event.id, '0001', `carga${i + 1}@example.com`)),
    );
    const count = (status) => results.filter((result) => result.status === status).length;
    assert.deepEqual([count(202), count(409)], [5, 25], name);
    assert.ok(results.every((r) => r.status === 202 || r.body.error === 'sold_out'), name);
    await waitFor(() => panel(a, event), numbers(5, 0, 0, 0, 'R$ 50,00', 0));
  }

  // Passo 16: chave e erros do contrato.
  const body = { buyerEmail: 'ana@example.com', cardNumber: '4000000000000001' };
  for (const key of [null, 'chave-errada']) {
    for (const [target, sent] of [['/events'], [`/events/${e1.id}/purchases`, body], [`/tickets/${t2.ticketId}`]]) {
      assert.deepEqual(await api(target, sent, key), { status: 401, body: { error: 'unauthorized' } }, `${key} ${target}`);
    }
  }
  assert.deepEqual(await api(`/events/${e1.id}/purchases`, { ...body, cardNumber: '123' }), {
    status: 422, body: { error: 'invalid_request' },
  });
  assert.deepEqual(await api('/tickets/999999999'), { status: 404, body: { error: 'ticket_not_found' } });
});
