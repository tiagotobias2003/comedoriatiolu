import { cachedFetch } from "@/lib/offline-store";
import {useEffect,useState} from "react";
import {useQuery} from "@tanstack/react-query";
import {useServerFn} from "@tanstack/react-start";
import {getKitchenOrders} from "@/lib/pos.functions";
import {kitchenDeadlineMs,kitchenMetrics} from "@/lib/kitchen-rules";

export function KitchenIndicators(){
  const fetchOrders=useServerFn(getKitchenOrders);
  const query=useQuery({queryKey:["kitchen-orders"],queryFn:()=>cachedFetch("kitchen-orders",()=>fetchOrders()),refetchInterval:10000});
  const [now,setNow]=useState(()=>Date.now());
  useEffect(()=>{const timer=window.setInterval(()=>setNow(Date.now()),30000);return()=>window.clearInterval(timer)},[]);
  const metrics=kitchenMetrics(query.data?.orders??[],query.data?.prepared??[],now);
  const duration=(ms:number|null)=>ms===null?"—":`${Math.floor(ms/60000)} min ${Math.floor(ms%60000/1000)} s`;
  const indicators=[
    {label:"Tempo médio de espera",value:duration(metrics.averageMs),detail:"Até Pronto · hoje",alert:false},
    {label:"Tempo mínimo",value:duration(metrics.minimumMs),detail:"Menor espera dentro de 15 min",alert:false},
    {label:"Tempo máximo",value:duration(metrics.maximumMs),detail:"Maior espera da fila",alert:metrics.maximumMs!==null&&metrics.maximumMs>kitchenDeadlineMs},
    {label:"Pedidos em atraso",value:String(metrics.overdueCount),detail:"Em preparo há mais de 15 min",alert:metrics.overdueCount>0},
  ];
  return <><div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4" aria-label="Indicadores da cozinha">{indicators.map((indicator)=><article key={indicator.label} className="min-w-0 rounded-lg border bg-card p-4"><p className="text-xs font-bold uppercase text-muted-foreground">{indicator.label}</p><p className={`mt-2 break-words text-2xl font-bold ${indicator.alert?"text-destructive":"text-primary"}`}>{query.isLoading||query.error?"—":indicator.value}</p><p className="mt-1 text-xs text-muted-foreground">{indicator.detail}</p></article>)}</div>{query.error&&<p role="alert" className="mt-2 text-sm text-destructive">{query.error.message}</p>}{!query.isLoading&&!query.error&&metrics.averageMs===null&&<p className="mt-2 text-xs text-muted-foreground">Sem pedidos com horário de Pronto registrado hoje.</p>}</>;
}