export const reportPeriods = ["daily", "weekly", "monthly", "custom"] as const;
export type ReportPeriod = (typeof reportPeriods)[number];

export type ReportOrder = {
  id: string;
  order_number: number;
  customer_name: string;
  total_cents: number;
  delivery_fee_cents: number;
  status: string;
  order_source: string;
  fulfillment_type: string;
  payment_method: string;
  created_at: string;
};

export type ReportRange = {
  start: string;
  end: string;
  startDate: string;
  endDate: string;
};

const LOCAL_OFFSET_MS = -3 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function addDays(value: string, days: number) {
  const date = new Date(`${value}T00:00:00.000Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function makeRange(startDate: string, endDate: string): ReportRange {
  return {
    start: new Date(`${startDate}T00:00:00-03:00`).toISOString(),
    end: new Date(`${addDays(endDate, 1)}T00:00:00-03:00`).toISOString(),
    startDate,
    endDate,
  };
}

/** Períodos seguem o calendário local de Maceió e o fim é inclusivo. */
export function getReportRange(
  period: ReportPeriod,
  customStart?: string,
  customEnd?: string,
  now = new Date(),
): ReportRange {
  if (period === "custom") {
    if (!customStart || !customEnd || !validDate(customStart) || !validDate(customEnd)) {
      throw new Error("Informe datas válidas de início e fim.");
    }
    if (customEnd < customStart) throw new Error("A data final deve ser igual ou posterior à inicial.");
    const days = (Date.parse(`${customEnd}T00:00:00Z`) - Date.parse(`${customStart}T00:00:00Z`)) / DAY_MS + 1;
    if (days > 366) throw new Error("O período personalizado pode ter no máximo 366 dias.");
    return makeRange(customStart, customEnd);
  }

  const localNow = new Date(now.getTime() + LOCAL_OFFSET_MS);
  const today = localNow.toISOString().slice(0, 10);
  if (period === "daily") return makeRange(today, today);

  if (period === "weekly") {
    const daysSinceMonday = (localNow.getUTCDay() + 6) % 7;
    const monday = addDays(today, -daysSinceMonday);
    return makeRange(monday, addDays(monday, 6));
  }

  const firstDay = `${today.slice(0, 8)}01`;
  const nextMonth = new Date(`${firstDay}T00:00:00.000Z`);
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1);
  return makeRange(firstDay, addDays(nextMonth.toISOString().slice(0, 10), -1));
}

export function summarizeOrders(orders: ReportOrder[]) {
  const valid = orders.filter((order) => order.status !== "cancelled");
  const totalCents = valid.reduce((sum, order) => sum + order.total_cents, 0);
  return {
    totalCents,
    orderCount: valid.length,
    averageCents: valid.length ? Math.round(totalCents / valid.length) : 0,
    cancelledCount: orders.length - valid.length,
  };
}

export function summarizePayments(entries: { method: string; amountCents: number }[]) {
  const totals = new Map<string, number>();
  for (const entry of entries) totals.set(entry.method, (totals.get(entry.method) ?? 0) + entry.amountCents);
  return [...totals].map(([method, totalCents]) => ({ method, totalCents })).sort((a, b) => b.totalCents - a.totalCents);
}

export function summarizeDeliveryOrders(orders: ReportOrder[]) {
  const deliveries = orders.filter((order) => order.fulfillment_type === "delivery");
  const valid = deliveries.filter((order) => order.status !== "cancelled");
  const statusCounts = {
    received: 0,
    confirmed: 0,
    preparing: 0,
    ready: 0,
    out_for_delivery: 0,
    completed: 0,
    cancelled: 0,
  };
  for (const order of deliveries) {
    if (order.status in statusCounts) statusCounts[order.status as keyof typeof statusCounts] += 1;
  }
  return {
    ...summarizeOrders(deliveries),
    deliveryFeesCents: valid.reduce((sum, order) => sum + order.delivery_fee_cents, 0),
    completedCount: statusCounts.completed,
    activeCount: statusCounts.received + statusCounts.confirmed + statusCounts.preparing + statusCounts.ready + statusCounts.out_for_delivery,
    statusCounts,
    payments: summarizePayments(valid.map((order) => ({ method: order.payment_method, amountCents: order.total_cents }))),
  };
}
