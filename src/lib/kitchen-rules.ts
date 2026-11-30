export const activeKitchenStatuses=["received","confirmed","preparing","ready","out_for_delivery"] as const;
export type KitchenStatus=typeof activeKitchenStatuses[number]|"completed"|"cancelled";
export function nextKitchenStatus(status:string,fulfillmentType:string):KitchenStatus|undefined {
  const flow:KitchenStatus[]=["received","confirmed","preparing","ready",...(fulfillmentType==="delivery"?["out_for_delivery" as const]:[]),"completed"];
  const index=flow.indexOf(status as KitchenStatus);
  return index<0?undefined:flow[index+1];
}
export function canAdvanceKitchenOrder(current:string,next:KitchenStatus,fulfillmentType:string){
  return activeKitchenStatuses.some((status)=>status===current)&&(next==="cancelled"||nextKitchenStatus(current,fulfillmentType)===next);
}
export function nextPreparationStatus(status:string,fulfillmentType:string){
  const next=nextKitchenStatus(status,fulfillmentType);
  return next==="confirmed"||next==="preparing"||next==="ready"?next:undefined;
}
export function nextCounterStatus(status:string,fulfillmentType:string){
  const next=nextKitchenStatus(status,fulfillmentType);
  return next==="out_for_delivery"||next==="completed"?next:undefined;
}
export function sortKitchenOrders<T extends {created_at:string;order_number:number}>(orders:T[]):T[]{
  return [...orders].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.order_number-b.order_number);
}

export const kitchenDeadlineMs=15*60*1000;
export function kitchenWaitMs(order:{created_at:string;status:string},now:number):number|null {
  if(!["received","confirmed","preparing"].includes(order.status))return null;
  const created=Date.parse(order.created_at);
  return Number.isFinite(created)?Math.max(0,now-created):null;
}
export function kitchenMetrics(orders:{created_at:string;status:string}[],prepared:{created_at:string;ready_at:string|null}[],now:number){
  const waits=orders.map((order)=>kitchenWaitMs(order,now)).filter((wait):wait is number=>wait!==null);
  const onTime=waits.filter((wait)=>wait<=kitchenDeadlineMs);
  const durations=prepared.flatMap((order)=>{
    if(!order.ready_at)return [];
    const duration=Date.parse(order.ready_at)-Date.parse(order.created_at);
    return Number.isFinite(duration)&&duration>=0?[duration]:[];
  });
  return {
    averageMs:durations.length?durations.reduce((sum,duration)=>sum+duration,0)/durations.length:null,
    minimumMs:onTime.length?Math.min(...onTime):null,
    maximumMs:waits.length?Math.max(...waits):null,
    overdueCount:waits.filter((wait)=>wait>kitchenDeadlineMs).length,
  };
}