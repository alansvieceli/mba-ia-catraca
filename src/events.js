// Eventos e vitrine: validação, consultas, verificação de dono e as telas do organizador e públicas.
import { Router } from 'express';
import { escapeHtml, page, requireRole, text } from './auth.js';
import { cancelEvent } from './cancel.js';
import { checkIn } from './checkin.js';
import { isId, pool, transaction } from './db.js';
import { formatBRL, MAX_INT, parseBRL } from './money.js';
import { eventPanel } from './panel.js';
import { availableSeats, occupiedSeats, purchase } from './tickets.js';

// As datas são lidas e exibidas no deslocamento fixo -03:00.
const OFFSET_MS = 3 * 60 * 60 * 1000;
// Instante -> "AAAA-MM-DDTHH:MM", o formato do campo datetime-local.
const toField = (date) => new Date(date.getTime() - OFFSET_MS).toISOString().slice(0, 16);

export const formatDateTime = (date) => toField(date).replace(/(\d+)-(\d+)-(\d+)T(.+)/, '$3/$2/$1 $4');

// Instante em ISO 8601, no mesmo deslocamento: "AAAA-MM-DDTHH:MM:SS-03:00".
export const toIso = (date) => `${new Date(date.getTime() - OFFSET_MS).toISOString().slice(0, 19)}-03:00`;

function parseStart(value) {
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(value)) return null;
  const date = new Date(`${value}:00-03:00`);
  // O Date aceita 30/02 e passa para março: só vale a data que volta igual.
  return !Number.isNaN(date.getTime()) && toField(date) === value ? date : null;
}

const FIELDS = ['nome', 'inicio', 'local', 'lotacao', 'preco'];

// Validação única de criação e edição. Devolve o que foi enviado (form), os erros e os dados.
// Só os cinco campos são lidos: dono e situação são definidos pelo servidor.
export function readEventForm(body) {
  const form = Object.fromEntries(FIELDS.map((field) => [field, text(body?.[field])]));
  const data = {
    name: form.nome.trim(),
    startsAt: parseStart(form.inicio),
    location: form.local.trim(),
    capacity: /^\d+$/.test(form.lotacao) ? Number(form.lotacao) : 0,
    priceCents: parseBRL(form.preco),
  };
  const errors = [
    !data.name && 'Informe o nome do evento',
    !data.location && 'Informe o local do evento',
    !data.startsAt && 'Informe uma data de início válida',
    data.startsAt && data.startsAt <= new Date() && 'A data de início precisa estar no futuro',
    !(data.capacity >= 1 && data.capacity <= MAX_INT) && 'A lotação deve ser um número inteiro de no mínimo 1',
    data.priceCents === null && 'Informe um preço em reais maior que zero (ex.: 150,00)',
  ].filter(Boolean);
  return { form, errors, data };
}

async function findOne(sql, params) {
  const { rows } = await pool.query(sql, params);
  return rows[0] ?? null;
}

// Evento do organizador logado, ou null (alheio, inexistente ou id inválido: a rota responde 404).
export async function loadOwnedEvent(req, id) {
  if (!isId(id)) return null;
  return findOne('SELECT * FROM events WHERE id = $1 AND owner_id = $2', [id, req.user.id]);
}

export async function listPublishedEvents() {
  const { rows } = await pool.query(`SELECT * FROM events WHERE status = 'published' ORDER BY starts_at, id`);
  return rows;
}

export async function findPublishedEvent(id) {
  if (!isId(id)) return null;
  return findOne(`SELECT * FROM events WHERE id = $1 AND status = 'published'`, [id]);
}

async function createEvent(ownerId, { name, startsAt, location, capacity, priceCents }) {
  return findOne(
    `INSERT INTO events (owner_id, name, starts_at, location, capacity, price_cents)
     VALUES ($1, $2, $3, $4, $5, $6) RETURNING id`,
    [ownerId, name, startsAt, location, capacity, priceCents],
  );
}

