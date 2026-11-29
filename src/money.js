// Dinheiro em centavos inteiros; texto em reais no formato brasileiro.

// O grupo de milhar não começa com zero: "0.500" é ambíguo (meio real ou quinhentos?) e é recusado.
const BRL = /^(\d+|[1-9]\d{0,2}(\.\d{3})+)(,\d{1,2})?$/;
// Teto da coluna integer do banco.
export const MAX_INT = 2147483647;

// "1.500,5" -> 150050. Devolve null se o texto não for um valor maior que zero.
export function parseBRL(text) {
  const value = String(text ?? '').trim();
  if (!BRL.test(value)) return null;
  const [reais, cents = ''] = value.replaceAll('.', '').split(',');
  const total = Number(reais) * 100 + Number(cents.padEnd(2, '0'));
  return total >= 1 && total <= MAX_INT ? total : null;
}

// 150050 -> "R$ 1.500,50", com espaço comum depois de "R$".
export function formatBRL(cents) {
  const reais = String(Math.trunc(cents / 100)).replace(/\B(?=(\d{3})+$)/g, '.');
  return `R$ ${reais},${String(cents % 100).padStart(2, '0')}`;
}
