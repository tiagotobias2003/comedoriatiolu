import { test, expect } from 'bun:test';
import { orderingHours, assertOrderingOpen, ORDERING_CLOSED_MESSAGE } from './ordering-hours';

test('pedidos abrem exatamente às 10h30 de Maceió', () => {
  expect(orderingHours(new Date('2026-12-02T13:29:59Z')).open).toBe(false);
  expect(orderingHours(new Date('2026-12-02T13:30:00Z')).open).toBe(true);
  expect(() => assertOrderingOpen(new Date('2026-12-02T13:29:59Z'))).toThrow(ORDERING_CLOSED_MESSAGE);
  expect(() => assertOrderingOpen(new Date('2026-12-02T13:30:00Z'))).not.toThrow();
});
test('pedidos encerram exatamente às 22h30 de Maceió', () => {
  expect(orderingHours(new Date('2026-12-03T01:29:59Z')).open).toBe(true);
  expect(orderingHours(new Date('2026-12-03T01:30:00Z')).open).toBe(false);
  expect(() => assertOrderingOpen(new Date('2026-12-03T01:30:00Z'))).toThrow(ORDERING_CLOSED_MESSAGE);
});
test('timer conta até fechamento ou próxima abertura, inclusive após meia-noite', () => {
  expect(orderingHours(new Date('2026-12-02T13:30:00Z')).countdown).toBe('12:00:00');
  expect(orderingHours(new Date('2026-12-03T01:30:00Z')).countdown).toBe('12:00:00');
  expect(orderingHours(new Date('2026-12-03T03:00:00Z')).countdown).toBe('10:30:00');
});
test('horário vale todos os dias, sem depender do fuso do cliente', () => {
  expect(orderingHours(new Date('2026-12-06T10:30:00-03:00')).open).toBe(true);
  expect(orderingHours(new Date('2026-12-06T10:30:00+00:00')).open).toBe(false);
});