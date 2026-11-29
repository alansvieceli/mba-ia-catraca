// Check-in: a decisão sobre o código lido na porta do evento.

// Vale a primeira situação verdadeira, nesta ordem. ticket é o ingresso que o evento da página tem
// com o código digitado, ou undefined se o código não existe ou é de outro evento.
export function checkInMessage(eventStatus, ticket) {
  if (!ticket) return 'Ingresso inválido para este evento';
  if (eventStatus === 'cancelled') return 'Evento cancelado';
  if (ticket.status !== 'confirmed') return 'Ingresso não confirmado';
  if (ticket.checked_in_at) return 'Ingresso já utilizado';
  return 'Entrada liberada';
}
