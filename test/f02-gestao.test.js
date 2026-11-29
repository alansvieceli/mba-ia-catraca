import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { after, before, test } from 'node:test';
import { pool } from '../src/db.js';
import { start } from '../src/server.js';

let server;
let url;
let a;
let b;
let participant;
let id;
let path;
const run = randomBytes(4).toString('hex');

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
  nome: `Gestao ${run}`, inicio: '2099-03-10T21:00', local: `Sotao ${run}`, lotacao: '3', preco: '1.234,5', ...changes,
});
const row = async () => (await pool.query('SELECT * FROM events WHERE id = $1', [id])).rows[0];

// Evento do organizador A, criado antes dos testes; eles rodam em ordem sobre ele.
before(async () => {
  server = await start(0);
  url = `http://localhost:${server.address().port}`;
  a = await loggedAs('organizador.a');
  b = await loggedAs('organizador.b');
  participant = await loggedAs('participante');
  path = (await request('/organizador/eventos', a, form())).headers.get('location');
  id = Number(path.split('/').at(-1));
});

after(async () => {
  server?.close();
  await pool.end();
});

test('a página de gestão mostra o evento, a edição preenchida e o botão de publicar', async () => {
  const res = await request(path, a);
  assert.equal(res.status, 200);
  const html = await res.text();
  for (const part of [
    `<title>Gestao ${run}</title>`, 'Rascunho', 'R$ 1.234,50', '10/03/2099 21:00', 'value="1.234,50"',
    'value="2099-03-10T21:00"', 'value="3"', `value="Sotao ${run}"`,
    `action="${path}"`, `action="${path}/publicar"`,
  ]) {
    assert.ok(html.includes(part), part);
  }
});

// As mesmas entradas inválidas valem em rascunho e publicado.
async function assertInvalidEditsChangeNothing() {
  const before = await row();
  const cases = [
    [{ inicio: '2020-01-01T10:00' }, 'A data de início precisa estar no futuro'],
    [{ lotacao: '0' }, 'A lotação deve ser um número inteiro de no mínimo 1'],
    [{ preco: '0' }, 'Informe um preço em reais maior que zero'],
    [{ nome: '   ' }, 'Informe o nome do evento'],
    [{ local: '' }, 'Informe o local do evento'],
  ];
  for (const [changes, message] of cases) {
    const res = await request(path, a, form({ nome: 'Outro', ...changes }));
    assert.equal(res.status, 422, message);
    assert.ok((await res.text()).includes(message), message);
    assert.deepEqual(await row(), before, message);
  }
}

async function assertEdit(changes, status) {
  const res = await request(path, a, form({ ...changes, status: 'cancelled', owner_id: '999' }));
  assert.equal(res.status, 303);
  assert.equal(res.headers.get('location'), path);
  const event = await row();
  assert.equal(event.name, changes.nome);
  assert.equal(event.location, changes.local);
  assert.equal(event.capacity, Number(changes.lotacao));
  assert.equal(event.price_cents, 17550);
  assert.equal(event.starts_at.toISOString(), '2099-05-02T01:30:00.000Z');
  assert.equal(event.status, status);
}

const changes = (name) => ({
  nome: `${name} ${run}`, inicio: '2099-05-01T22:30', local: `${name} local`, lotacao: '9', preco: '175,50',
});

test('o dono edita todos os campos de um rascunho, sem mudar dono nem situação', async () => {
  const owner = (await row()).owner_id;
  await assertEdit(changes('Rascunho editado'), 'draft');
  assert.equal((await row()).owner_id, owner);
});

test('edição inválida de rascunho não altera nada', assertInvalidEditsChangeNothing);

const foreign = () => [
  [path], [path, form({ nome: 'Invasor' })], [path, { nome: '' }], [`${path}/publicar`, {}],
];

test('outro organizador recebe 404 sem dado do evento ao ler, editar e publicar', async () => {
  const before = await row();
  for (const [target, fields] of foreign()) {
    const res = await request(target, b, fields);
    assert.equal(res.status, 404, target);
    const html = await res.text();
    for (const secret of [before.name, before.location, '175,50', '01/05/2099']) {
      assert.ok(!html.includes(secret), `${target}: ${secret}`);
    }
  }
  assert.deepEqual(await row(), before);
});

test('visitante recebe 303 e participante 403, sem dado e sem alteração', async () => {
  const before = await row();
  const targets = [['/organizador'], ['/organizador/eventos/novo'], ['/organizador/eventos', form()], ...foreign()];
  for (const [target, fields] of targets) {
    for (const [cookie, status] of [[null, 303], [participant, 403]]) {
      const res = await request(target, cookie, fields);
      assert.equal(res.status, status, target);
      if (status === 303) assert.equal(res.headers.get('location'), '/entrar');
      assert.ok(!(await res.text()).includes(before.name), target);
    }
  }
  assert.deepEqual(await row(), before);
});

test('id inexistente ou mal formado responde 404', async () => {
  for (const bad of ['999999999', 'abc', '99999999999999999999', '1.5', '-1', '0x1', `${id}abc`]) {
    for (const [suffix, fields] of [['', undefined], ['', form()], ['/publicar', {}]]) {
      const res = await request(`/organizador/eventos/${bad}${suffix}`, a, fields);
      assert.equal(res.status, 404, `${bad}${suffix}`);
    }
  }
});

test('publicar muda a situação e repetir não tem efeito', async () => {
  for (let time = 0; time < 2; time++) {
    const res = await request(`${path}/publicar`, a, undefined, 'POST');
    assert.equal(res.status, 303);
    assert.equal(res.headers.get('location'), path);
    assert.equal((await row()).status, 'published');
  }
  const html = await (await request(path, a)).text();
  assert.ok(html.includes('Publicado'));
  assert.ok(!html.includes('/publicar"'));
});

test('o dono edita todos os campos de um publicado, que continua publicado', async () => {
  await assertEdit(changes('Publicado editado'), 'published');
});

test('edição inválida de publicado não altera nada', assertInvalidEditsChangeNothing);

test('publicar não altera evento cancelado', async () => {
  await pool.query(`UPDATE events SET status = 'cancelled' WHERE id = $1`, [id]);
  await request(`${path}/publicar`, a, undefined, 'POST');
  assert.equal((await row()).status, 'cancelled');
});

// O corpo é lido antes das rotas: o erro não pode variar com quem envia nem citar o evento.
test('corpo grande demais recebe o mesmo erro, sem dado do evento, seja quem for', async () => {
  const before = await row();
  const answers = [];
  for (const cookie of [a, b, participant, undefined]) {
    const res = await request(path, cookie, { nome: 'x'.repeat(200_000) });
    answers.push([res.status, await res.text()]);
  }
  for (const [status, body] of answers) {
    assert.equal(status, 413);
    assert.equal(body, answers[0][1]);
    assert.ok(!body.includes(run));
  }
  assert.deepEqual(await row(), before);
});
