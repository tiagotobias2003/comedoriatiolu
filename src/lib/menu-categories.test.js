import { describe, expect, test } from "bun:test";
import { plateCartSelection, productCategorySchema } from "./menu-categories.ts";

describe("novas categorias", () => {
  test.each(["salgado", "bebida", "sobremesa"])("aceita %s para cadastro", (category) => {
    expect(productCategorySchema.parse(category)).toBe(category);
  });
  test("rejeita categoria desconhecida", () => {
    expect(productCategorySchema.safeParse("outra").success).toBe(false);
  });
});
test("seleção do prato entra no carrinho com porções repetidas e total", () => {
  const result = plateCartSelection([{ id: "cuscuz", name: "Cuscuz", price_cents: 500 }, { id: "carne", name: "Carne", price_cents: 1800 }], { cuscuz: 2, carne: 1 });
  expect(result.selectionIds).toEqual(["cuscuz", "cuscuz", "carne"]);
  expect(result.totalCents).toBe(2800);
  expect(result.count).toBe(3);
});
test("retirar todas as porções limpa a seleção do carrinho", () => {
  expect(plateCartSelection([{ id: "cuscuz", name: "Cuscuz", price_cents: 500 }], { cuscuz: 0 })).toEqual({ selectionIds: [], selectionNames: [], count: 0, totalCents: 0 });
});