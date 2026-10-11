import {expect,test} from "bun:test";
import {cashChange} from "./cash-change";

test("troco desconta o total da venda do dinheiro recebido",()=>{
  expect(cashChange(3500,0,5000)).toEqual({dueCents:3500,changeCents:1500,missingCents:0,canApply:true});
});
test("pagamento dividido registra somente o dinheiro líquido da venda",()=>{
  expect(cashChange(3500,1500,5000)).toEqual({dueCents:2000,changeCents:3000,missingCents:0,canApply:true});
});
test("dinheiro insuficiente impede aplicar o pagamento",()=>{
  expect(cashChange(3500,0,2000)).toEqual({dueCents:3500,changeCents:0,missingCents:1500,canApply:false});
});
test("outros pagamentos acima do total não podem gerar troco",()=>{
  expect(cashChange(3500,4000,5000).canApply).toBe(false);
});
test("alteração do total recalcula o troco",()=>{
  expect(cashChange(4500,1500,5000).changeCents).toBe(2000);
});