// Grava todos os campos de um evento já verificado por loadOwnedEvent e devolve true. Sem gravar
// nada, devolve false se a nova lotação for menor que as vagas ocupadas, e null se o evento estiver
// cancelado.
export async function updateEvent(id, { name, startsAt, location, capacity, priceCents }) {
  return transaction(async (db) => {
    // A mesma trava da compra e do cancelamento: nenhum ingresso entra entre a contagem e a
    // gravação, e a situação lida aqui não muda até o fim.
    const { rows: [event] } = await db.query('SELECT status FROM events WHERE id = $1 FOR UPDATE', [id]);
    if (event.status === 'cancelled') return null;
    if (capacity < (await occupiedSeats(id, db))) return false;
    await db.query(
      `UPDATE events SET name = $2, starts_at = $3, location = $4, capacity = $5, price_cents = $6
       WHERE id = $1`,
      [id, name, startsAt, location, capacity, priceCents],
    );
    return true;
  });
}

const STATUS_LABELS = { draft: 'Rascunho', published: 'Publicado', cancelled: 'Cancelado' };

const errorList = (errors) =>
  errors.length ? `<ul role="alert">${errors.map((e) => `<li>${e}</li>`).join('')}</ul>\n` : '';

function eventForm(action, button, form = {}) {
  const input = (label, name, attributes = '') =>
    `<p><label>${label} <input name="${name}" value="${escapeHtml(form[name] ?? '')}" ${attributes} required></label></p>`;
  return `<form method="post" action="${action}">
${input('Nome', 'nome')}
${input('Data e hora de início (horário de Brasília)', 'inicio', 'type="datetime-local"')}
${input('Local', 'local')}
${input('Lotação', 'lotacao', 'type="number" min="1" step="1"')}
${input('Preço em reais', 'preco', 'inputmode="decimal" placeholder="150,00"')}
<button>${button}</button>
</form>`;
}

const newPage = (req, form, errors = []) =>
  page(req, 'Novo evento', `${errorList(errors)}${eventForm('/organizador/eventos', 'Criar evento', form)}
<p><a href="/organizador">Voltar para meus eventos</a></p>`);

const details = (event) => `<dt>Data</dt><dd>${formatDateTime(event.starts_at)}</dd>
<dt>Local</dt><dd>${escapeHtml(event.location)}</dd>
<dt>Preço</dt><dd>${formatBRL(event.price_cents)}</dd>`;

// A mensagem (só na resposta do check-in) e cada linha do painel ocupam uma linha do HTML.
function checkInBlock(path, message) {
  return `<h2>Check-in</h2>
${message ? `<p id="checkin-resultado">${message}</p>\n` : ''}<form method="post" action="${path}/checkin">
<p><label>Código do ingresso <input name="codigo" autocomplete="off" required></label></p>
<button>Fazer check-in</button>
</form>`;
}

function panelBlock(panel) {
  const rows = [
    ['Confirmados', panel.confirmed],
    ['Pendentes', panel.pending],
    ['Check-ins', panel.checkedIns],
    ['Vagas disponíveis', panel.availableSeats],
    ['Receita', formatBRL(panel.revenueCents)],
    ['Estornados', panel.refunded],
  ].map(([label, value]) => `<tr><th>${label}</th><td>${value}</td></tr>`);
  return `<h2>Painel</h2>
<table id="painel">
${rows.join('\n')}
</table>`;
}

// A ação que a situação permite; evento cancelado não tem nenhuma.
const NEXT_ACTION = { draft: ['publicar', 'Publicar'], published: ['cancelar', 'Cancelar evento'] };

