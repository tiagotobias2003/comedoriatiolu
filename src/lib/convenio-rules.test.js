import { expect, test } from 'bun:test';
import { convenioAssignmentsValid } from './convenio-rules';

test('convênio exige colaborador e não aceita associação em outras formas', () => {
  expect(convenioAssignmentsValid([{ method: 'convenio', employeeId: 'employee-1' }])).toBe(true);
  expect(convenioAssignmentsValid([{ method: 'convenio', employeeId: '' }])).toBe(false);
  expect(convenioAssignmentsValid([{ method: 'convenio' }])).toBe(false);
  expect(convenioAssignmentsValid([{ method: 'pix', employeeId: null }])).toBe(true);
  expect(convenioAssignmentsValid([{ method: 'pix', employeeId: 'employee-1' }])).toBe(false);
});
