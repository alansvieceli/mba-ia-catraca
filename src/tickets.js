// Ingressos: o serviço de compra de todos os canais, as vagas e "Meus ingressos".
import { randomInt } from 'node:crypto';
import { Router } from 'express';
import { escapeHtml, page, requireRole } from './auth.js';
import { isId, pool, transaction } from './db.js';
import { gatewayDecision } from './gateway.js';

const CARD = /^\d{16}$/;
// Sem I, O, 0 e 1, que se confundem na leitura.
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const newCode = () => Array.from({ length: 8 }, () => ALPHABET[randomInt(ALPHABET.length)]).join('');

// Vagas ocupadas: pendentes e confirmados.
export async function occupiedSeats(eventId, db = pool) {
  const { rows } = await db.query(
    `SELECT count(*)::int AS n FROM tickets WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
    [eventId],
  );
  return rows[0].n;
}

// Lotação menos as ocupadas; zero em evento cancelado ou inexistente.
export async function availableSeats(eventId, db = pool) {
  const { rows: [event] } = await db.query('SELECT capacity, status FROM events WHERE id = $1', [eventId]);
  if (!event || event.status === 'cancelled') return 0;
  return event.capacity - (await occupiedSeats(eventId, db));
}

// Compra de um ingresso. Devolve { ticket } ou { error }, conferindo cartão, evento e vaga, nesta ordem.
// O número do cartão não é gravado: dele saem só o resultado e o atraso do gateway.
export async function purchase({ eventId, cardNumber, channel, userId = null, buyerEmail = null }) {
  if (typeof cardNumber !== 'string' || !CARD.test(cardNumber)) return { error: 'invalid_request' };
  if (!isId(eventId)) return { error: 'event_not_available' };
  const { result, delayMs } = gatewayDecision(cardNumber);
  return transaction(async (db) => {
    // A trava na linha do evento enfileira as compras dele: a contagem seguinte já vê as anteriores.
    // Todas as consultas usam esta conexão; pedir outra ao pool esgotaria as conexões numa rajada.
    const { rows: [event] } = await db.query('SELECT status, price_cents FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    if (event?.status !== 'published') return { error: 'event_not_available' };
    if ((await availableSeats(eventId, db)) <= 0) return { error: 'sold_out' };
    // Código repetido não insere linha (e não aborta a transação): sorteia outro.
    for (let attempt = 0; attempt < 5; attempt++) {
      const { rows: [ticket] } = await db.query(
        `INSERT INTO tickets (event_id, user_id, buyer_email, channel, code, price_cents, gateway_result, resolve_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, clock_timestamp() + $8 * interval '1 millisecond')
         ON CONFLICT (code) DO NOTHING RETURNING *`,
        [eventId, userId, buyerEmail, channel, newCode(), event.price_cents, result, delayMs],
      );
      if (ticket) return { ticket };
    }
    throw new Error('não foi possível gerar um código de ingresso único');
  });
}

const STATUS_LABELS = {
  pending: 'pendente',
  confirmed: 'confirmado',
  declined: 'recusado',
  cancelled: 'cancelado',
  refunded: 'estornado',
};

export const tickets = Router();

tickets.get('/meus-ingressos', requireRole('participant'), async (req, res) => {
  const { rows } = await pool.query(
    `SELECT t.status, t.code, e.name FROM tickets t JOIN events e ON e.id = t.event_id
     WHERE t.user_id = $1 ORDER BY t.id DESC`,
    [req.user.id],
  );
  // Cada ingresso ocupa uma única linha do HTML.
  const lines = rows.map((ticket) =>
    `<tr><td>${escapeHtml(ticket.name)}</td><td>${STATUS_LABELS[ticket.status]}</td><td>${ticket.code}</td></tr>`
      .replace(/[\r\n]+/g, ' '),
  );
  const list = lines.length
    ? `<table>\n<tr><th>Evento</th><th>Status</th><th>Código</th></tr>\n${lines.join('\n')}\n</table>`
    : '<p>Você ainda não tem ingressos</p>';
  res.send(page(req, 'Meus ingressos', `${list}\n<p><a href="/">Ver a vitrine</a></p>`));
});
