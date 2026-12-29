import { z } from 'zod';

export const counterDiscountSchema = z.object({
  type: z.enum(['fixed', 'percent']),
  value: z.number().int().min(0).max(100000000),
}).strict().refine((discount) => discount.type !== 'percent' || discount.value <= 100, 'O desconto percentual não pode superar 100%.');

export type CounterDiscount = z.infer<typeof counterDiscountSchema>;

/** Descontos do Balcão incidem sobre o subtotal e nunca deixam o total negativo. */
export function counterDiscountCents(subtotalCents: number, discount: CounterDiscount | null | undefined) {
  if (!discount || subtotalCents <= 0 || discount.value <= 0) return 0;
  const amount = discount.type === 'percent'
    ? Math.round(subtotalCents * discount.value / 100)
    : discount.value;
  return Math.min(subtotalCents, Math.max(0, amount));
}
