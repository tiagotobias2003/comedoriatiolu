import { describe, expect, test } from "bun:test";
import { activeKitchenStatuses, canAdvanceKitchenOrder, nextKitchenStatus, nextPreparationStatus, nextCounterStatus, sortKitchenOrders, kitchenMetrics } from "./kitchen-rules";

describe("Fila de atendimento da cozinha",()=>{
  test("cozinha termina em pronto sem concluir retirada ou delivery",()=>{
    for(const type of ["pickup","delivery"]){
      expect(nextPreparationStatus("preparing",type)).toBe("ready");
      expect(nextPreparationStatus("ready",type)).toBeUndefined();
      expect(nextPreparationStatus("out_for_delivery",type)).toBeUndefined();
    }
  });
  test("balcão conclui retirada pronta e delivery após saída",()=>{
    expect(nextCounterStatus("ready","pickup")).toBe("completed");
    expect(nextCounterStatus("ready","delivery")).toBe("out_for_delivery");
    expect(nextCounterStatus("out_for_delivery","delivery")).toBe("completed");
    expect(nextCounterStatus("preparing","pickup")).toBeUndefined();
    expect(nextCounterStatus("completed","delivery")).toBeUndefined();
  });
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

describe("Indicadores da cozinha",()=>{
  const now=Date.parse("2026-10-09T19:00:00Z");
  test("considera atraso somente após 15 minutos",()=>{
    const result=kitchenMetrics([{created_at:"2026-10-09T18:45:00Z",status:"preparing"},{created_at:"2026-10-09T18:44:59Z",status:"received"}],[],now);
    expect(result.overdueCount).toBe(1);
  });
  test("mede a média da chegada até Pronto e ignora histórico sem horário",()=>{
    const result=kitchenMetrics([], [{created_at:"2026-10-09T18:00:00Z",ready_at:"2026-10-09T18:10:00Z"},{created_at:"2026-10-09T18:20:00Z",ready_at:"2026-10-09T18:40:00Z"},{created_at:"2026-10-09T18:00:00Z",ready_at:null}],now);
    expect(result.averageMs).toBe(15*60000);
  });
  test("menor espera inclui somente pedidos dentro do prazo",()=>{
    expect(kitchenMetrics([{created_at:"2026-10-09T18:55:00Z",status:"received"},{created_at:"2026-10-09T18:50:00Z",status:"confirmed"},{created_at:"2026-10-09T18:40:00Z",status:"preparing"}],[],now).minimumMs).toBe(5*60000);
    expect(kitchenMetrics([{created_at:"2026-10-09T18:40:00Z",status:"preparing"}],[],now).minimumMs).toBeNull();
  });
  test("maior espera e atraso excluem pedidos já prontos ou encerrados",()=>{
    const result=kitchenMetrics([{created_at:"2026-10-09T18:40:00Z",status:"preparing"},...['ready','out_for_delivery','completed','cancelled'].map((status)=>({created_at:"2026-10-09T18:00:00Z",status}))],[],now);
    expect(result.maximumMs).toBe(20*60000);
    expect(result.overdueCount).toBe(1);
  });
  test("fila vazia não inventa tempos",()=>expect(kitchenMetrics([],[],now)).toEqual({averageMs:null,minimumMs:null,maximumMs:null,overdueCount:0}));
});