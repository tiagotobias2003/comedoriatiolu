import { z } from "zod";

export const productCategorySchema = z.enum(["sanduiche", "salgado", "bebida", "sobremesa", "combo"]);
export const additionalMenuCategories = [
  { value: "salgado", label: "Salgados" },
  { value: "bebida", label: "Bebidas" },
  { value: "sobremesa", label: "Sobremesas" },
] as const;
export const productCategories = [{ value: "combo", label: "Combos" }, { value: "sanduiche", label: "Lanches" }, ...additionalMenuCategories] as const;
export const menuCategoryLabels: Record<string, string> = {
  prato: "Café Regional",
  sanduiche: "Lanches",
  salgado: "Salgados",
  bebida: "Bebidas",
  sobremesa: "Sobremesas",
  combo: "Combos",
};
export const menuCategoryOrder = ["prato", "sanduiche", "salgado", "bebida", "sobremesa", "combo"] as const;

export function plateCartSelection(options: Array<{ id: string; name: string; price_cents: number }>, quantities: Record<string, number>) {
  const selected = options.filter((option) => (quantities[option.id] ?? 0) > 0);
  return {
    selectionIds: selected.flatMap((option) => Array.from({ length: quantities[option.id] ?? 0 }, () => option.id)),
    selectionNames: selected.map((option) => `${quantities[option.id]}× ${option.name}`),
    count: selected.reduce((sum, option) => sum + (quantities[option.id] ?? 0), 0),
    totalCents: selected.reduce((sum, option) => sum + option.price_cents * (quantities[option.id] ?? 0), 0),
  };
}
