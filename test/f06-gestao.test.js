import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { setTimeout as sleep } from 'node:timers/promises';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

const LOCKED = 'Evento cancelado não pode ser alterado';
const NOT_PUBLISHED = 'Só evento publicado pode ser cancelado';
const run = randomBytes(4).toString('hex');
let server;
let url;
let a;
let b;
let participant;
// O rascunho e o publicado do passo a passo: os testes rodam em ordem sobre eles.
let draft;
let id;

const request = (target, cookie, fields, method = fields ? 'POST' : 'GET') =>
  fetch(url + target, {
    method,
    redirect: 'manual',
    headers: cookie ? { cookie } : {},
    body: fields && new URLSearchParams(fields),
  });
const post = (target, cookie, fields) => request(target, cookie, fields, 'POST');

async function loggedAs(user) {
  const fields = { email: `${user}@catraca.local`, senha: 'catraca123' };
  return (await request('/entrar', null, fields)).headers.get('set-cookie').split(';')[0];
}

const form = (changes) => ({
  nome: `Fim ${run}`, inicio: '2099-03-10T21:00', local: 'Bar', lotacao: '5', preco: '100,00', ...changes,
});
const path = (eventId, action = '') => `/organizador/eventos/${eventId}${action}`;
async function newDraft() {
  const location = (await request('/organizador/eventos', a, form())).headers.get('location');
  return Number(location.split('/').at(-1));
}
async function newEvent() {
  const eventId = await newDraft();
  await post(path(eventId, '/publicar'), a);
  return eventId;
}
const row = async (eventId) => (await pool.query('SELECT * FROM events WHERE id = $1', [eventId])).rows[0];

// Quais ações a página de gestão oferece: editar, publicar e cancelar.
const offered = (html, eventId) =>
  ['', '/publicar', '/cancelar'].map((action) => html.includes(`action="${path(eventId, action)}"`));
function assertCancelledPage(html, eventId) {
  assert.ok(html.includes('<dt>Situação</dt><dd>Cancelado</dd>'));
  assert.deepEqual(offered(html, eventId), [false, false, false]);
  assert.ok(!html.includes('name="preco"') && !html.includes('Cancelar evento'));
  assert.ok(html.includes(`action="${path(eventId, '/checkin')}"`));
  assert.ok(html.includes('<table id="painel">'));
}
async function assertRefused(res, message) {
  assert.equal(res.status, 409);
  const html = await res.text();
  assert.ok(html.includes(message), message);
  return html;
}

before(async () => {
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  a = await loggedAs('organizador.a');
  b = await loggedAs('organizador.b');
  participant = await loggedAs('participante');
  draft = await newDraft();
  id = await newEvent();
});

after(async () => {
  server?.close();
  await pool.end();
});

test('a ação de cancelar só aparece no evento publicado', async () => {
  const draftPage = await (await request(path(draft), a)).text();
  assert.deepEqual(offered(draftPage, draft), [true, true, false]);
  assert.ok(!draftPage.includes('Cancelar evento'));
  const published = await (await request(path(id), a)).text();
  assert.deepEqual(offered(published, id), [true, false, true]);
  assert.ok(published.includes('<button>Cancelar evento</button>'));
});

test('rascunho não é cancelado: 409, sem mudança', async () => {
  const previous = await row(draft);
  const html = await assertRefused(await post(path(draft, '/cancelar'), a), NOT_PUBLISHED);
  assert.deepEqual(offered(html, draft), [true, true, false]);
  assert.deepEqual(await row(draft), previous);
});

test('outro organizador, participante e visitante não cancelam nem veem dados; id inexistente é 404', async () => {
  for (const [cookie, status] of [[b, 404], [participant, 403], [null, 303]]) {
    const res = await post(path(id, '/cancelar'), cookie);
    assert.equal(res.status, status);
    if (status === 303) assert.equal(res.headers.get('location'), '/entrar');
    assert.ok(!(await res.text()).includes(run), String(status));
  }
  for (const bad of ['999999999', 'abc']) {
    assert.equal((await post(path(bad, '/cancelar'), a)).status, 404, bad);
  }
  assert.equal((await row(id)).status, 'published');
});

test('o dono cancela, volta para a gestão e ela fica só com check-in e painel', async () => {
  const res = await post(path(id, '/cancelar'), a);
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), path(id));
  assert.equal((await row(id)).status, 'cancelled');
  assertCancelledPage(await (await request(path(id), a)).text(), id);
});

test('evento cancelado não é editado, publicado nem cancelado de novo: 409, sem mudança', async () => {
  const previous = await row(id);
  const attempts = [
    [path(id), form({ nome: `Outro ${run}`, lotacao: '9', preco: '1,00' }), LOCKED],
    [path(id), form({ nome: '', lotacao: '0', preco: 'abc' }), LOCKED],
    [path(id, '/publicar'), undefined, LOCKED],
    [path(id, '/cancelar'), undefined, NOT_PUBLISHED],
  ];
  for (const [target, fields, message] of attempts) {
    assertCancelledPage(await assertRefused(await post(target, a, fields), message), id);
  }
  assert.deepEqual(await row(id), previous);
});

test('editar ou cancelar enquanto outra transação cancela o evento: 409, com a página já atualizada', async () => {
  const requests = [
    ['', form({ nome: `Depois ${run}`, lotacao: '9', preco: '1,00' }), LOCKED],
    ['/cancelar', undefined, NOT_PUBLISHED],
  ];
  for (const [action, fields, message] of requests) {
    const eventId = await newEvent();
    const previous = await row(eventId);
    const holder = await pool.connect();
    let attempt;
    try {
      await holder.query('BEGIN');
      await holder.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [eventId]);
      const { rows: [{ pid }] } = await holder.query('SELECT pg_backend_pid() AS pid');
      // A verificação de dono ainda vê o evento publicado.
      attempt = post(path(eventId, action), a, fields);
      const blocked = async () =>
        (await pool.query('SELECT 1 FROM pg_stat_activity WHERE $1 = ANY(pg_blocking_pids(pid))', [pid])).rowCount > 0;
      for (let i = 0; i < 200 && !(await blocked()); i++) await sleep(25);
      assert.equal(await blocked(), true, `${message}: o pedido não está esperando a trava`);
      await holder.query('COMMIT');
    } finally {
      await holder.query('ROLLBACK');
      holder.release();
    }
    assertCancelledPage(await assertRefused(await attempt, message), eventId);
    assert.deepEqual(await row(eventId), { ...previous, status: 'cancelled' });
  }
});
