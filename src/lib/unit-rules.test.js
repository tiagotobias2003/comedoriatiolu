import { describe, expect, test } from "bun:test";
import { resolveOrderUnit } from "./unit-rules";

describe("Unidade do pedido", () => {
  test("cliente não escolhe unidade: a mesa define a unidade do pedido", () => {
    expect(resolveOrderUnit("unit-mesa", ["unit-a", "unit-b"])).toBe("unit-mesa");
  });
  test("sem mesa, o sistema usa a unidade ativa", () => {
    expect(resolveOrderUnit(null, ["unit-a", "unit-b"])).toBe("unit-a");
  });
  test("sem unidade ativa, o pedido fica sem unidade", () => {
    expect(resolveOrderUnit(null, [])).toBeNull();
    expect(resolveOrderUnit(null, [null])).toBeNull();
  });
});
