import { describe, expect, test } from "bun:test";
import { extraFitsCategory, extraTargets, extrasForCategory } from "./extra-rules";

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

describe("extrasForCategory", () => {
  const extras = [
    { id: "bacon", applies_to: "sanduiche" },
    { id: "limao", applies_to: "bebida" },
    { id: "seringa", applies_to: "outro" },
  ];

  test("lista dos lanches mantém somente extras de lanche", () => {
    expect(extrasForCategory(extras, "sanduiche").map((extra) => extra.id)).toEqual(["bacon"]);
  });

  test("lista das bebidas mantém somente extras de bebida", () => {
    expect(extrasForCategory(extras, "bebida").map((extra) => extra.id)).toEqual(["limao"]);
  });

  test("categoria sem extras fica vazia", () => {
    expect(extrasForCategory(extras, "prato")).toEqual([]);
  });
});
