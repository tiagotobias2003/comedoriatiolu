import { describe, expect, test } from "bun:test";
import { extraFitsCategory, extraTargets } from "./extra-rules";

describe("extraFitsCategory", () => {
  test("extra de bebida é aceito em bebidas", () => {
    expect(extraFitsCategory("bebida", "bebida")).toBe(true);
  });

  test("extra de bebida é recusado em lanches", () => {
    expect(extraFitsCategory("bebida", "sanduiche")).toBe(false);
  });

  test("extra de lanche é aceito em lanches e recusado em bebidas", () => {
    expect(extraFitsCategory("sanduiche", "sanduiche")).toBe(true);
    expect(extraFitsCategory("sanduiche", "bebida")).toBe(false);
  });

  test("extras nunca são aceitos em pratos, salgados ou sobremesas", () => {
    for (const target of extraTargets) {
      expect(extraFitsCategory(target, "prato")).toBe(false);
      expect(extraFitsCategory(target, "salgado")).toBe(false);
      expect(extraFitsCategory(target, "sobremesa")).toBe(false);
      expect(extraFitsCategory(target, "combo")).toBe(false);
    }
  });

  test("destino desconhecido é recusado", () => {
    expect(extraFitsCategory("outro", "bebida")).toBe(false);
  });
});
