export const CONVENIO_METHOD = 'convenio' as const;

/** Todo pagamento de convênio precisa de um colaborador; outros métodos não podem carregar essa associação. */
export function convenioAssignmentsValid(
  payments: Array<{ method: string; employeeId?: string | null | undefined }>,
) {
  return payments.every((payment) => payment.method === CONVENIO_METHOD
    ? Boolean(payment.employeeId)
    : !payment.employeeId);
}
