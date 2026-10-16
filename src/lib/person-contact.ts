import { z } from 'zod';

// Contact edits deliberately exclude role, approval, unit and login credentials.
export const personContactSchema = z.object({
  userId: z.string().uuid(),
  name: z.string().trim().min(2).max(100),
  phone: z.string().trim().max(24),
  address: z.string().trim().max(240),
}).strict();