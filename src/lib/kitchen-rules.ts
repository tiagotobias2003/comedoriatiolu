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
export function sortKitchenOrders<T extends {created_at:string;order_number:number}>(orders:T[]):T[]{
  return [...orders].sort((a,b)=>Date.parse(a.created_at)-Date.parse(b.created_at)||a.order_number-b.order_number);
}