import { describe, expect, it } from 'bun:test';
import { counterDiscountCents, counterDiscountSchema } from './counter-discount';

describe('Desconto manual do Balcão', () => {
  it('calcula desconto fixo em centavos sem ultrapassar o subtotal', () => {
    expect(counterDiscountCents(2000, { type: 'fixed', value: 500 })).toBe(500);
    expect(counterDiscountCents(2000, { type: 'fixed', value: 5000 })).toBe(2000);
  });

  it('calcula desconto percentual com arredondamento em centavos', () => {
    expect(counterDiscountCents(1599, { type: 'percent', value: 10 })).toBe(160);
    expect(counterDiscountCents(1599, { type: 'percent', value: 100 })).toBe(1599);
  });

  it('rejeita percentual acima de 100 e valores negativos', () => {
    expect(() => counterDiscountSchema.parse({ type: 'percent', value: 101 })).toThrow();
    expect(() => counterDiscountSchema.parse({ type: 'fixed', value: -1 })).toThrow();
  });
});
