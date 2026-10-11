export function cashChange(totalCents:number,otherPaymentsCents:number,receivedCents:number){
  const dueCents=Math.max(0,totalCents-otherPaymentsCents);
  return {dueCents,changeCents:Math.max(0,receivedCents-dueCents),missingCents:Math.max(0,dueCents-receivedCents),canApply:dueCents>0&&otherPaymentsCents<=totalCents&&receivedCents>=dueCents};
}