// Sem form (o enviado, quando há erro), a edição vem preenchida com o que está gravado.
async function managePage(req, event, form, errors = [], message) {
  const path = `/organizador/eventos/${event.id}`;
  const saved = {
    nome: event.name,
    inicio: toField(event.starts_at),
    local: event.location,
    lotacao: event.capacity,
    preco: formatBRL(event.price_cents).slice('R$ '.length),
  };
  const [action, label] = NEXT_ACTION[event.status] ?? [];
  const button = action ? `<form method="post" action="${path}/${action}"><button>${label}</button></form>\n` : '';
  // Evento cancelado não é editado: no lugar do formulário ficam só os erros.
  const edit = event.status === 'cancelled'
    ? errorList(errors)
    : `<h2>Editar evento</h2>\n${errorList(errors)}${eventForm(path, 'Salvar', form ?? saved)}\n`;
  return page(req, event.name, `<dl>
<dt>Situação</dt><dd>${STATUS_LABELS[event.status]}</dd>
${details(event)}
<dt>Lotação</dt><dd>${event.capacity}</dd>
</dl>
${button}${checkInBlock(path, message)}
${panelBlock(await eventPanel(event.id))}
${edit}<p><a href="/organizador">Voltar para meus eventos</a></p>`);
}

const notFound = (req, res) =>
  res.status(404).send(page(req, 'Evento não encontrado', '<p><a href="/">Ver a vitrine</a></p>'));

// Sem vaga, o aviso vale para qualquer pessoa; com vaga, só o participante recebe o formulário.
function buyBlock(user, event, seats) {
  if (seats <= 0) return '<p>Ingressos esgotados</p>';
  if (!user) return '<p><a href="/entrar">Entrar para comprar</a></p>';
  if (user.role !== 'participant') return '<p>Só participantes compram ingressos</p>';
  return `<form method="post" action="/eventos/${event.id}/comprar">
<p><label>Número do cartão (16 dígitos) <input name="cartao" inputmode="numeric" autocomplete="cc-number" required></label></p>
<button>Comprar ingresso</button>
</form>`;
}

const publicPage = (req, event, seats, errors = []) =>
  page(req, event.name, `<dl>\n${details(event)}\n</dl>\n${errorList(errors)}${buyBlock(req.user, event, seats)}`);

// Verifica o dono antes de usar os campos enviados ou agir; deixa o evento em req.event.
async function owned(req, res, next) {
  req.event = await loadOwnedEvent(req, req.params.id);
  if (!req.event) return notFound(req, res);
  next();
}

// As rotas sob /organizador contam com a restrição por papel montada antes deste roteador.
export const events = Router();

events.get('/', async (req, res) => {
  // Cada evento ocupa uma única linha do HTML, mesmo que o nome ou o local tragam quebras.
  const items = (await listPublishedEvents()).map((event) =>
    `<li><a href="/eventos/${event.id}">${escapeHtml(event.name)}</a> · ${formatDateTime(event.starts_at)} · ${escapeHtml(event.location)} · ${formatBRL(event.price_cents)}</li>`
      .replace(/[\r\n]+/g, ' '),
  );
  const list = items.length ? `<ul>\n${items.join('\n')}\n</ul>` : '<p>Nenhum evento publicado</p>';
  res.send(page(req, 'Catraca', list));
});

events.get('/eventos/:id', async (req, res) => {
  const event = await findPublishedEvent(req.params.id);
  if (!event) return notFound(req, res);
  res.send(publicPage(req, event, await availableSeats(event.id)));
});

events.post('/eventos/:id/comprar', requireRole('participant'), async (req, res) => {
  // Evento fora da vitrine responde 404 antes de qualquer outra coisa: não há página dele a mostrar.
  const event = await findPublishedEvent(req.params.id);
  if (!event) return notFound(req, res);
  const { error } = await purchase({
    eventId: event.id,
    cardNumber: text(req.body?.cartao).replaceAll(' ', ''),
    channel: 'web',
    userId: req.user.id,
  });
  if (!error) return res.redirect(303, '/meus-ingressos');
  if (error === 'sold_out') return res.status(409).send(publicPage(req, event, 0));
  // Cancelado entre a consulta acima e a compra.
  if (error === 'event_not_available') return notFound(req, res);
  res.status(422).send(publicPage(req, event, await availableSeats(event.id), ['Informe um cartão com 16 dígitos']));
});

