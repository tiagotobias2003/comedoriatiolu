import { describe, expect, test } from "bun:test";
import { getReportRange, summarizeDeliveryOrders, summarizeOrders } from "./report-rules";

const order = (overrides = {}) => ({
  id: crypto.randomUUID(),
  order_number: 1,
  customer_name: "Cliente",
  total_cents: 5000,
  delivery_fee_cents: 500,
  status: "completed",
  order_source: "online",
  fulfillment_type: "delivery",
  payment_method: "pix",
  created_at: "2026-11-26T15:00:00Z",
  ...overrides,
});

describe("Períodos dos relatórios", () => {
  test("Diário usa o dia inteiro no horário de Maceió", () => {
    const range = getReportRange("daily", undefined, undefined, new Date("2026-11-27T02:00:00Z"));
    expect(range.startDate).toBe("2026-11-26");
    expect(range.endDate).toBe("2026-11-26");
    expect(range.start).toBe("2026-11-26T03:00:00.000Z");
    expect(range.end).toBe("2026-11-27T03:00:00.000Z");
  });

  test("Semanal começa na segunda e termina no domingo", () => {
    const range = getReportRange("weekly", undefined, undefined, new Date("2026-11-25T15:00:00Z"));
    expect([range.startDate, range.endDate]).toEqual(["2026-11-23", "2026-11-29"]);
  });

  test("Mensal cobre todo o mês", () => {
    const range = getReportRange("monthly", undefined, undefined, new Date("2026-11-26T15:00:00Z"));
    expect([range.startDate, range.endDate]).toEqual(["2026-11-01", "2026-11-30"]);
  });

  test("Personalizado inclui as datas inicial e final", () => {
    const range = getReportRange("custom", "2026-11-10", "2026-11-12");
    expect(range.start).toBe("2026-11-10T03:00:00.000Z");
    expect(range.end).toBe("2026-11-13T03:00:00.000Z");
    expect(() => getReportRange("custom", "2026-11-12", "2026-11-10")).toThrow("A data final");
  });
});

describe("Resumos dos relatórios", () => {
  test("Entregas excluem retiradas e vendas de balcão sem delivery", () => {
    const report = summarizeDeliveryOrders([
      order({ total_cents: 5000, delivery_fee_cents: 500 }),
      order({ fulfillment_type: "pickup", order_source: "counter", total_cents: 9000, delivery_fee_cents: 0 }),
      order({ fulfillment_type: "pickup", total_cents: 7000, delivery_fee_cents: 0 }),
    ]);
    expect(report.orderCount).toBe(1);
    expect(report.totalCents).toBe(5000);
    expect(report.deliveryFeesCents).toBe(500);
  });

  test("Cancelados não entram no faturamento nem no ticket médio", () => {
    const report = summarizeOrders([order({ total_cents: 5000 }), order({ status: "cancelled", total_cents: 9000 })]);
    expect(report.totalCents).toBe(5000);
    expect(report.orderCount).toBe(1);
    expect(report.averageCents).toBe(5000);
    expect(report.cancelledCount).toBe(1);
  });
});

 test("O relatório reúne todos os estados, mantendo cancelados fora dos valores", () => {
  const orders = ["received","confirmed","preparing","ready","out_for_delivery","completed","cancelled"].map(status=>order({status,total_cents:1000}));
  const summary = summarizeOrders(orders);
  expect(summary.orderCount+summary.cancelledCount).toBe(7);
  expect(summary.cancelledCount).toBe(1);
  expect(summary.totalCents).toBe(6000);
  expect(summary.averageCents).toBe(1000);
 });
