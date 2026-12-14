import { z } from 'zod';

export const promotionSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Informe o nome da promoção.').max(100),
  description: z.string().trim().max(1000),
  active: z.boolean(),
  custom_code: z.string().trim().toUpperCase().regex(/^[A-Z0-9-]{2,16}$/, 'Use de 2 a 16 letras, números ou hífens.').nullable().default(null),
  participant_limit: z.number().int().positive().max(1000000).nullable().default(null),
  expires_at: z.string().datetime({ offset: true }).nullable().default(null),
  discount_type: z.enum(['fixed', 'percent']).default('fixed'),
  discount_value: z.number().int().min(0).max(1000000).default(0),
  image_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/).nullable().optional(),
}).strict().refine(v => v.discount_type !== 'percent' || v.discount_value <= 100, 'O desconto percentual não pode superar 100%.');

export const promotionTokenSchema = z.object({ token: z.string().uuid() }).strict();
export const promotionContactSchema = z.object({
  name: z.string().trim().min(2, 'Informe seu nome.').max(100),
  address: z.string().trim().min(2, 'Informe seu endereço.').max(240),
  phone: z.string().trim().max(24).transform(v => {
    const digits = v.replace(/\D/g, '');
    return digits.length === 11 ? `55${digits}` : digits;
  }).refine(v => /^55[1-9]\d9\d{8}$/.test(v), 'Informe um WhatsApp válido com DDD.'),
  email: z.union([z.literal(''), z.string().trim().toLowerCase().email('Informe um e-mail válido.').max(255)]),
}).strict();
export const promotionRegistrationSchema = promotionContactSchema.extend({
  token: z.string().uuid(), visitId: z.string().uuid(),
  consent: z.literal(true, { errorMap: () => ({ message: 'Autorize o uso dos dados para este cadastro.' }) }),
}).strict();
export const promotionContactEditSchema = promotionContactSchema.extend({ id: z.string().uuid() }).strict();
export function canRegisterPromotion(active: boolean) { return active; }
export const promotionCodePattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function promotionParticipantFilter(search: string) {
  const trimmed = search.trim();
  if (promotionCodePattern.test(trimmed)) return { field: 'token' as const, value: trimmed.toLowerCase() };
  const digits = trimmed.replace(/\D/g, '');
  return digits.length >= 10 && !/[a-zA-Z]/.test(trimmed)
    ? { field: 'phone' as const, value: digits.length === 11 ? `55${digits}` : digits }
    : { field: 'name' as const, value: trimmed.replace(/[%_\\]/g, '') };
}
export function promotionDiscount(subtotal: number, type: 'fixed' | 'percent', value: number) {
  return Math.min(subtotal, type === 'percent' ? Math.round(subtotal * value / 100) : value);
}
export function promotionAvailability(active: boolean, expiresAt: string | null, limit: number | null, count: number, now = Date.now()) {
  if (!active) return 'Encerrada';
  if (expiresAt && Date.parse(expiresAt) <= now) return 'Expirada';
  if (limit !== null && count >= limit) return 'Vagas esgotadas';
  return 'Ativa';
}
export const couponQuoteSchema = z.object({
  code: z.string().trim().toUpperCase().min(3).max(50),
  name: promotionContactSchema.shape.name,
  phone: promotionContactSchema.shape.phone,
  subtotal: z.number().int().min(0).max(10000000),
}).strict();

export const myCouponsSchema = couponQuoteSchema.omit({ subtotal: true });
export const couponRecoverySchema = myCouponsSchema.omit({ code: true }).strict();
export function matchesPromotionContact(storedName: string, storedPhone: string, name: string, phone: string) {
  const normalize = (v: string) => v.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ');
  return normalize(storedName) === normalize(name) && storedPhone === phone;
}
export function couponStatus(redeemedAt: string | null, active: boolean, expiresAt: string | null, now = Date.now()) {
  if (redeemedAt) return 'Já utilizado';
  if (!active) return 'Promoção encerrada';
  if (expiresAt && Date.parse(expiresAt) <= now) return 'Expirado';
  return 'Válido';
}
