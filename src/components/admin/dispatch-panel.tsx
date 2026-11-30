import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { getKitchenOrders, updateKitchenOrderStatus } from "@/lib/pos.functions";
import { nextCounterStatus } from "@/lib/kitchen-rules";

export function DispatchPanel(){
  const client=useQueryClient(),fetchOrders=useServerFn(getKitchenOrders),save=useServerFn(updateKitchenOrderStatus);
  const query=useQuery({queryKey:["kitchen-orders"],queryFn:()=>fetchOrders(),refetchInterval:10000});
  const mutation=useMutation({mutationFn:(data:{id:string;status:"out_for_delivery"|"completed"})=>save({data}),onSuccess:async()=>{await Promise.all(["kitchen-orders","deliveries","pos","ordering-admin","operations-report"].map(key=>client.invalidateQueries({queryKey:[key]})));}});
  const pending=(query.data?.orders??[]).filter(o=>nextCounterStatus(o.status,o.fulfillment_type));
  if(query.error)return <p role="alert" className="mb-5 text-destructive">{query.error.message}</p>;
  if(!pending.length)return null;
  return <section className="mb-5 border-b border-primary pb-5">
    <h2 className="flex items-center gap-2 text-xl font-bold"><Bike/>Expedição e conclusão ({pending.length})</h2>
    {mutation.error&&<p role="alert" className="mt-2 text-sm font-bold text-destructive">{mutation.error.message}</p>}
    <div className="mt-3 grid gap-3 md:grid-cols-2">{pending.map(o=>{
      const next=nextCounterStatus(o.status,o.fulfillment_type);
      if(!next)return null;
      return <article key={o.id} className="flex flex-wrap items-center justify-between gap-3 rounded-md border bg-card p-3"><div><p className="font-bold">Pedido #{String(o.order_number).padStart(4,"0")}</p><p className="text-sm text-muted-foreground">{o.customer_name}</p><p className="text-sm font-semibold">{o.fulfillment_type==="delivery"?o.status==="ready"?"Delivery · Pronto para entrega":"Delivery · Saiu para entrega":"Balcão / Retirada · Pronto"}</p></div>{next==="out_for_delivery"?<Button variant="pos" disabled={mutation.isPending} onClick={()=>mutation.mutate({id:o.id,status:next})}><Bike/>Saiu para entrega</Button>:<AlertDialog><AlertDialogTrigger asChild><Button variant="pos" disabled={mutation.isPending}><CheckCircle2/>Concluir pedido</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Concluir pedido #{String(o.order_number).padStart(4,"0")}?</AlertDialogTitle><AlertDialogDescription>Confirme que o cliente recebeu o pedido. Ele será marcado como concluído e sairá da fila.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Voltar</AlertDialogCancel><AlertDialogAction onClick={()=>mutation.mutate({id:o.id,status:"completed"})}>Confirmar conclusão</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>}</article>;
    })}</div>
  </section>;
}
