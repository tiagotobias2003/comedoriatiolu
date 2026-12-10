import { createServerFn } from '@tanstack/react-start';
import { getRequestHeader } from '@tanstack/react-start/server';
import { createClient } from '@supabase/supabase-js';
import { z } from 'zod';
import type { Database } from '@/integrations/supabase/types';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { employeeAccess } from './access';
import { promotionSchema, promotionTokenSchema, promotionRegistrationSchema, promotionContactEditSchema, canRegisterPromotion, promotionParticipantFilter } from './promotion-rules';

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
  const { data, error } = await publicClient().rpc('read_public_promotion', { _token: token });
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
  const result = await supabaseAdmin.rpc('register_promotion_customer', { _token: data.token, _visit_id: data.visitId, _name: data.name, _phone: data.phone, _email: data.email, _address: data.address });
  if (result.error) throw new Error('Não foi possível concluir o cadastro. Atualize a página e verifique se a promoção continua ativa.');
  return { ok: true };
});

export const getPromotions = createServerFn({ method: 'GET' }).middleware([requireSupabaseAuth]).handler(async ({ context }) => {
  await employeeAccess(context, 'administration');
  const { data, error } = await context.supabase.from('promotions').select('id,token,name,description,active,created_at,image_path').order('created_at', { ascending: false }).limit(500);
  if (error) throw new Error('Não foi possível carregar as promoções.');
  const paths = (data ?? []).flatMap(p => p.image_path ? [p.image_path] : []);
  const signed = paths.length ? await context.supabase.storage.from('promotion-images').createSignedUrls(paths, 3600) : null;
  const images = new Map(signed?.data?.flatMap(i => i.path && i.signedUrl ? [[i.path, i.signedUrl] as const] : []) ?? []);
  return (data ?? []).map(p => ({ ...p, image_src: p.image_path ? images.get(p.image_path) ?? null : null }));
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
  if (result.error) throw new Error('Não foi possível salvar a promoção.');
  return { ok: true };
});
const visitsSchema = z.object({ promotionId: z.string().uuid(), page: z.number().int().min(0).max(100000) });
export const getPromotionVisits = createServerFn({ method: 'POST' }).middleware([requireSupabaseAuth]).inputValidator(i => visitsSchema.parse(i)).handler(async ({ context, data }) => {
  await employeeAccess(context, 'administration');
  const result = await context.supabase.from('promotion_visits').select('id,accessed_at,registered_at,active_at_access,promotion_customers(id,name,phone,email,address)', { count: 'exact' }).eq('promotion_id', data.promotionId).order('accessed_at', { ascending: false }).order('id').range(data.page * 50, data.page * 50 + 49);
  if (result.error) throw new Error('Não foi possível carregar os acessos.');
  return { visits: result.data ?? [], count: result.count ?? 0 };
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
    let query = supabaseAdmin.from('promotion_visits')
      .select('id,registered_at,promotion_customers!inner(name,phone),promotions!inner(name,active)', { count: 'exact' })
      .not('registered_at', 'is', null).order('registered_at', { ascending: false }).order('id');
    if (data.search) {
      const filter = promotionParticipantFilter(data.search);
      query = filter.field === 'phone' ? query.eq('promotion_customers.phone', filter.value)
        : filter.field === 'token' ? query.eq('promotions.token', filter.value)
        : query.ilike('promotion_customers.name', `%${filter.value}%`);
    }
    const result = await query.range(data.page * 20, data.page * 20 + 19);
    if (result.error) throw new Error('Não foi possível consultar os participantes das promoções.');
    return { participants: result.data ?? [], count: result.count ?? 0 };
  });