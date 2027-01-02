import { expect, test } from 'bun:test';
import { buildConvenioSummary, convenioAssignmentsValid } from './convenio-rules';

test('convênio exige colaborador e não aceita associação em outras formas', () => {
  expect(convenioAssignmentsValid([{ method: 'convenio', employeeId: 'employee-1' }])).toBe(true);
  expect(convenioAssignmentsValid([{ method: 'convenio', employeeId: '' }])).toBe(false);
  expect(convenioAssignmentsValid([{ method: 'convenio' }])).toBe(false);
  expect(convenioAssignmentsValid([{ method: 'pix', employeeId: null }])).toBe(true);
  expect(convenioAssignmentsValid([{ method: 'pix', employeeId: 'employee-1' }])).toBe(false);
});


test('colaborador sem acesso continua no painel enquanto tiver Convênio pendente', () => {
  const rows = buildConvenioSummary(
    [{ user_id: 'current', role: 'caixa', status: 'approved' }],
    [{ id: 'current', display_name: 'Caixa atual' }, { id: 'former', display_name: 'Ex-colaborador' }],
    [
      { convenio_employee_id: 'current', amount_cents: 1000, created_at: '2027-01-01T12:00:00Z', orders: { status: 'completed' } },
      { convenio_employee_id: 'former', amount_cents: 2500, created_at: '2027-01-02T12:00:00Z', orders: { status: 'completed' } },
      { convenio_employee_id: 'former', amount_cents: 1500, created_at: '2027-01-03T12:00:00Z', orders: { status: 'ready' } },
      { convenio_employee_id: 'former', amount_cents: 9000, created_at: '2027-01-04T12:00:00Z', orders: { status: 'cancelled' } },
    ],
  );
  expect(rows).toHaveLength(2);
  expect(rows[1]).toEqual({ id: 'former', name: 'Ex-colaborador', role: null, status: 'removed', pendingCents: 4000, lastConsumptionAt: '2027-01-03T12:00:00Z' });
});
