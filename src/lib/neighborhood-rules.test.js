import { describe, expect, test } from "bun:test";
import { neighborhoodSchema, parseNeighborhoodFee } from "./neighborhood-rules";

describe("Cadastro e edição de bairros", () => {
  test("aceita taxa em reais com vírgula ou ponto", () => {
    expect(parseNeighborhoodFee("12,50")).toBe(1250);
    expect(parseNeighborhoodFee("12.50")).toBe(1250);
    expect(parseNeighborhoodFee("1.234,56")).toBe(123456);
  });

  test("recusa taxa vazia, negativa ou inválida", () => {
    expect(parseNeighborhoodFee("")).toBeNull();
    expect(parseNeighborhoodFee("-5,00")).toBeNull();
    expect(parseNeighborhoodFee("abc")).toBeNull();
  });

  test("organiza o nome e permite entrega grátis", () => {
    const result = neighborhoodSchema.parse({ name: "  Farol  ", feeCents: 0, available: true, displayOrder: 10 });
    expect(result.name).toBe("Farol");
    expect(result.feeCents).toBe(0);
  });

  test("recusa nome curto, taxa negativa e ordem fora do limite", () => {
    expect(neighborhoodSchema.safeParse({ name: "A", feeCents: 500, available: true, displayOrder: 0 }).success).toBe(false);
    expect(neighborhoodSchema.safeParse({ name: "Farol", feeCents: -1, available: true, displayOrder: 0 }).success).toBe(false);
    expect(neighborhoodSchema.safeParse({ name: "Farol", feeCents: 500, available: true, displayOrder: 1000 }).success).toBe(false);
  });
});
