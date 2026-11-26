import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Database } from "@/integrations/supabase/types";
import { employeeAccess } from "@/lib/access";
import {
  getReportRange,
  summarizeDeliveryOrders,
  summarizeOrders,
  summarizePayments,
  type ReportOrder,
  type ReportRange,
} from "@/lib/report-rules";

const reportInput = z.object({
  kind: z.enum(["cash", "delivery"]),
  period: z.enum(["daily", "weekly", "monthly", "custom"]),
  startDate: z.string().max(10).optional(),
  endDate: z.string().max(10).optional(),
});

type Context = { supabase: SupabaseClient<Database>; userId: string };
type Access = Awaited<ReturnType<typeof employeeAccess>>;

async function readAll<T>(
  read: (from: number, to: number) => Promise<{ data: T[] | null; error: { message: string } | null }>,
  errorMessage: string,
) {
  const rows: T[] = [];
  for (let from = 0; ; from += 1000) {
    const result = await read(from, from + 999);
    if (result.error) throw new Error(errorMessage);
    const page = result.data ?? [];
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

async function cashReport(context: Context, access: Access, range: ReportRange) {
  const [orders, sessions, movements] = await Promise.all([
    readAll<ReportOrder>(async (from, to) => {
      let query = context.supabase
        .from("orders")
        .select("id,order_number,customer_name,total_cents,delivery_fee_cents,status,order_source,fulfillment_type,payment_method,created_at")
        .gte("created_at", range.start)
        .lt("created_at", range.end)
        .order("created_at", { ascending: false })
        .range(from, to);
      if (access.role === "caixa") query = query.eq("operator_id", context.userId);
      return query;
    }, "Não foi possível carregar as vendas do relatório."),
    readAll<{ id: string; status: string }>(async (from, to) => {
      let query = context.supabase
        .from("cash_sessions")
        .select("id,status")
        .gte("opened_at", range.start)
        .lt("opened_at", range.end)
        .order("opened_at", { ascending: false })
        .range(from, to);
      if (access.role === "caixa") query = query.eq("operator_id", context.userId);
      return query;
    }, "Não foi possível carregar os caixas do relatório."),
    readAll<{ movement_type: string; amount_cents: number }>(async (from, to) => {
      let query = context.supabase
        .from("cash_movements")
        .select("movement_type,amount_cents")
        .gte("created_at", range.start)
        .lt("created_at", range.end)
        .order("created_at", { ascending: false })
        .range(from, to);
      if (access.role === "caixa") query = query.eq("operator_id", context.userId);
      return query;
    }, "Não foi possível carregar as movimentações do relatório."),
  ]);

  const valid = orders.filter((order) => order.status !== "cancelled");
  const paymentRows: { order_id: string; payment_method: string; amount_cents: number }[] = [];
  for (let index = 0; index < valid.length; index += 500) {
    const ids = valid.slice(index, index + 500).map((order) => order.id);
    if (!ids.length) continue;
    const result = await context.supabase
      .from("order_payments")
      .select("order_id,payment_method,amount_cents")
      .in("order_id", ids);
    if (result.error) throw new Error("Não foi possível carregar os pagamentos do relatório.");
    paymentRows.push(...(result.data ?? []));
  }

  const paymentsByOrder = new Map<string, typeof paymentRows>();
  for (const payment of paymentRows) {
    paymentsByOrder.set(payment.order_id, [...(paymentsByOrder.get(payment.order_id) ?? []), payment]);
  }
  const paymentEntries = valid.flatMap((order) => {
    const recorded = paymentsByOrder.get(order.id);
    if (recorded?.length) return recorded.map((payment) => ({ method: payment.payment_method, amountCents: payment.amount_cents }));
    return [{ method: order.payment_method, amountCents: order.total_cents }];
  });

  return {
    kind: "cash" as const,
    range,
    ...summarizeOrders(orders),
    counterCents: valid.filter((order) => order.order_source === "counter").reduce((sum, order) => sum + order.total_cents, 0),
    onlineCents: valid.filter((order) => order.order_source === "online").reduce((sum, order) => sum + order.total_cents, 0),
    suppliesCents: movements.filter((movement) => movement.movement_type === "supply").reduce((sum, movement) => sum + movement.amount_cents, 0),
    withdrawalsCents: movements.filter((movement) => movement.movement_type === "withdrawal").reduce((sum, movement) => sum + movement.amount_cents, 0),
    sessionsOpen: sessions.filter((session) => session.status === "open").length,
    sessionsClosed: sessions.filter((session) => session.status === "closed").length,
    payments: summarizePayments(paymentEntries),
    orders: orders.slice(0, 100),
  };
}

async function deliveryReport(context: Context, access: Access, range: ReportRange) {
  const orders = await readAll<ReportOrder>(async (from, to) => {
    let query = context.supabase
      .from("orders")
      .select("id,order_number,customer_name,total_cents,delivery_fee_cents,status,order_source,fulfillment_type,payment_method,created_at")
      .eq("fulfillment_type", "delivery")
      .gte("created_at", range.start)
      .lt("created_at", range.end)
      .order("created_at", { ascending: false })
      .range(from, to);
    if (access.role === "entregador") query = query.eq("delivery_driver_id", context.userId);
    return query;
  }, "Não foi possível carregar o relatório de entregas.");

  return {
    kind: "delivery" as const,
    range,
    ...summarizeDeliveryOrders(orders),
    orders: orders.slice(0, 100),
  };
}

export const getOperationsReport = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input) => reportInput.parse(input))
  .handler(async ({ data, context }) => {
    const range = getReportRange(data.period, data.startDate, data.endDate);
    if (data.kind === "cash") {
      const access = await employeeAccess(context, "cash");
      return cashReport(context, access, range);
    }
    const access = await employeeAccess(context, "deliveries");
    return deliveryReport(context, access, range);
  });
