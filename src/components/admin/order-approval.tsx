import {useMutation,useQuery,useQueryClient} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {Check,Printer} from "lucide-react";
import {Button} from "@/components/ui/button";
import {approveOrder,getOrdersForApproval} from "@/lib/pos.functions";
import {cachedFetch} from "@/lib/offline-store";
import {openRawbt,ticketChange,type TicketOrder} from "@/lib/thermal-ticket";

const money=(c:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(c/100);
const print=(order:TicketOrder)=>{openRawbt(order);};

export function OrderApproval(){
  const client=useQueryClient(),fetchOrders=useServerFn(getOrdersForApproval),approve=useServerFn(approveOrder);
  const query=useQuery({queryKey:["approval-orders"],queryFn:()=>cachedFetch("approval-orders",()=>fetchOrders()),refetchInterval:15000});
  const mutation=useMutation({mutationFn:async(order:TicketOrder&{id:string})=>{await approve({data:{id:order.id}});},onSuccess:()=>{client.invalidateQueries({queryKey:["approval-orders"]});client.invalidateQueries({queryKey:["kitchen-orders"]});client.invalidateQueries({queryKey:["pos"]});client.invalidateQueries({queryKey:["orders-report"]});}});
  const orders=query.data??[];
  return <section className="mt-4 rounded-lg border bg-card p-4">
    <div className="flex flex-wrap items-center justify-between gap-2"><h2 className="text-lg font-bold">Pedidos aguardando aprovação</h2><span className="rounded-full bg-secondary px-3 py-1 text-sm font-bold">{orders.length}</span></div>
    <p className="text-xs text-muted-foreground">Ao aprovar, a comanda (bobina 58 mm) é enviada para a impressora pelo app RawBT.</p>
    {mutation.error&&<p className="mt-2 text-sm font-bold text-destructive">{mutation.error.message}</p>}
    {query.isLoading?<p className="py-4 text-sm">Carregando...</p>:!orders.length?<p className="py-4 text-sm text-muted-foreground">Nenhum pedido aguardando.</p>:
    <div className="mt-3 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">{orders.map((order:any)=>{const change=ticketChange(order);return <article key={order.id} className="rounded-lg border p-3">
      <div className="flex justify-between gap-2"><strong>#{String(order.order_number).padStart(4,"0")} · {order.customer_name}</strong><span className="text-xs font-bold text-primary">{order.fulfillment_type==="delivery"?"Delivery":"Balcão"}</span></div>
      <ul className="mt-2 text-sm">{order.items.map((item:any,i:number)=><li key={i}>{item.quantity}× {item.item_name}</li>)}</ul>
      {order.fulfillment_type==="delivery"&&<p className="mt-1 text-xs text-muted-foreground">{[order.address,order.address_number,order.neighborhood].filter(Boolean).join(", ")}</p>}
      <div className="mt-2 flex justify-between text-sm"><span>Total</span><strong>{money(order.total_cents)}</strong></div>
      {order.coupon_code && <p className="mt-2 text-sm font-bold text-primary">Cupom {order.coupon_code} · Desconto {money(order.discount_cents ?? 0)}</p>}
      {change>0&&<div className="flex justify-between text-sm"><span>Troco</span><strong className="text-accent">{money(change)}</strong></div>}
      <div className="mt-3 flex gap-2"><Button variant="pos" className="flex-1" disabled={mutation.isPending} onClick={()=>{print(order);mutation.mutate(order);}}><Check/>Aprovar e imprimir</Button><Button variant="outline" size="icon" aria-label="Reimprimir comanda" onClick={()=>print(order)}><Printer/></Button></div>
    </article>})}</div>}
  </section>;
}
