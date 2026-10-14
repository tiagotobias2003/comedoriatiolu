export type EmployeeRole = 'admin' | 'gerente' | 'caixa' | 'entregador';
export function accessTabs(role: string | null, status: string | null): string[] {
  if (status !== 'approved') return [];
  if (role === 'admin') return ['counter','orders','kitchen','cash','inventory','menu','deliveries','administration'];
  if (role === 'gerente') return ['counter','orders','kitchen','cash','inventory','menu','deliveries'];
  if (role === 'caixa') return ['counter','orders','cash','menu'];
  if (role === 'entregador') return ['deliveries'];
  return [];
}
