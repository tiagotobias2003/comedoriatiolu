import { z } from 'zod';

export const promotionSchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(2, 'Informe o nome da promoção.').max(100),
  description: z.string().trim().max(1000),
  active: z.boolean(),
  image_path: z.string().regex(/^[0-9a-f-]{36}\/[0-9a-f-]{36}\.(jpg|png|webp)$/).nullable().optional(),
}).strict();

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