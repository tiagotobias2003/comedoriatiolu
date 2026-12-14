import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { employeeAccess } from './access';
import { promotionSchema, promotionTokenSchema, promotionRegistrationSchema, promotionContactEditSchema, canRegisterPromotion, promotionParticipantFilter, couponQuoteSchema, myCouponsSchema, couponRecoverySchema, matchesPromotionContact, couponStatus } from './promotion-rules';

function publicClient() {
  const key = process.env['SUPABASE_PUBLISHABLE_KEY'];
  const url = process.env['SUPABASE_URL'];
  if (!key || !url) throw new Error('Serviço indisponível.');
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (input, init) => {
      const headers = new Headers(init?.headers);
      if (key.startsWith('sb_') && headers.get('Authorization') === `Bearer ${key}`) headers.delete('Authorization');
      headers.set('apikey', key);
      return fetch(input, { ...init, headers });
    } },
  });
}
async function readPromotion(token: string) {
  const { data, error } = await publicClient().rpc('public_promotion_details', { _token: token });
  if (error) throw new Error('Não foi possível consultar a promoção.');
  return data?.[0] ?? null;
}
export const getPublicPromotion = createServerFn({ method: 'GET' }).inputValidator(i => promotionTokenSchema.parse(i)).handler(async ({ data }) => {
  const promotion = await readPromotion(data.token);
  if (!promotion) return null;
  const client = publicClient();
  const image = await client.rpc('read_public_promotion_image', { _token: data.token });
  if (image.error) throw new Error('Não foi possível carregar a imagem da promoção.');
  const signed = image.data ? await client.storage.from('promotion-images').createSignedUrl(image.data, 3600) : null;
  return { ...promotion, image_src: signed?.data?.signedUrl ?? null };
});

