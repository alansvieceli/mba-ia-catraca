// Gateway de pagamento simulado: resultado e atraso pelo final do cartão, e o laço que aplica a resposta.
import { randomInt } from 'node:crypto';
import { pool } from './db.js';

// Faixas sorteadas, em ms. A folga até 2-5 s e 30-40 s absorve o intervalo do laço.
const FAST = [2500, 3300];
const SLOW = [32000, 36000];
const RULES = {
  '0001': ['confirmed', FAST],
  '0002': ['declined', FAST],
  '0003': ['confirmed', SLOW],
  '0004': ['declined', SLOW],
};
const INTERVAL_MS = 500;

// GATEWAY_DELAY_FACTOR encurta o atraso e existe só no ambiente de testes.
export function gatewayDecision(cardNumber, factor = Number(process.env.GATEWAY_DELAY_FACTOR || 1)) {
  const [result, [min, max]] = RULES[cardNumber.slice(-4)] ?? ['declined', FAST];
  return { result, delayMs: randomInt(min, max + 1) * factor };
}

// Uma volta do laço. Só pendente muda: resposta tardia não sobrescreve outro status.
export async function resolveDue() {
  await pool.query(`UPDATE tickets SET status = gateway_result WHERE status = 'pending' AND resolve_at <= now()`);
}

// A falha de uma volta vai para o log, e a volta seguinte tenta de novo.
export function startGateway() {
  return setInterval(() => resolveDue().catch((err) => console.error('gateway:', err.message)), INTERVAL_MS);
}
