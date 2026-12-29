import { z } from 'zod';

export const employeeJobTitleValues = ['cozinheira', 'servicos_gerais', 'auxiliar_cozinha', 'assistente_escritorio', 'parceiros'] as const;
export type EmployeeJobTitle = typeof employeeJobTitleValues[number];

export const employeeJobTitles: Array<{ value: EmployeeJobTitle; label: string }> = [
  { value: 'cozinheira', label: 'Cozinheira' },
  { value: 'servicos_gerais', label: 'Serviços gerais' },
  { value: 'auxiliar_cozinha', label: 'Auxiliar de cozinha' },
  { value: 'assistente_escritorio', label: 'Assistente de Escritório' },
  { value: 'parceiros', label: 'Parceiros' },
];

export const employeeJobTitleSchema = z.enum(employeeJobTitleValues).nullable();

export function employeeJobTitleLabel(value: string | null | undefined) {
  return employeeJobTitles.find((item) => item.value === value)?.label ?? 'Categoria não informada';
}
