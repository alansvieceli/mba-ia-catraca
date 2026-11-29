// Contas e acesso: senha, sessão, restrição por papel, página base e rotas de cadastro e entrada.
import { randomBytes, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { Router } from 'express';
import { pool } from './db.js';
import { hashPassword } from './seed.js';

const scryptAsync = promisify(scrypt);

export async function verifyPassword(password, stored) {
  const [, salt, key] = stored.split('$');
  const expected = Buffer.from(key, 'hex');
  const actual = await scryptAsync(password, Buffer.from(salt, 'hex'), expected.length);
  return timingSafeEqual(actual, expected);
}

export async function createSession(userId) {
  const token = randomBytes(32).toString('hex');
  await pool.query('INSERT INTO sessions (token, user_id) VALUES ($1, $2)', [token, userId]);
  return token;
}

export async function findSessionUser(token) {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, u.role FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.token = $1`,
    [token],
  );
  return rows[0] ?? null;
}

export async function deleteSession(token) {
  await pool.query('DELETE FROM sessions WHERE token = $1', [token]);
}

const COOKIE = { httpOnly: true, sameSite: 'lax', path: '/' };
// Só o formato que o produto emite chega ao banco.
const sessionToken = (req) => /(?:^|;)\s*sid=([0-9a-f]{64})(?:;|$)/.exec(req.headers.cookie ?? '')?.[1];

// Define req.user como { id, name, email, role }, ou null sem sessão válida.
export async function loadUser(req, res, next) {
  const token = sessionToken(req);
  req.user = token ? await findSessionUser(token) : null;
  next();
}

const ENTITIES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const escapeHtml = (value) => String(value).replace(/[&<>"']/g, (char) => ENTITIES[char]);

// Página base. title é texto puro; body é HTML, com os dados de usuário já escapados.
export function page(req, title, body) {
  const nav = req.user
    ? `<span>${escapeHtml(req.user.name)}</span>
${req.user.role === 'organizer' ? '<a href="/organizador">Meus eventos</a>' : '<a href="/meus-ingressos">Meus ingressos</a>'}
<form method="post" action="/sair"><button>Sair</button></form>`
    : `<a href="/entrar">Entrar</a>
<a href="/cadastro">Criar conta</a>`;
  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><title>${escapeHtml(title)}</title></head>
<body>
<header><a href="/">Catraca</a>
${nav}
</header>
<main>
<h1>${escapeHtml(title)}</h1>
${body}
</main>
</body>
</html>`;
}

export const requireRole = (role) => (req, res, next) => {
  if (!req.user) return res.redirect(303, '/entrar');
  if (req.user.role !== role) {
    return res.status(403).send(page(req, 'Acesso negado', '<p>Sua conta não tem acesso a esta página.</p>'));
  }
  next();
};

// Campo ausente, repetido (chega como lista) ou com byte nulo (o banco recusa) vale como vazio.
export const text = (value) => (typeof value === 'string' && !value.includes('\0') ? value : '');
const normalizeEmail = (value) => text(value).trim().toLowerCase();
// O teto de tamanho evita estourar o índice único do banco.
const isEmail = (email) => email.length <= 254 && /^[^@\s]+@[^@\s]+$/.test(email);

const alert = (message) => (message ? `<p role="alert">${message}</p>\n` : '');

const signupPage = (req, error) =>
  page(req, 'Criar conta', `${alert(error)}<form method="post" action="/cadastro">
<p><label>Nome <input name="nome" autocomplete="name" required></label></p>
<p><label>E-mail <input name="email" type="email" autocomplete="email" required></label></p>
<p><label>Senha <input name="senha" type="password" autocomplete="new-password" required></label></p>
<button>Criar conta</button>
</form>`);

const loginPage = (req, error) =>
  page(req, 'Entrar', `${alert(error)}<form method="post" action="/entrar">
<p><label>E-mail <input name="email" type="email" autocomplete="email" required></label></p>
<p><label>Senha <input name="senha" type="password" autocomplete="current-password" required></label></p>
<button>Entrar</button>
</form>`);

export const accounts = Router();

accounts.get('/cadastro', (req, res) => res.send(signupPage(req)));

accounts.post('/cadastro', async (req, res) => {
  const name = text(req.body?.nome).trim();
  const email = normalizeEmail(req.body?.email);
  const password = text(req.body?.senha);
  const fail = (message) => res.status(422).send(signupPage(req, message));
  if (!name || !isEmail(email) || !password) return fail('Preencha nome, e-mail válido e senha');
  try {
    // O papel é fixo: qualquer papel enviado na requisição é ignorado.
    await pool.query(
      `INSERT INTO users (name, email, password_hash, role) VALUES ($1, $2, $3, 'participant')`,
      [name, email, await hashPassword(password)],
    );
  } catch (error) {
    // Violação da restrição UNIQUE do e-mail.
    if (error.code !== '23505') throw error;
    return fail('E-mail já cadastrado');
  }
  res.redirect(303, '/entrar');
});

accounts.get('/entrar', (req, res) => res.send(loginPage(req)));

accounts.post('/entrar', async (req, res) => {
  const email = normalizeEmail(req.body?.email);
  const password = text(req.body?.senha);
  const { rows } = await pool.query('SELECT id, password_hash, role FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!password || !user || !(await verifyPassword(password, user.password_hash))) {
    return res.status(401).send(loginPage(req, 'E-mail ou senha inválidos'));
  }
  // O cookie novo substitui o anterior: sem apagar a sessão dele, "Sair" não teria como revogá-la.
  const previous = sessionToken(req);
  if (previous) await deleteSession(previous);
  res.cookie('sid', await createSession(user.id), COOKIE);
  res.redirect(303, user.role === 'organizer' ? '/organizador' : '/');
});

accounts.post('/sair', async (req, res) => {
  const token = sessionToken(req);
  // Um POST vindo de outro site chega sem o cookie (SameSite=Lax) e não pode apagá-lo no navegador.
  if (token) {
    await deleteSession(token);
    res.clearCookie('sid', COOKIE);
  }
  res.redirect(303, '/');
});
