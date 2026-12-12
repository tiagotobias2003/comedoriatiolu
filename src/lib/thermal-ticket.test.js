import {expect,test} from "bun:test";
import {buildTicketLines,ticketChange,TICKET_COLUMNS} from "./thermal-ticket";

const order={order_number:7,created_at:"2026-10-22T10:00:00Z",customer_name:"Maria",customer_phone:"82999990000",fulfillment_type:"delivery",order_source:"online",payment_method:"cash",notes:"",address:"Rua das Flores",address_number:"10",address_complement:"",neighborhood:"Farol",subtotal_cents:3000,delivery_fee_cents:500,total_cents:3500,change_for_cents:5000,items:[{item_name:"Monte seu prato com cuscuz nordestino e charque acebolado",quantity:1,unit_price_cents:3000,notes:"sem cebola",selections:[{name:"Cuscuz",type:"choice"}]}],payments:[]};

test("nenhuma linha passa de 32 colunas (bobina 58 mm)",()=>{
  for(const line of buildTicketLines(order))expect(line.length).toBeLessThanOrEqual(TICKET_COLUMNS);
});
test("delivery imprime endereço e troco",()=>{
  const text=buildTicketLines(order).join("\n");
  expect(text).toContain("Rua das Flores, 10");
  expect(text).toContain("R$ 15,00");
});
test("troco só existe quando o valor para troco supera o total",()=>{
  expect(ticketChange({change_for_cents:5000,total_cents:3500})).toBe(1500);
  expect(ticketChange({change_for_cents:null,total_cents:3500})).toBe(0);
});

test("comprovante com desconto preserva valor líquido e troco", () => {
 const discounted={...order,discount_cents:1000,coupon_code:'TL-8K3P',promotion_name:'Desconto de Natal',total_cents:2500};
 const lines=buildTicketLines(discounted),text=lines.join('\n');
 expect(text).toContain('- R$ 10,00');
 expect(text).toContain('Cupom: TL-8K3P');
 expect(text).toContain('TOTAL                   R$ 25,00');
 expect(ticketChange(discounted)).toBe(2500);
 for(const line of lines) expect(line.length).toBeLessThanOrEqual(TICKET_COLUMNS);
});
