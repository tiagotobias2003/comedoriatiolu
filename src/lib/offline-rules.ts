// Regras puras do modo offline (sem acesso a navegador), testadas em offline-rules.test.js.

/** Erro de rede (sem internet) deve ser tentado de novo; qualquer outro erro vai para revisão do operador. */
export function isNetworkFailure(error: unknown, online: boolean): boolean {
  if (!online) return true;
  const message = error instanceof Error ? error.message : String(error ?? "");
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed/i.test(message);
}

export function offlineLabel(sequence: number): string {
  return `OFF-${sequence}`;
}
