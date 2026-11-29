// Check-in: a decisão sobre o código lido na porta do evento e a gravação da marca.
import { text } from './auth.js';
import { transaction } from './db.js';

const RELEASED = 'Entrada liberada';

// Vale a primeira situação verdadeira, nesta ordem. ticket é o ingresso que o evento da página tem
// com o código digitado, ou undefined se o código não existe ou é de outro evento.
export function checkInMessage(eventStatus, ticket) {
  if (!ticket) return 'Ingresso inválido para este evento';
  if (eventStatus === 'cancelled') return 'Evento cancelado';
  if (ticket.status !== 'confirmed') return 'Ingresso não confirmado';
  if (ticket.checked_in_at) return 'Ingresso já utilizado';
  return RELEASED;
}

// Check-in no evento eventId, já verificado como do organizador. Grava a marca só quando libera a
// entrada, sem mudar o status, e devolve a mensagem. O código vem de fora: o que não for texto, ou
// trouxer byte nulo, vale como inexistente.
export async function checkIn(eventId, codigo) {
  const code = text(codigo).trim().toUpperCase();
  return transaction(async (db) => {
    // A mesma trava da compra: duas leituras do mesmo código liberam uma entrada só, e uma mudança
    // da situação do evento feita sob a trava não se intercala com o check-in.
    const { rows: [event] } = await db.query('SELECT status FROM events WHERE id = $1 FOR UPDATE', [eventId]);
    const { rows: [ticket] } = await db.query(
      'SELECT id, status, checked_in_at FROM tickets WHERE event_id = $1 AND code = $2',
      [eventId, code],
    );
    const message = checkInMessage(event.status, ticket);
    if (message === RELEASED) await db.query('UPDATE tickets SET checked_in_at = now() WHERE id = $1', [ticket.id]);
    return message;
  });
}
