import { z } from 'zod';

// Contact edits deliberately exclude role, approval, unit and login credentials.
export const personContactSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(24),
  address: z.string().trim().max(240),
}).strict();
// New employee accounts are created by the administrator with a temporary password.
export const newEmployeeSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().toLowerCase().email().max(255),
  password: z.string().min(8).max(72),
  phone: z.string().trim().max(24),
  role: z.enum(['admin', 'gerente', 'caixa', 'entregador']),
  unitId: z.string().uuid().nullable(),
}).strict();
