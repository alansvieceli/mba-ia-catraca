// Cancelamento: a situação do evento e os status dos ingressos, numa transação só. Não tem volta.
import { transaction } from './db.js';

// eventId é de um evento já verificado por loadOwnedEvent. Devolve false, sem mudar nada, se o
// evento não estava publicado.
export async function cancelEvent(eventId) {
  return transaction(async (db) => {
    // Trava a linha do evento até o COMMIT: compra, edição e check-in esperam, e de dois
    // cancelamentos simultâneos só um altera a linha.
    const { rowCount } = await db.query(
      `UPDATE events SET status = 'cancelled' WHERE id = $1 AND status = 'published'`,
      [eventId],
    );
    if (!rowCount) return false;
    // Um comando só: o gateway não trava o evento e, com um comando por status, confirmaria um
    // pendente no meio. Assim a linha que ele estiver alterando é esperada e reavaliada.
    await db.query(
      `UPDATE tickets SET status = CASE status WHEN 'confirmed' THEN 'refunded' ELSE 'cancelled' END
       WHERE event_id = $1 AND status IN ('pending', 'confirmed')`,
      [eventId],
    );
    return true;
  });
}
