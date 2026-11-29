import assert from 'node:assert/strict';
import { after, before, test } from 'node:test';
import { createSession, deleteSession, findSessionUser, loadUser, verifyPassword } from '../src/auth.js';
import { applySchema, pool } from '../src/db.js';
import { hashPassword, seed } from '../src/seed.js';

before(async () => {
  await applySchema();
  await seed();
});

after(() => pool.end());

const participant = async () =>
  (await pool.query(`SELECT id, name, email, role FROM users WHERE email = 'participante@catraca.local'`)).rows[0];

// O que o middleware define em req.user para um cabeçalho Cookie.
async function userFor(cookie) {
  const req = { headers: { cookie } };
  await loadUser(req, {}, () => {});
  return req.user;
}

test('senha certa confere e errada não', async () => {
  const stored = await hashPassword('segredo123');
  assert.equal(await verifyPassword('segredo123', stored), true);
  assert.equal(await verifyPassword('segredo124', stored), false);
});

test('token válido identifica o usuário, sem expor o hash da senha', async () => {
  const user = await participant();
  const token = await createSession(user.id);
  assert.match(token, /^[0-9a-f]{64}$/);
  assert.notEqual(await createSession(user.id), token);
  assert.deepEqual(await findSessionUser(token), user);
  assert.deepEqual(await userFor(`outro=1; sid=${token}`), user);
});

test('token apagado, inexistente, mal formado ou ausente resulta em visitante', async () => {
  const user = await participant();
  const token = await createSession(user.id);
  await deleteSession(token);
  for (const cookie of [`sid=${token}`, `sid=${'0'.repeat(64)}`, 'sid=abc', `xsid=${token}`, undefined]) {
    assert.equal(await userFor(cookie), null, String(cookie));
  }
});
