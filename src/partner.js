// API de parceiros, de contrato fixo definido no brief.
import { createHash, timingSafeEqual } from 'node:crypto';
import express, { Router } from 'express';
import { isId, pool } from './db.js';
import { listPublishedEvents, toIso } from './events.js';
import { availableSeats, purchase } from './tickets.js';

const DEFAULT_KEY = 'catraca-parceiro-dev';
// Resumos têm o mesmo tamanho, como o timingSafeEqual exige, qualquer que seja o valor recebido.
const digest = (value) => createHash('sha256').update(value).digest();

export const partner = Router();

// Primeiro passo de toda a API: sem a chave, nada mais é lido nem consultado.
partner.use((req, res, next) => {
  const expected = process.env.PARTNER_API_KEY || DEFAULT_KEY;
  if (!timingSafeEqual(digest(req.get('x-api-key') ?? ''), digest(expected))) {
    return res.status(401).json({ error: 'unauthorized' });
  }
  next();
});

// Um "%" mal formado no caminho faria o Express responder 400 em HTML. Escapado, o id segue como inexistente.
partner.use((req, res, next) => {
  try {
    decodeURIComponent(req.path);
  } catch {
    req.url = req.url.replaceAll('%', '%25');
  }
  next();
});

partner.get('/events', async (req, res) => {
  const events = await listPublishedEvents();
  res.json(await Promise.all(events.map(async (event) => ({
    id: String(event.id),
    name: event.name,
    startsAt: toIso(event.starts_at),
    priceCents: event.price_cents,
    availableSeats: await availableSeats(event.id),
  }))));
});

const ERROR_STATUS = { invalid_request: 422, event_not_available: 404, sold_out: 409 };
const fail = (res, error) => res.status(ERROR_STATUS[error]).json({ error });
// Mesma regra de e-mail das contas, sem o caractere nulo, que o banco não grava.
const EMAIL = /^[^@\s\x00]+@[^@\s\x00]+$/;
// JSON malformado, grande demais ou em codificação não suportada é corpo inválido como outro qualquer.
const unreadableBody = (error, req, res, next) => fail(res, 'invalid_request');

partner.post('/events/:eventId/purchases', express.json(), unreadableBody, async (req, res) => {
  // Sem corpo ou com outro Content-Type, req.body não existe.
  const { buyerEmail, cardNumber } = req.body ?? {};
  if (typeof buyerEmail !== 'string' || !EMAIL.test(buyerEmail)) return fail(res, 'invalid_request');
  // purchase() confere o cartão, o evento e a vaga, nesta ordem. Sem userId: a compra não é de conta alguma.
  const { ticket, error } = await purchase({
    eventId: req.params.eventId, cardNumber, channel: 'partner', buyerEmail,
  });
  if (error) return fail(res, error);
  res.status(202).json({ ticketId: String(ticket.id), code: ticket.code, status: ticket.status });
});

partner.get('/tickets/:ticketId', async (req, res) => {
  const { ticketId } = req.params;
  const ticket = isId(ticketId)
    && (await pool.query('SELECT * FROM tickets WHERE id = $1', [ticketId])).rows[0];
  if (!ticket) return res.status(404).json({ error: 'ticket_not_found' });
  res.json({
    ticketId: String(ticket.id),
    code: ticket.code,
    eventId: String(ticket.event_id),
    status: ticket.status,
    checkedIn: ticket.checked_in_at !== null,
  });
});
