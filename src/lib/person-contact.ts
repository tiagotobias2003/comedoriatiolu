import { z } from 'zod';
import { employeeJobTitleSchema } from './employee-job-titles';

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
  password: z.string().min(8, 'A senha deve ter ao menos 8 caracteres.').max(72).regex(/[A-Za-z]/, 'Inclua ao menos uma letra na senha.').regex(/\d/, 'Inclua ao menos um número na senha.'),
  phone: z.string().trim().max(24),
  role: z.enum(['admin', 'gerente', 'caixa', 'entregador']),
  jobTitle: employeeJobTitleSchema.default(null),
  unitId: z.string().uuid().nullable(),
}).strict();


/** Mensagens de criação sem expor detalhes internos do serviço de autenticação. */
export function employeeCreationMessage(message: string) {
  if (/already|registered|duplicate|email_exists/i.test(message)) return 'Já existe uma conta com este e-mail. Use "Liberar colaborador" na lista.';
  if (/password|senha|weak/i.test(message)) return 'A senha provisória foi recusada. Use ao menos 8 caracteres, com letras e números, evitando senhas comuns.';
  if (/rate|too many|limit/i.test(message)) return 'O serviço de acesso está temporariamente ocupado. Aguarde alguns minutos e tente novamente.';
  if (/email|e-mail/i.test(message)) return 'Confira o e-mail informado e tente novamente.';
  return 'Não foi possível criar a conta do colaborador. Confira os dados e tente novamente.';
}
