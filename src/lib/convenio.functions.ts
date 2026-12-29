import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import type { SupabaseClient } from '@supabase/supabase-js';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import type { Database } from '@/integrations/supabase/types';
import { employeeAccess } from '@/lib/access';
import { getReportRange } from '@/lib/report-rules';

type Context = { supabase: SupabaseClient<Database>; userId: string };
type PaymentSummary = { convenio_employee_id: string | null; amount_cents: number; created_at: string; orders: { status: string } };
type PaymentDetail = {
  id: string;
  amount_cents: number;
  created_at: string;
  convenio_settlement_id: string | null;
  orders: { id: string; order_number: number; status: string; created_at: string };
};
type Settlement = { id: string; period_start: string; period_end: string; total_cents: number; created_at: string };

async function requireConvenioManager(context: Context) {
  const access = await employeeAccess(context, 'counter');
  if (access.role !== 'admin' && access.role !== 'gerente') throw new Error('Somente administradores e gerentes podem consultar o Convênio.');
  return access;
}

async function readAll<T>(
  read: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
  message: string,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const result = await read(from, from + 999);
    if (result.error) throw new Error(message);
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const dateValue = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const detailsInput = z.object({ employeeId: z.string().uuid(), startDate: dateValue.optional(), endDate: dateValue.optional() }).strict();

function optionalRange(startDate?: string, endDate?: string) {
  if (!startDate && !endDate) return null;
  if (!startDate || !endDate) throw new Error('Informe as datas inicial e final.');
  return getReportRange('custom', startDate, endDate);
}

export const getEmployeeConvenioSummary = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await requireConvenioManager(context);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const access = await supabaseAdmin.from('employee_access').select('user_id,role,status').neq('status', 'pending').order('user_id');
    if (access.error) throw new Error('Não foi possível carregar os colaboradores.');
    const ids = (access.data ?? []).map((row) => row.user_id);
    const people = ids.length ? await supabaseAdmin.from('profiles').select('id,display_name').in('id', ids) : { data: [], error: null };
    if (people.error) throw new Error('Não foi possível carregar os nomes dos colaboradores.');
    const payments = await readAll<PaymentSummary>(
      (from, to) => supabaseAdmin.from('order_payments')
        .select('convenio_employee_id,amount_cents,created_at,orders!inner(status)')
        .eq('payment_method', 'convenio')
        .is('convenio_settlement_id', null)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
      'Não foi possível calcular os consumos pendentes.',
    );
    const pending = new Map<string, { totalCents: number; lastConsumptionAt: string | null }>();
    for (const payment of payments) {
      if (!payment.convenio_employee_id || payment.orders.status === 'cancelled') continue;
      const current = pending.get(payment.convenio_employee_id) ?? { totalCents: 0, lastConsumptionAt: null };
      current.totalCents += payment.amount_cents;
      if (!current.lastConsumptionAt || payment.created_at > current.lastConsumptionAt) current.lastConsumptionAt = payment.created_at;
      pending.set(payment.convenio_employee_id, current);
    }
    return (access.data ?? []).map((row) => ({
      id: row.user_id,
      name: people.data?.find((person) => person.id === row.user_id)?.display_name ?? 'Colaborador',
      role: row.role,
      status: row.status,
      pendingCents: pending.get(row.user_id)?.totalCents ?? 0,
      lastConsumptionAt: pending.get(row.user_id)?.lastConsumptionAt ?? null,
    }));
  });

export const getEmployeeConvenioDetails = createServerFn({ method: 'GET' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => detailsInput.parse(input))
  .handler(async ({ context, data }) => {
    await requireConvenioManager(context);
    const range = optionalRange(data.startDate, data.endDate);
    const { supabaseAdmin } = await import('@/integrations/supabase/client.server');
    const [profile, access] = await Promise.all([
      supabaseAdmin.from('profiles').select('id,display_name').eq('id', data.employeeId).maybeSingle(),
      supabaseAdmin.from('employee_access').select('role,status').eq('user_id', data.employeeId).maybeSingle(),
    ]);
    if (profile.error || !profile.data) throw new Error('Colaborador não encontrado.');
    if (access.error || !access.data) throw new Error('Colaborador não encontrado.');
    const payments = await readAll<PaymentDetail>(
      (from, to) => supabaseAdmin.from('order_payments')
        .select('id,amount_cents,created_at,convenio_settlement_id,orders!inner(id,order_number,status,created_at)')
        .eq('payment_method', 'convenio')
        .eq('convenio_employee_id', data.employeeId)
        .order('created_at', { ascending: false })
        .order('id', { ascending: false })
        .range(from, to),
      'Não foi possível carregar o extrato do colaborador.',
    );
    const filtered = payments.filter((payment) => {
      if (payment.orders.status === 'cancelled') return false;
      if (!range) return true;
      return payment.orders.created_at >= range.start && payment.orders.created_at < range.end;
    });
    const orderIds = [...new Set(filtered.map((payment) => payment.orders.id))];
    const itemsByOrder = new Map<string, { item_name: string; quantity: number }[]>();
    for (let index = 0; index < orderIds.length; index += 200) {
      const ids = orderIds.slice(index, index + 200);
      const items = await readAll<{ order_id: string; item_name: string; quantity: number }>(
        (from, to) => supabaseAdmin.from('order_items').select('order_id,item_name,quantity').in('order_id', ids).order('order_id').order('id').range(from, to),
        'Não foi possível carregar os itens do consumo.',
      );
      for (const item of items) itemsByOrder.set(item.order_id, [...(itemsByOrder.get(item.order_id) ?? []), { item_name: item.item_name, quantity: item.quantity }]);
    }
    const settlements = await readAll<Settlement>(
      (from, to) => supabaseAdmin.from('employee_convenio_settlements').select('id,period_start,period_end,total_cents,created_at').eq('employee_id', data.employeeId).order('created_at', { ascending: false }).order('id', { ascending: false }).range(from, to),
      'Não foi possível carregar os fechamentos do colaborador.',
    );
    return {
      employee: { id: profile.data.id, name: profile.data.display_name, role: access.data?.role ?? null },
      period: { startDate: data.startDate ?? null, endDate: data.endDate ?? null },
      entries: filtered.map((payment) => ({
        id: payment.id,
        orderId: payment.orders.id,
        orderNumber: payment.orders.order_number,
        createdAt: payment.orders.created_at,
        amountCents: payment.amount_cents,
        status: payment.convenio_settlement_id ? 'discounted' : 'pending',
        items: itemsByOrder.get(payment.orders.id) ?? [],
      })),
      settlements,
    };
  });

export const closeEmployeeConvenioPeriod = createServerFn({ method: 'POST' })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => z.object({ employeeId: z.string().uuid(), startDate: dateValue, endDate: dateValue }).strict().parse(input))
  .handler(async ({ context, data }) => {
    await requireConvenioManager(context);
    getReportRange('custom', data.startDate, data.endDate);
    const { data: settlementId, error } = await context.supabase.rpc('close_employee_convenio_period', {
      _employee_id: data.employeeId,
      _period_start: data.startDate,
      _period_end: data.endDate,
    });
    if (error) {
      if (/No pending consumption/i.test(error.message)) throw new Error('Não há consumo pendente neste período.');
      if (/Invalid period/i.test(error.message)) throw new Error('Informe um período válido.');
      throw new Error('Não foi possível fechar o período do Convênio.');
    }
    return { ok: true, settlementId };
  });
