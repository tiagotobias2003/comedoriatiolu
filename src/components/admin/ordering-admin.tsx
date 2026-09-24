import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike, CheckCircle2, ClipboardList, RefreshCw, Save, Settings2, Store } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { getOrderAdminData, updateMenuPrice, updateNeighborhoodFee, updateOrderStatus } from "@/lib/ordering.functions";

const money = (cents:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(cents/100);
const statusLabels:Record<string,string>={received:"Recebido",confirmed:"Confirmado",preparing:"Em preparo",ready:"Pronto",out_for_delivery:"Saiu para entrega",completed:"Concluído",cancelled:"Cancelado"};

export function OrderingAdmin(){
  const queryClient=useQueryClient(); const getData=useServerFn(getOrderAdminData); const saveItem=useServerFn(updateMenuPrice); const saveFee=useServerFn(updateNeighborhoodFee); const saveStatus=useServerFn(updateOrderStatus);
  const query=useQuery({queryKey:["ordering-admin"],queryFn:()=>getData(),refetchInterval:30000});
  const refresh=()=>queryClient.invalidateQueries({queryKey:["ordering-admin"]});
  const itemMutation=useMutation({mutationFn:saveItem,onSuccess:refresh}); const feeMutation=useMutation({mutationFn:saveFee,onSuccess:refresh}); const statusMutation=useMutation({mutationFn:saveStatus,onSuccess:refresh});
  if(query.isLoading)return <div className="glass-panel mt-5 rounded-2xl p-8 text-center font-bold">Carregando operação...</div>;
  if(query.error)return <div className="glass-panel mt-5 rounded-2xl p-8"><p className="font-bold text-destructive">{query.error.message}</p><Button className="mt-4" onClick={()=>query.refetch()}><RefreshCw/>Tentar novamente</Button></div>;
  const data=query.data;
  return <section className="mt-6"><Tabs defaultValue="orders"><TabsList className="h-auto w-full justify-start overflow-x-auto rounded-xl bg-glass p-1"><TabsTrigger value="orders" className="min-h-11"><ClipboardList/> Pedidos</TabsTrigger><TabsTrigger value="menu" className="min-h-11"><Settings2/> Preços</TabsTrigger><TabsTrigger value="delivery" className="min-h-11"><Bike/> Bairros</TabsTrigger></TabsList>
    <TabsContent value="orders"><div className="glass-panel rounded-2xl p-4 sm:p-6"><div className="flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase text-primary">Operação online</p><h2 className="font-display text-2xl font-bold">Pedidos recebidos</h2></div><Button variant="ghost" size="icon" onClick={()=>query.refetch()} aria-label="Atualizar"><RefreshCw/></Button></div><div className="mt-4 space-y-3">{data?.orders.length?data.orders.map((order)=><article key={order.id} className="rounded-xl border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-display text-xl font-bold">#{String(order.order_number).padStart(4,"0")} · {order.customer_name}</p><p className="text-sm text-muted-foreground">{order.fulfillment_type==="delivery"?"Delivery":"Retirada"} · {order.customer_phone}</p></div><strong className="text-lg text-primary">{money(order.total_cents)}</strong></div><div className="mt-3 space-y-1 text-sm">{order.order_items.map((item)=><p key={item.id}><strong>{item.quantity}×</strong> {item.item_name}</p>)}</div><div className="mt-4 flex flex-wrap gap-2">{["confirmed","preparing","ready",order.fulfillment_type==="delivery"?"out_for_delivery":"completed"].map((status)=><Button key={status} variant={order.status===status?"pos":"outline"} size="sm" disabled={statusMutation.isPending} onClick={()=>statusMutation.mutate({data:{id:order.id,status:status as "confirmed"|"preparing"|"ready"|"out_for_delivery"|"completed"}})}>{order.status===status&&<CheckCircle2/>}{statusLabels[status]}</Button>)}</div></article>):<p className="py-10 text-center text-muted-foreground">Nenhum pedido recebido ainda.</p>}</div></div></TabsContent>
    <TabsContent value="menu"><div className="glass-panel rounded-2xl p-4 sm:p-6"><h2 className="font-display text-2xl font-bold">Preços e disponibilidade</h2><p className="text-sm text-muted-foreground">Valores atuais do cardápio público.</p><div className="mt-4 divide-y">{data?.items.map((item)=><EditableRow key={item.id} name={item.name} cents={item.price_cents} available={item.available} onSave={(price,available)=>itemMutation.mutate({data:{id:item.id,priceCents:price,available}})}/>)}</div></div></TabsContent>
    <TabsContent value="delivery"><div className="glass-panel rounded-2xl p-4 sm:p-6"><h2 className="font-display text-2xl font-bold">Taxas por bairro</h2><p className="text-sm text-muted-foreground">Ative bairros e defina o valor da entrega.</p><div className="mt-4 divide-y">{data?.neighborhoods.map((item)=><EditableRow key={item.id} name={item.name} cents={item.fee_cents} available={item.available} onSave={(fee,available)=>feeMutation.mutate({data:{id:item.id,feeCents:fee,available}})}/>)}</div></div></TabsContent>
  </Tabs></section>;
}

function EditableRow({name,cents,available,onSave}:{name:string;cents:number;available:boolean;onSave:(cents:number,available:boolean)=>void}){
  const [value,setValue]=useState((cents/100).toFixed(2).replace(".",",")); const [enabled,setEnabled]=useState(available);
  return <div className="grid gap-3 py-4 sm:grid-cols-[1fr_130px_auto_auto] sm:items-center"><div><strong>{name}</strong><p className="text-xs text-muted-foreground">Atual: {money(cents)}</p></div><Input aria-label={`Valor de ${name}`} value={value} onChange={(event)=>setValue(event.target.value)} inputMode="decimal"/><div className="flex items-center gap-2"><Switch checked={enabled} onCheckedChange={setEnabled} aria-label={`Disponibilidade de ${name}`}/><span className="text-xs font-bold">{enabled?"Ativo":"Pausado"}</span></div><Button size="icon" variant="pos" aria-label={`Salvar ${name}`} onClick={()=>onSave(Math.max(0,Math.round(Number(value.replace(",","."))*100)),enabled)}><Save/></Button></div>;
}