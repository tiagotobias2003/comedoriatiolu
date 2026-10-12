export function cashChange(totalCents:number,otherPaymentsCents:number,receivedCents:number){
  const dueCents=Math.max(0,totalCents-otherPaymentsCents);
  return {dueCents,changeCents:Math.max(0,receivedCents-dueCents),missingCents:Math.max(0,dueCents-receivedCents),canApply:dueCents>0&&otherPaymentsCents<=totalCents&&receivedCents>=dueCents};
}

export function settlePayments<T extends string>(totalCents:number,payments:Array<{method:T;amountCents:number}>){
  const receivedCents=payments.filter(p=>p.method==="cash").reduce((sum,p)=>sum+p.amountCents,0);
  const otherCents=payments.filter(p=>p.method!=="cash").reduce((sum,p)=>sum+p.amountCents,0);
  const change=cashChange(totalCents,otherCents,receivedCents);
  const hasCash=receivedCents>0;
  const valid=totalCents>0&&payments.every(p=>Number.isSafeInteger(p.amountCents)&&p.amountCents>=0)&&otherCents<=totalCents&&(hasCash?change.canApply:otherCents===totalCents);
  const netPayments=payments.filter(p=>p.method!=="cash"&&p.amountCents>0);
  const cash=payments.find(p=>p.method==="cash");
  if(cash&&change.dueCents>0)netPayments.push({method:cash.method,amountCents:change.dueCents});
  return {valid,receivedCents,changeCents:hasCash?change.changeCents:0,missingCents:Math.max(0,totalCents-otherCents-receivedCents),netPayments};
}