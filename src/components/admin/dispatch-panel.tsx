import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike } from "lucide-react";
import { Button } from "@/components/ui/button";
import { getKitchenOrders, updateKitchenOrderStatus } from "@/lib/pos.functions";

export function DispatchPanel(){
  const client=useQueryClient(),fetchOrders=useServerFn(getKitchenOrders),save=useServerFn(updateKitchenOrderStatus);
  const query=useQuery({queryKey:["kitchen-orders"],queryFn:()=>fetchOrders(),refetchInterval:10000});
  const mutation=useMutation({mutationFn:(id:string)=>save({data:{id,status:"out_for_delivery"}} as any),onSuccess:()=>{client.invalidateQueries({queryKey:["kitchen-orders"]});client.invalidateQueries({queryKey:["deliveries"]});}});
  const ready=(query.data?.orders??[]).filter((o:any)=>o.status==="ready"&&o.fulfillment_type==="delivery");
  if(!ready.length)return null;
  return <section className="mb-5 rounded-lg border-2 border-primary bg-card p-5">
    <h2 className="flex items-center gap-2 text-xl font-bold"><Bike/>Prontos para entrega ({ready.length})</h2>
    {mutation.error&&<p role="alert" className="mt-2 text-sm font-bold text-destructive">{mutation.error.message}</p>}
    <div className="mt-3 grid gap-3 md:grid-cols-2">{ready.map((o:any)=><article key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border p-3"><div><p className="font-bold">Pedido #{String(o.order_number).padStart(4,"0")}</p><p className="text-sm text-muted-foreground">{o.customer_name}</p></div><Button variant="pos" disabled={mutation.isPending} onClick={()=>mutation.mutate(o.id)}><Bike/>Saiu para entrega</Button></article>)}</div>
  </section>;
}
