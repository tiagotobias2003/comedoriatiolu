export const extraTargets = ["sanduiche", "bebida"] as const;
export type ExtraTarget = (typeof extraTargets)[number];

export const extraTargetLabels: Record<ExtraTarget, string> = {
  sanduiche: "Lanches",
  bebida: "Bebidas",
};

export function extraFitsCategory(appliesTo: string, category: string): boolean {
  return (extraTargets as readonly string[]).includes(appliesTo) && appliesTo === category;
}

export function extrasForCategory<T extends { applies_to: string }>(extras: T[], category: string): T[] {
  return extras.filter((extra) => extraFitsCategory(extra.applies_to, category));
}