export const beginPromotionVisit = createServerFn({ method: 'POST' }).inputValidator(i => promotionTokenSchema.parse(i)).handler(async ({ data }) => {
  const promotion = await readPromotion(data.token);
  if (!promotion) throw new Error('Código promocional não encontrado.');
  const source = `${getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for') ?? 'unknown'}|${getRequestHeader('user-agent') ?? ''}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  const fingerprint = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const result = await supabaseAdmin.rpc('begin_promotion_visit', { _token: data.token, _fingerprint: fingerprint });
  if (result.error || !result.data) throw new Error('Não foi possível registrar o acesso. Tente novamente mais tarde.');
  return { visitId: result.data };
});
export const registerPromotionCustomer = createServerFn({ method: 'POST' }).inputValidator(i => promotionRegistrationSchema.parse(i)).handler(async ({ data }) => {
  const promotion = await readPromotion(data.token);
  if (!promotion || !canRegisterPromotion(promotion.active)) throw new Error('Esta promoção foi encerrada.');
  const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
  const result = await supabaseAdmin.rpc('issue_promotion_coupon', { _token: data.token, _visit_id: data.visitId, _name: data.name, _phone: data.phone, _email: data.email, _address: data.address });
  if (result.error) throw new Error(result.error.message);
  return { ok: true, code: result.data };
});

export const getPromotions = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await employeeAccess(context, 'administration');
  const { data, error } = await context.supabase.from('promotions').select('id,token,name,description,active,created_at,image_path,custom_code,participant_limit,expires_at,discount_type,discount_value,promotion_coupons(count)').order('created_at', { ascending: false }).limit(500);
  if (error) throw new Error('Não foi possível carregar as promoções.');
  const paths = (data ?? []).flatMap(p => p.image_path ? [p.image_path] : []);
  const signed = paths.length ? await context.supabase.storage.from('promotion-images').createSignedUrls(paths, 3600) : null;
  const images = new Map(signed?.data?.flatMap(i => i.path && i.signedUrl ? [[i.path, i.signedUrl] as const] : []) ?? []);
  return (data ?? []).map(p => ({ ...p, discount_type: p.discount_type === 'percent' ? 'percent' as const : 'fixed' as const, participant_count: p.promotion_coupons[0]?.count ?? 0, image_src: p.image_path ? images.get(p.image_path) ?? null : null }));
});
export const savePromotion = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(i => promotionSchema.parse(i)).handler(async ({ context, data }) => {
  await employeeAccess(context, 'administration');
  const { id, image_path, ...fields } = data;
  const values = { ...fields, ...(image_path !== undefined ? { image_path } : {}) };
  if (values.image_path) {
    const current = id ? await context.supabase.from('promotions').select('image_path').eq('id', id).single() : null;
    if (current?.error) throw new Error('Promoção não encontrada.');
    if (current?.data?.image_path !== values.image_path && !values.image_path.startsWith(`${context.userId}/`)) throw new Error('Imagem não autorizada.');
    const image = await context.supabase.storage.from('promotion-images').createSignedUrl(values.image_path, 60);
    if (image.error) throw new Error('Envie a imagem antes de salvar a promoção.');
  }
  const result = id ? await context.supabase.from('promotions').update(values).eq('id', id).select('id').single() : await context.supabase.from('promotions').insert(values).select('id').single();
  if (result.error) throw new Error(result.error.code === '23505' ? 'Este código personalizado já pertence a outra promoção.' : 'Não foi possível salvar a promoção.');
  return { ok: true };
});
const visitsSchema = z.object({ promotionId: z.string().uuid(), page: z.number().int().min(0).max(100000) });
export const getPromotionVisits = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(i => visitsSchema.parse(i)).handler(async ({ context, data }) => {
  await employeeAccess(context, 'administration');
  const result = await context.supabase.from('promotion_visits').select('id,accessed_at,registered_at,active_at_access,promotion_customers(id,name,phone,email,address)', { count: 'exact' }).eq('promotion_id', data.promotionId).order('accessed_at', { ascending: false }).order('id').range(data.page * 50, data.page * 50 + 49);
  if (result.error) throw new Error('Não foi possível carregar os acessos.');
  const ids = (result.data ?? []).flatMap(v => v.promotion_customers ? [v.promotion_customers.id] : []);
  const coupons = ids.length ? await context.supabase.from('promotion_coupons').select('customer_id,code,redeemed_at').eq('promotion_id', data.promotionId).in('customer_id', ids) : null;
  if (coupons?.error) throw new Error('Não foi possível carregar os códigos dos acessos.');
  return { visits: (result.data ?? []).map(v => ({ ...v, coupon: coupons?.data?.find(c => c.customer_id === v.promotion_customers?.id) ?? null })), count: result.count ?? 0 };
});
export const getPromotionCustomers = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(i => z.object({ search: z.string().trim().max(100), page: z.number().int().min(0).max(100000) }).parse(i)).handler(async ({ context, data }) => {
  await employeeAccess(context, 'administration');
  let query = context.supabase.from('promotion_customers').select('id,name,phone,email,address,created_at', { count: 'exact' }).order('name').order('id');
  if (data.search) query = query.ilike('name', `%${data.search.replace(/[%_\\]/g, '')}%`);
  const result = await query.range(data.page * 50, data.page * 50 + 49);
  if (result.error) throw new Error('Não foi possível carregar os clientes das promoções.');
  return { customers: result.data ?? [], count: result.count ?? 0 };
});
export const savePromotionCustomer = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(i => promotionContactEditSchema.parse(i)).handler(async ({ context, data }) => {
  await employeeAccess(context, 'administration');
  const { id, ...values } = data;
  const result = await context.supabase.from('promotion_customers').update(values).eq('id', id).select('id').single();
  if (result.error) throw new Error('Não foi possível salvar. Verifique se o WhatsApp já está cadastrado.');
  return { ok: true };
});

export const getCounterPromotionParticipants = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(i => z.object({ search: z.string().trim().max(100), page: z.number().int().min(0).max(100000) }).strict().parse(i))
  .handler(async ({ context, data }) => {
    await employeeAccess(context, 'counter');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    if (!data.search) return { participants: [], count: 0 };
    let query = supabaseAdmin.from('promotion_coupons')
      .select('id,code,created_at,redeemed_at,order_id,promotion_customers!inner(name,phone),promotions!inner(name,active,expires_at,custom_code)', { count: 'exact' })
      .order('created_at', { ascending: false }).order('id');
    const filter = promotionParticipantFilter(data.search);
    if (filter.field === 'phone') query = query.eq('promotion_customers.phone', filter.value);
    else if (filter.field === 'token') query = query.eq('promotions.token', filter.value);
    else if (/^TL-[A-Z0-9]+$/i.test(data.search)) query = query.eq('code', data.search.toUpperCase());
    else {
      const campaign = await supabaseAdmin.from('promotions').select('id').eq('custom_code', data.search.toUpperCase()).maybeSingle();
      query = campaign.data ? query.eq('promotion_id', campaign.data.id) : query.ilike('promotion_customers.name', `%${filter.value}%`);
    }
    const result = await query.range(data.page * 20, data.page * 20 + 19);
    if (result.error) throw new Error('Não foi possível consultar os participantes das promoções.');
    return { participants: (result.data ?? []).map(c => ({ ...c, registered_at: c.created_at })), count: result.count ?? 0 };
  });

export const quotePromotionCoupon = createServerFn({ method: 'POST' })
  .inputValidator(i => couponQuoteSchema.parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('quote_promotion_coupon', { _code: data.code, _name: data.name, _phone: data.phone, _subtotal: data.subtotal });
    if (result.error || !result.data?.[0]) throw new Error(result.error?.message ?? 'Código indisponível.');
    return { code: data.code, discountCents: result.data[0].discount_cents, promotionName: result.data[0].promotion_name };
  });
export const getMyPromotionCoupons = createServerFn({ method: 'POST' })
  .inputValidator(i => myCouponsSchema.parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    // A possessed coupon is the bearer proof; name/phone alone must never reveal codes.
    const proof = await supabaseAdmin.from('promotion_coupons').select('customer_id,promotion_customers!inner(name,phone)').eq('code', data.code).maybeSingle();
    if (proof.error || !proof.data || !matchesPromotionContact(proof.data.promotion_customers.name, proof.data.promotion_customers.phone, data.name, data.phone)) throw new Error('Confira o código recebido, seu nome e WhatsApp do cadastro.');
    const result = await supabaseAdmin.from('promotion_coupons').select('code,redeemed_at,created_at,promotions!inner(name,active,expires_at,discount_type,discount_value)').eq('customer_id', proof.data.customer_id).order('created_at', { ascending: false }).limit(100);
    if (result.error) throw new Error('Não foi possível consultar seus códigos.');
    return (result.data ?? []).map(c => ({ code: c.code, redeemedAt: c.redeemed_at, promotionName: c.promotions.name, expiresAt: c.promotions.expires_at, discountType: c.promotions.discount_type, discountValue: c.promotions.discount_value, status: couponStatus(c.redeemed_at, c.promotions.active, c.promotions.expires_at) }));
  });
export const redeemCounterCoupon = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth])
  .inputValidator(i => z.object({ id: z.string().uuid() }).strict().parse(i))
  .handler(async ({ context, data }) => {
    await employeeAccess(context, 'counter');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('redeem_counter_coupon', { _id: data.id, _operator: context.userId });
    if (result.error) throw new Error(result.error.message);
    return { ok: true };
  });

async function recoveryFingerprint() {
  const source = `${getRequestHeader('cf-connecting-ip') ?? getRequestHeader('x-forwarded-for') ?? 'unknown'}|${getRequestHeader('user-agent') ?? ''}`;
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(source));
  return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, '0')).join('');
}
export const requestCouponRecovery = createServerFn({ method: 'POST' })
  .inputValidator(i => couponRecoverySchema.parse(i))
  .handler(async ({ data }) => {
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('request_promotion_coupon_recovery', { _name: data.name, _phone: data.phone, _fingerprint: await recoveryFingerprint() });
    if (result.error) throw new Error(result.error.message === 'Muitas solicitações. Tente novamente mais tarde.' ? result.error.message : 'Não foi possível enviar a solicitação. Tente novamente.');
    // Deliberately identical whether or not the contact owns a coupon.
    return { ok: true };
  });
export const getCounterCouponRecoveries = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await employeeAccess(context, 'counter');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.from('promotion_coupon_recoveries')
      .select('id,created_at,requested_name,requested_phone,promotion_customers!inner(name,phone)')
      .eq('status', 'pending').order('created_at').order('id').limit(50);
    if (result.error) throw new Error('Não foi possível carregar as recuperações de cupom.');
    return { requests: result.data ?? [] };
  });
export const verifyCounterCouponRecovery = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator(i => z.object({ id: z.string().uuid() }).strict().parse(i))
  .handler(async ({ context, data }) => {
    await employeeAccess(context, 'counter');
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const result = await supabaseAdmin.rpc('verify_promotion_coupon_recovery', { _id: data.id, _operator: context.userId });
    if (result.error) throw new Error(result.error.message);
    return { coupons: result.data ?? [] };
  });
