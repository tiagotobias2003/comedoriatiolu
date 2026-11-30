import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ChefHat, CheckCircle2, Clock3, RefreshCw, Store, Truck } from "lucide-react";

import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle, AlertDialogTrigger } from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { getKitchenOrders, updateKitchenOrderStatus } from "@/lib/pos.functions";
import { nextPreparationStatus, kitchenWaitMs, kitchenDeadlineMs } from "@/lib/kitchen-rules";
import { cachedFetch, isOnline, queueStatusUpdate } from "@/lib/offline-store";
import { isNetworkFailure } from "@/lib/offline-rules";
import { useOnline } from "@/components/admin/offline-bar";
import { KitchenIndicators } from "@/components/admin/kitchen-indicators";

const statusLabels:Record<string,string>={received:"Recebido",confirmed:"Confirmado",preparing:"Em preparo",ready:"Pronto",out_for_delivery:"Saiu para entrega"};
const nextLabels:Record<string,string>={confirmed:"Confirmar pedido",preparing:"Iniciar preparo",ready:"Marcar como pronto",out_for_delivery:"Saiu para entrega",completed:"Concluir pedido"};

function selectionNames(value:unknown){
  if(!Array.isArray(value))return [];
  return value.flatMap((entry)=>{
    if(!entry||typeof entry!=="object"||Array.isArray(entry))return [];
    const item=entry as Record<string,unknown>;
    const name=typeof item["name"]==="string"?item["name"]:"";
    const quantity=typeof item["quantity"]==="number"?item["quantity"]:1;
    return name?[`${quantity>1?`${quantity}× `:""}${name}`]:[];
  });
}

function waitLabel(createdAt:string,now:number){
  const minutes=Math.max(0,Math.floor((now-new Date(createdAt).getTime())/60000));
  if(minutes<1)return "Agora";
  if(minutes<60)return `${minutes} min`;
  const hours=Math.floor(minutes/60),rest=minutes%60;
  return `${hours}h${rest?` ${rest}min`:""}`;
}

