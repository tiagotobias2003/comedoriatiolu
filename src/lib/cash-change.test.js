import {expect,test} from "bun:test";
import {cashChange,settlePayments} from "./cash-change";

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
test("valores recebidos calculam troco automaticamente e enviam apenas valor líquido",()=>{
  expect(settlePayments(3500,[{method:"pix",amountCents:1500},{method:"cash",amountCents:5000}])).toEqual({valid:true,receivedCents:5000,changeCents:3000,missingCents:0,netPayments:[{method:"pix",amountCents:1500},{method:"cash",amountCents:2000}]});
});
test("não permite concluir com pagamento insuficiente",()=>{
  expect(settlePayments(3500,[{method:"cash",amountCents:2000}]).valid).toBe(false);
});
test("excedente de Pix não é troco",()=>{
  expect(settlePayments(3500,[{method:"pix",amountCents:4000}]).valid).toBe(false);
});
test("pagamento sem dinheiro permite concluir apenas no valor exato",()=>{
  expect(settlePayments(3500,[{method:"pix",amountCents:3500}]).valid).toBe(true);
  expect(settlePayments(3500,[{method:"pix",amountCents:3400}]).valid).toBe(false);
});
test("várias parcelas em dinheiro são somadas e consolidadas",()=>{
  const result=settlePayments(3500,[{method:"cash",amountCents:2000},{method:"cash",amountCents:3000}]);
  expect(result.changeCents).toBe(1500);
  expect(result.netPayments).toEqual([{method:"cash",amountCents:3500}]);
});
test("convênio mantém o colaborador no pagamento líquido",()=>{
  const result=settlePayments(3500,[{method:"convenio",amountCents:1500,employeeId:"employee-1"},{method:"cash",amountCents:5000,employeeId:null}]);
  expect(result.netPayments).toEqual([{method:"convenio",amountCents:1500,employeeId:"employee-1"},{method:"cash",amountCents:2000,employeeId:null}]);
});
