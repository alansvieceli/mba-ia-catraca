// Painel do evento: os números da página de gestão, somando as vendas de todos os canais.
import { pool } from './db.js';
import { availableSeats } from './tickets.js';

// Receita é a soma do preço guardado em cada ingresso confirmado, não o preço atual do evento.
export async function eventPanel(eventId) {
  const { rows: [totals] } = await pool.query(
    `SELECT count(*) FILTER (WHERE status = 'confirmed') AS confirmed,
            count(*) FILTER (WHERE status = 'pending') AS pending,
            count(checked_in_at) FILTER (WHERE status = 'confirmed') AS "checkedIns",
            coalesce(sum(price_cents) FILTER (WHERE status = 'confirmed'), 0) AS "revenueCents",
            count(*) FILTER (WHERE status = 'refunded') AS refunded
     FROM tickets WHERE event_id = $1`,
    [eventId],
  );
  // count e sum chegam do pg como texto.
  const numbers = Object.fromEntries(Object.entries(totals).map(([name, value]) => [name, Number(value)]));
  return { ...numbers, availableSeats: await availableSeats(eventId) };
}
