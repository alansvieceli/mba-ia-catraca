import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { pool } from '../src/db.js';
import { resolveDue } from '../src/gateway.js';
import { start } from '../src/server.js';

const KEY = 'catraca-parceiro-dev';
const configured = process.env.PARTNER_API_KEY;
const run = randomBytes(4).toString('hex');
let server;
let url;
let a;

before(async () => {
  delete process.env.PARTNER_API_KEY;
  // O atraso dos testes: o cartão 0003 responde em 0,32 a 0,36 s e o 0001, em até 0,04 s.
  process.env.GATEWAY_DELAY_FACTOR = '0.01';
  // Sem o laço de 500 ms: o teste decide quando o gateway responde.
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  const fields = { email: 'organizador.a@catraca.local', senha: 'catraca123' };
  a = (await web('/entrar', fields)).headers.get('set-cookie').split(';')[0];
});

after(async () => {
  if (configured !== undefined) process.env.PARTNER_API_KEY = configured;
  server?.close();
  await pool.end();
});

// Requisição do navegador: com fields (ou method POST) envia o formulário.
const web = (target, fields, method = fields ? 'POST' : 'GET') =>
  fetch(url + target, {
    method,
    redirect: 'manual',
    headers: a ? { cookie: a } : {},
    body: fields && new URLSearchParams(fields),
  });

async function api(target, body) {
  const res = await fetch(`${url}/api/partner${target}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'x-api-key': KEY, ...(body && { 'content-type': 'application/json' }) },
    body: body && JSON.stringify(body),
  });
  return { status: res.status, body: await res.json() };
}

// Espera o prazo do gateway do ingresso passar, no relógio do banco.
async function due(ticketId) {
  const { rows: [{ ms }] } = await pool.query(
    'SELECT extract(epoch FROM resolve_at - clock_timestamp())::float8 * 1000 AS ms FROM tickets WHERE id = $1',
    [ticketId],
  );
  await sleep(Math.max(0, ms) + 10);
}

test('F06 passos 12 a 14', async () => {
  const fields = { nome: `E3 ${run}`, inicio: '2099-03-10T21:00', local: 'Bar', lotacao: '5', preco: '50,00' };
  const path = (await web('/organizador/eventos', fields)).headers.get('location');
  const eventId = path.split('/').at(-1);
  await web(`${path}/publicar`, undefined, 'POST');
  const buy = (end) =>
    api(`/events/${eventId}/purchases`, { buyerEmail: 'ana@example.com', cardNumber: `400000000000${end}` });
  const status = async (ticket) => (await api(`/tickets/${ticket.body.ticketId}`)).body.status;
  const listed = async () => (await api('/events')).body.some((event) => event.id === eventId);
  const onSale = async () => (await (await web('/')).text()).includes(`href="/eventos/${eventId}"`);

  assert.deepEqual([await listed(), await onSale()], [true, true]);

  // Passo 12: uma compra com resposta lenta e outra com resposta rápida, e só a rápida respondida.
  // Daqui ao cancelamento, só o necessário: o prazo da lenta está correndo.
  const slow = await buy('0003');
  const fast = await buy('0001');
  assert.deepEqual([slow.status, fast.status], [202, 202]);
  await due(fast.body.ticketId);
  await resolveDue();

  // Passo 13: o cancelamento vale na própria resposta. Os status abaixo mostram que, ao cancelar,
  // a rápida estava confirmada (virou estornada) e a lenta, pendente (virou cancelada).
  const cancel = await web(`${path}/cancelar`, undefined, 'POST');
  assert.equal(cancel.status, 303);
  assert.deepEqual([await status(slow), await status(fast)], ['cancelled', 'refunded']);
  assert.deepEqual([await listed(), await onSale()], [false, false]);
  assert.deepEqual(await buy('0001'), { status: 404, body: { error: 'event_not_available' } });
  assert.equal((await web(path, { ...fields, preco: '1,00' })).status, 409);
  assert.equal((await web(`${path}/publicar`, undefined, 'POST')).status, 409);

  // Passo 14: a resposta lenta vence depois do cancelamento e não muda nada.
  await due(slow.body.ticketId);
  await resolveDue();
  assert.deepEqual([await status(slow), await status(fast)], ['cancelled', 'refunded']);
  const html = await (await web(`${path}/checkin`, { codigo: fast.body.code })).text();
  assert.ok(html.includes('<p id="checkin-resultado">Evento cancelado</p>'));
  assert.deepEqual(
    [...html.matchAll(/<tr><th>([^<]+)<\/th><td>([^<]+)<\/td><\/tr>/g)].map(([, label, value]) => `${label}=${value}`),
    ['Confirmados=0', 'Pendentes=0', 'Check-ins=0', 'Vagas disponíveis=0', 'Receita=R$ 0,00', 'Estornados=1'],
  );
});
