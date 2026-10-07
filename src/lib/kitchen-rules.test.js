import { describe, expect, test } from "bun:test";
import { activeKitchenStatuses, canAdvanceKitchenOrder, nextKitchenStatus, sortKitchenOrders } from "./kitchen-rules";

describe("Fila de atendimento da cozinha",()=>{
  test("mostra o pedido mais antigo primeiro, independente do canal",()=>{
    const orders=[{order_number:3,created_at:"2026-10-07T12:03:00Z",order_source:"counter"},{order_number:2,created_at:"2026-10-07T12:02:00Z",order_source:"online"},{order_number:1,created_at:"2026-10-07T12:01:00Z",order_source:"counter"}];
    expect(sortKitchenOrders(orders).map((order)=>order.order_number)).toEqual([1,2,3]);
  });
  test("não inclui pedidos concluídos ou cancelados na fila ativa",()=>{
    expect([...activeKitchenStatuses]).toEqual(["received","confirmed","preparing","ready","out_for_delivery"]);
  });
  test("retirada vai de pronto para concluído sem entrega",()=>expect(nextKitchenStatus("ready","pickup")).toBe("completed"));
  test("delivery passa por saiu para entrega antes de concluir",()=>{
    expect(nextKitchenStatus("ready","delivery")).toBe("out_for_delivery");
    expect(nextKitchenStatus("out_for_delivery","delivery")).toBe("completed");
  });
  test("não permite pular preparo nem reabrir pedidos encerrados",()=>{
    expect(canAdvanceKitchenOrder("received","ready","pickup")).toBe(false);
    expect(canAdvanceKitchenOrder("completed","cancelled","pickup")).toBe(false);
    expect(canAdvanceKitchenOrder("cancelled","confirmed","pickup")).toBe(false);
  });
});