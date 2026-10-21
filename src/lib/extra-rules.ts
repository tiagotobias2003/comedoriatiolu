export const extraTargets = ["sanduiche", "bebida"] as const;
export type ExtraTarget = (typeof extraTargets)[number];

export const extraTargetLabels: Record<ExtraTarget, string> = {
  sanduiche: "Lanches",
  bebida: "Bebidas",
};

export function extraFitsCategory(appliesTo: string, category: string): boolean {
  return (extraTargets as readonly string[]).includes(appliesTo) && appliesTo === category;
}
