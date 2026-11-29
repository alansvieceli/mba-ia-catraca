import assert from 'node:assert/strict';
import { test } from 'node:test';
import { formatDateTime, readEventForm } from '../src/events.js';
import { formatBRL, parseBRL } from '../src/money.js';

const valid = { nome: 'Show', inicio: '2099-03-10T21:00', local: 'Porão', lotacao: '2', preco: '150,00' };
const errors = (changes) => readEventForm({ ...valid, ...changes }).errors;

test('150,00 vira 15000 e volta como R$ 150,00, com espaço comum', () => {
  assert.equal(parseBRL('150,00'), 15000);
  assert.equal(formatBRL(15000), 'R$ 150,00');
});

test('preço no formato brasileiro é convertido em centavos exatos', () => {
  const cases = {
    150: 15000, '1.500,5': 150050, '1500,05': 150005, ' 0,01 ': 1, '0,29': 29,
    '1.234.567,89': 123456789, '21474836,47': 2147483647,
  };
  for (const [text, cents] of Object.entries(cases)) assert.equal(parseBRL(text), cents, text);
  assert.equal(formatBRL(1), 'R$ 0,01');
  assert.equal(formatBRL(123456789), 'R$ 1.234.567,89');
});

test('preço zero, negativo, com ponto decimal, mal formado ou grande demais é rejeitado', () => {
  const invalid = [
    '0', '0,00', '-5', 'abc', '150.00', '10,999', '', '   ', '1,', ',50', '1.50,00', '15.00,0', '1 500',
    '0.001', '0.500', '01.500', '00.001,00',
    'R$ 10', '1e3', '21474836,48', '999999999,00', '9'.repeat(400), undefined,
  ];
  for (const text of invalid) assert.equal(parseBRL(text), null, String(text));
  assert.deepEqual(errors({ preco: '0' }), ['Informe um preço em reais maior que zero (ex.: 150,00)']);
});

test('lotação 0, 1.5 ou fora do inteiro é rejeitada', () => {
  for (const lotacao of ['0', '-1', '1.5', '1,5', 'abc', '', ' 2', '1e3', '2147483648', '99999999999']) {
    assert.deepEqual(errors({ lotacao }), ['A lotação deve ser um número inteiro de no mínimo 1'], lotacao);
  }
  assert.deepEqual(errors({ lotacao: '1' }), []);
  assert.deepEqual(errors({ lotacao: '2147483647' }), []);
});

test('data é lida e exibida no deslocamento -03:00', () => {
  const { data } = readEventForm(valid);
  assert.equal(data.startsAt.toISOString(), '2099-03-11T00:00:00.000Z');
  assert.equal(formatDateTime(data.startsAt), '10/03/2099 21:00');
});

test('data de ontem ou do minuto que passou é rejeitada', () => {
  // Valor do campo datetime-local para um instante, no deslocamento -03:00.
  const field = (ms) => new Date(ms - 3 * 36e5).toISOString().slice(0, 16);
  for (const ago of [864e5, 6e4]) {
    assert.deepEqual(errors({ inicio: field(Date.now() - ago) }), ['A data de início precisa estar no futuro']);
  }
  assert.deepEqual(errors({ inicio: field(Date.now() + 12e4) }), []);
});

test('data inexistente ou mal formada é rejeitada', () => {
  const invalid = [
    '2099-02-30T10:00', '2099-04-31T10:00', '2099-13-01T10:00', '2099-01-01T24:00', '2099-01-01T10:60',
    '2099-01-01', '2099-01-01 10:00', '2099-01-01T10:00:00', '2099-01-01T10:00Z', 'abc', '',
  ];
  for (const inicio of invalid) {
    assert.deepEqual(errors({ inicio }), ['Informe uma data de início válida'], inicio);
  }
});

test('nome e local são obrigatórios e ficam sem espaços nas pontas', () => {
  assert.deepEqual(errors({ nome: '   ' }), ['Informe o nome do evento']);
  assert.deepEqual(errors({ local: '' }), ['Informe o local do evento']);
  const { data } = readEventForm({ ...valid, nome: '  Show  ', local: ' Porão ' });
  assert.equal(data.name, 'Show');
  assert.equal(data.location, 'Porão');
});

test('campo ausente, repetido ou com byte nulo é inválido, e todos os erros voltam juntos', () => {
  assert.equal(readEventForm(undefined).errors.length, 5);
  assert.equal(readEventForm({}).errors.length, 5);
  const repeated = Object.fromEntries(Object.entries(valid).map(([k, v]) => [k, [v, v]]));
  assert.equal(readEventForm(repeated).errors.length, 5);
  assert.deepEqual(errors({ nome: 'a\0b' }), ['Informe o nome do evento']);
});

test('campos de dono e de situação não entram nos dados', () => {
  const { data } = readEventForm({ ...valid, status: 'published', owner_id: '2' });
  assert.deepEqual(Object.keys(data).sort(), ['capacity', 'location', 'name', 'priceCents', 'startsAt']);
});
