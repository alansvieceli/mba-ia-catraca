import assert from 'node:assert/strict';
import { test } from 'node:test';
import { checkInMessage } from '../src/checkin.js';

const STATUSES = ['pending', 'confirmed', 'declined', 'cancelled', 'refunded'];
const MARKS = [null, new Date()];
const EVENTS = ['published', 'cancelled'];
const ticket = (status, mark) => ({ status, checked_in_at: mark });

test('sem ingresso do evento com o código: inválido, mesmo em evento cancelado', () => {
  for (const event of EVENTS) {
    assert.equal(checkInMessage(event, undefined), 'Ingresso inválido para este evento', event);
  }
});

test('evento cancelado vem antes de não confirmado, já utilizado e liberação', () => {
  for (const status of STATUSES) {
    for (const mark of MARKS) {
      assert.equal(checkInMessage('cancelled', ticket(status, mark)), 'Evento cancelado', `${status} ${mark}`);
    }
  }
});

test('ingresso não confirmado vem antes de já utilizado', () => {
  for (const status of STATUSES.filter((s) => s !== 'confirmed')) {
    for (const mark of MARKS) {
      assert.equal(checkInMessage('published', ticket(status, mark)), 'Ingresso não confirmado', `${status} ${mark}`);
    }
  }
});

test('confirmado: com marca já foi utilizado, sem marca a entrada é liberada', () => {
  assert.equal(checkInMessage('published', ticket('confirmed', new Date())), 'Ingresso já utilizado');
  assert.equal(checkInMessage('published', ticket('confirmed', null)), 'Entrada liberada');
});
