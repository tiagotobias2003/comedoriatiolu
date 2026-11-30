// O cliente não escolhe unidade: a mesa (QR Code) define a unidade e, sem mesa,
// o sistema usa a primeira unidade ativa. Mantém pedidos roteáveis para caixa/entrega.
export function resolveOrderUnit(tableUnitId: string | null, activeUnitIds: Array<string | null | undefined>): string | null {
  if (tableUnitId) return tableUnitId;
  return activeUnitIds.find((id): id is string => Boolean(id)) ?? null;
}
