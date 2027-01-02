export const CONVENIO_METHOD = 'convenio' as const;

/** Todo pagamento de convênio precisa de um colaborador; outros métodos não podem carregar essa associação. */
export function convenioAssignmentsValid(
  payments: Array<{ method: string; employeeId?: string | null | undefined }>,
) {
  return payments.every((payment) => payment.method === CONVENIO_METHOD
    ? Boolean(payment.employeeId)
    : !payment.employeeId);
}


export type ConvenioSummaryAccess = { user_id: string; role: string; status: string };
export type ConvenioSummaryPerson = { id: string; display_name: string };
export type ConvenioSummaryPayment = {
  convenio_employee_id: string | null;
  amount_cents: number;
  created_at: string;
  orders: { status: string };
};

/** Mantém no painel quem perdeu o acesso, mas ainda tem consumo pendente. */
export function buildConvenioSummary(
  access: ConvenioSummaryAccess[],
  people: ConvenioSummaryPerson[],
  payments: ConvenioSummaryPayment[],
) {
  const pending = new Map<string, { totalCents: number; lastConsumptionAt: string | null }>();
  for (const payment of payments) {
    if (!payment.convenio_employee_id || payment.orders.status === 'cancelled') continue;
    const current = pending.get(payment.convenio_employee_id) ?? { totalCents: 0, lastConsumptionAt: null };
    current.totalCents += payment.amount_cents;
    if (!current.lastConsumptionAt || payment.created_at > current.lastConsumptionAt) current.lastConsumptionAt = payment.created_at;
    pending.set(payment.convenio_employee_id, current);
  }
  const names = new Map(people.map((person) => [person.id, person.display_name]));
  const accessIds = new Set(access.map((row) => row.user_id));
  const rows = access.map((row) => ({
    id: row.user_id,
    name: names.get(row.user_id) ?? 'Colaborador',
    role: row.role as string | null,
    status: row.status,
    pendingCents: pending.get(row.user_id)?.totalCents ?? 0,
    lastConsumptionAt: pending.get(row.user_id)?.lastConsumptionAt ?? null,
  }));
  for (const [employeeId, totals] of pending) {
    if (accessIds.has(employeeId)) continue;
    rows.push({
      id: employeeId,
      name: names.get(employeeId) ?? 'Colaborador',
      role: null,
      status: 'removed',
      pendingCents: totals.totalCents,
      lastConsumptionAt: totals.lastConsumptionAt,
    });
  }
  return rows;
}