export function KitchenPanel(){
  const client=useQueryClient();
  const fetchOrders=useServerFn(getKitchenOrders),saveStatus=useServerFn(updateKitchenOrderStatus);
  const query=useQuery({queryKey:["kitchen-orders"],queryFn:()=>cachedFetch("kitchen-orders",()=>fetchOrders()),refetchInterval:10000});
  const online=useOnline();
  const mutation=useMutation({mutationFn:async(input:{data:{id:string;status:string}})=>{const offline=async()=>{await queueStatusUpdate(input.data.id,input.data.status);client.setQueryData(["kitchen-orders"],(old:any)=>old?{...old,orders:["completed","cancelled"].includes(input.data.status)?old.orders.filter((o:any)=>o.id!==input.data.id):old.orders.map((o:any)=>o.id===input.data.id?{...o,status:input.data.status}:o)}:old);};if(!isOnline())return offline();try{return await saveStatus(input as any)}catch(error){if(isNetworkFailure(error,isOnline()))return offline();throw error}},onSuccess:async()=>{await Promise.all([client.invalidateQueries({queryKey:["kitchen-orders"]}),client.invalidateQueries({queryKey:["pos"]}),client.invalidateQueries({queryKey:["ordering-admin"]})]);}});
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),30000);return()=>window.clearInterval(timer)},[]);
  const orders=query.data?.orders??[];
  return <section className="mt-4">
    <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-4">
      <div><p className="text-xs font-bold uppercase text-primary">Fila em ordem de chegada</p><h2 className="flex items-center gap-2 text-2xl font-bold"><ChefHat className="size-6"/>Cozinha</h2></div>
      <div className="flex items-center gap-3"><Badge variant="secondary">{orders.length} em atendimento</Badge><Button variant="outline" size="icon" aria-label="Atualizar fila" onClick={()=>query.refetch()} disabled={query.isFetching}><RefreshCw className={query.isFetching?"animate-spin":""}/></Button></div>
    </div>
    {!online&&<p role="status" className="mt-4 rounded-lg border-2 border-destructive bg-destructive/10 p-4 font-bold">Sem internet: use as comandas impressas. Esta fila mostra os últimos pedidos carregados e os andamentos serão enviados quando a internet voltar.</p>}
    {query.error&&<p className="mt-4 rounded-lg border border-destructive p-4 text-sm font-bold text-destructive">{query.error.message}</p>}
    {mutation.error&&<p role="alert" className="mt-4 text-sm font-bold text-destructive">{mutation.error.message}</p>}
    {query.isLoading&&<p className="py-12 text-center text-muted-foreground">Carregando pedidos...</p>}
    {!query.isLoading&&!query.error&&!orders.length&&<div className="py-16 text-center"><CheckCircle2 className="mx-auto size-10 text-primary"/><h3 className="mt-3 text-xl font-bold">Fila em dia</h3><p className="text-sm text-muted-foreground">Nenhum pedido aguardando preparo.</p></div>}
    <div className="mt-5 grid items-start gap-4 lg:grid-cols-2 xl:grid-cols-3">{orders.map((order,index)=>{
      const wait=kitchenWaitMs(order,now);
      const overdue=wait!==null&&wait>kitchenDeadlineMs;
      const next=nextPreparationStatus(order.status,order.fulfillment_type);
      const priority=overdue?"border-destructive":"border-border";
      return <article key={order.id} aria-label={`Pedido ${order.order_number}`} className={`min-w-0 overflow-hidden rounded-lg border-2 bg-card ${priority}`}>
        <header className="flex flex-wrap items-start justify-between gap-3 border-b p-4"><div className="flex gap-3"><span className="grid size-8 shrink-0 place-items-center rounded-md bg-primary font-bold text-primary-foreground">{index+1}</span><div><h3 className="text-xl font-bold">Pedido #{String(order.order_number).padStart(4,"0")}</h3>{index===0&&<p className="text-xs font-bold text-primary">Primeiro da fila</p>}<p className="mt-1 flex items-center gap-1 text-xs font-semibold text-muted-foreground">{order.order_source==="counter"?<Store className="size-3.5"/>:<Truck className="size-3.5"/>}{order.order_source==="counter"?"Balcão":order.fulfillment_type==="delivery"?"Delivery":"Retirada"} · {new Date(order.created_at).toLocaleTimeString("pt-BR",{hour:"2-digit",minute:"2-digit"})}</p></div></div><div className="text-right"><Badge>{statusLabels[order.status]??order.status}</Badge><p className={`mt-2 flex items-center justify-end gap-1 text-sm font-bold ${overdue?"text-destructive":"text-muted-foreground"}`}><Clock3 className="size-4"/>{waitLabel(order.created_at,now)}{overdue&&" · Em atraso"}</p></div></header>
        <div className="divide-y">{order.order_items.map((item)=><div key={item.id} className="p-4"><p className="text-base font-bold"><span className="mr-2 text-primary">{item.quantity}×</span>{item.item_name}</p>{selectionNames(item.selections).length>0&&<ul className="mt-2 space-y-1 border-l-2 border-secondary pl-3 text-sm">{selectionNames(item.selections).map((name,detailIndex)=><li key={`${name}-${detailIndex}`}>{name}</li>)}</ul>}{item.notes&&<p className="mt-2 rounded-md bg-muted px-3 py-2 text-sm font-semibold">Obs.: {item.notes}</p>}</div>)}</div>
        {order.status==="ready"&&<p className="mx-4 mt-4 rounded-md bg-primary/10 p-3 text-sm font-bold text-primary">{order.fulfillment_type==="delivery"?"Pronto — aguardando o Balcão confirmar a saída para entrega.":"Pronto — aguardando o Balcão confirmar a conclusão do pedido."}</p>}{order.status==="out_for_delivery"&&<p className="mx-4 mt-4 rounded-md bg-primary/10 p-3 text-sm font-bold text-primary">Saiu para entrega — aguardando confirmação de conclusão no Balcão.</p>}{order.notes&&<p className="mx-4 mb-4 rounded-md bg-secondary p-3 text-sm font-semibold">Observação do pedido: {order.notes}</p>}
        <footer className="flex flex-wrap gap-2 border-t p-4">{next&&<Button className="flex-1" variant="pos" disabled={mutation.isPending} onClick={()=>mutation.mutate({data:{id:order.id,status:next as "confirmed"|"preparing"|"ready"|"out_for_delivery"|"completed"}})}><CheckCircle2/>{nextLabels[next]}</Button>}<AlertDialog><AlertDialogTrigger asChild><Button variant="outline" disabled={mutation.isPending}>Cancelar</Button></AlertDialogTrigger><AlertDialogContent><AlertDialogHeader><AlertDialogTitle>Cancelar o pedido #{String(order.order_number).padStart(4,"0")}?</AlertDialogTitle><AlertDialogDescription>O pedido sairá imediatamente da fila da cozinha.</AlertDialogDescription></AlertDialogHeader><AlertDialogFooter><AlertDialogCancel>Voltar</AlertDialogCancel><AlertDialogAction className="bg-destructive text-destructive-foreground" onClick={()=>mutation.mutate({data:{id:order.id,status:"cancelled"}})}>Cancelar pedido</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog></footer>
      </article>})}</div>
    <div className="mt-8 border-t border-border pt-2"><KitchenIndicators/></div>
  </section>;
}