events.get('/organizador', async (req, res) => {
  const { rows } = await pool.query('SELECT * FROM events WHERE owner_id = $1 ORDER BY starts_at, id', [req.user.id]);
  const items = rows.map(
    (event) => `<li><a href="/organizador/eventos/${event.id}">${escapeHtml(event.name)}</a> · ${formatDateTime(event.starts_at)} · ${STATUS_LABELS[event.status]}</li>`,
  );
  const list = items.length ? `<ul>\n${items.join('\n')}\n</ul>` : '<p>Você ainda não tem eventos</p>';
  res.send(page(req, 'Área do organizador', `<p><a href="/organizador/eventos/novo">Novo evento</a></p>\n${list}`));
});

// Antes das rotas com :id, para "novo" não ser lido como id.
events.get('/organizador/eventos/novo', (req, res) => res.send(newPage(req)));

events.post('/organizador/eventos', async (req, res) => {
  const { form, errors, data } = readEventForm(req.body);
  if (errors.length) return res.status(422).send(newPage(req, form, errors));
  const { id } = await createEvent(req.user.id, data);
  res.redirect(303, `/organizador/eventos/${id}`);
});

events.get('/organizador/eventos/:id', owned, async (req, res) => res.send(await managePage(req, req.event)));

// Recusa pela situação do evento. Ele é relido porque pode ter mudado depois de owned.
const refuse = async (req, res, error) =>
  res.status(409).send(await managePage(req, await loadOwnedEvent(req, req.event.id), undefined, [error]));

const LOCKED = 'Evento cancelado não pode ser alterado';

// A resposta de um POST fica na barra do navegador: abrir esse endereço leva à gestão, sem agir.
events.get(
  ['checkin', 'publicar', 'cancelar'].map((action) => `/organizador/eventos/:id/${action}`),
  owned,
  (req, res) => res.redirect(303, `/organizador/eventos/${req.event.id}`),
);

events.post('/organizador/eventos/:id', owned, async (req, res) => {
  // Antes da validação: em evento cancelado a recusa não depende do que foi enviado.
  if (req.event.status === 'cancelled') return refuse(req, res, LOCKED);
  const { form, errors, data } = readEventForm(req.body);
  if (!errors.length) {
    const saved = await updateEvent(req.event.id, data);
    if (saved === null) return refuse(req, res, LOCKED);
    if (!saved) errors.push('A lotação não pode ser menor que as vagas ocupadas');
  }
  if (errors.length) return res.status(422).send(await managePage(req, req.event, form, errors));
  res.redirect(303, `/organizador/eventos/${req.event.id}`);
});

// Responde com a própria página: a mensagem e o painel já atualizado.
events.post('/organizador/eventos/:id/checkin', owned, async (req, res) => {
  const message = await checkIn(req.event.id, req.body?.codigo);
  // Relido: a situação pode ter mudado enquanto o check-in esperava a trava do evento.
  res.send(await managePage(req, await loadOwnedEvent(req, req.event.id), undefined, [], message));
});

events.post('/organizador/eventos/:id/publicar', owned, async (req, res) => {
  if (req.event.status === 'cancelled') return refuse(req, res, LOCKED);
  // Só rascunho muda: publicado fica como está e cancelado não volta.
  await pool.query(`UPDATE events SET status = 'published' WHERE id = $1 AND status = 'draft'`, [req.event.id]);
  res.redirect(303, `/organizador/eventos/${req.event.id}`);
});

events.post('/organizador/eventos/:id/cancelar', owned, async (req, res) => {
  if (!(await cancelEvent(req.event.id))) return refuse(req, res, 'Só evento publicado pode ser cancelado');
  res.redirect(303, `/organizador/eventos/${req.event.id}`);
});
