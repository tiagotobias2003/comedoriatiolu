import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ensureCurrentUserProfile } from "@/lib/profile.functions";
import { CustomerAccount } from "@/components/menu/customer-account";
import { DeliveryPanel } from "@/components/admin/delivery-panel";
import { accessTabs } from "@/lib/access-rules";
import { cachedFetch } from "@/lib/offline-store";
import { PosDashboard } from "@/components/admin/pos-dashboard";
import logoAsset from "@/assets/tio-lu-logo.png.asset.json";

export const Route = createFileRoute("/_authenticated/dashboard")({
  validateSearch: (search: Record<string, unknown>): { dashboardTab?: string; orderPeriod?: string; orderStart?: string; orderEnd?: string; orderOffset?: number } => ({
    ...(typeof search["dashboardTab"] === "string" ? {dashboardTab:search["dashboardTab"]} : {}),
    ...(typeof search["orderPeriod"] === "string" ? {orderPeriod:search["orderPeriod"]} : {}),
    ...(typeof search["orderStart"] === "string" ? {orderStart:search["orderStart"]} : {}),
    ...(typeof search["orderEnd"] === "string" ? {orderEnd:search["orderEnd"]} : {}),
    ...(typeof search["orderOffset"] === "number" && Number.isFinite(search["orderOffset"]) ? {orderOffset:search["orderOffset"]} : {}),
  }),
  head: () => ({ meta: [
    { title: "PDV e Caixa — Comedoria do Tio Lú" },
    { name: "description", content: "Vendas de balcão, pedidos e caixa da equipe da Comedoria do Tio Lú." },
    { property: "og:title", content: "PDV e Caixa — Comedoria do Tio Lú" },
    { property: "og:description", content: "Vendas de balcão, pedidos e caixa da equipe da Comedoria do Tio Lú." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ]}), component: DashboardPage,
});

function DashboardPage(){
  const navigate=useNavigate(),queryClient=useQueryClient(),ensureProfile=useServerFn(ensureCurrentUserProfile);
  const profile=useQuery({queryKey:["current-profile"],queryFn:()=>cachedFetch("current-profile",()=>ensureProfile())});
  useEffect(()=>{void profile.refetch()},[]);
  const logout=useMutation({mutationFn:async()=>{await queryClient.cancelQueries();queryClient.clear();const {error}=await supabase.auth.signOut();if(error)throw error;},onSuccess:()=>navigate({to:"/auth",replace:true})});
  const firstName=profile.data?.displayName?.split(" ")[0]??"Equipe";
  return <main className="app-backdrop min-h-screen p-3 sm:p-5"><div className="mx-auto max-w-7xl"><header className="glass-panel flex items-center justify-between gap-3 rounded-lg px-4 py-3 sm:px-6"><div className="flex items-center gap-3"><img src={logoAsset.url} alt="Comedoria do Tio Lú" className="size-12 rounded-lg object-cover"/><div><p className="text-lg font-bold leading-none">Comedoria do Tio Lú</p><p className="mt-1 text-xs font-semibold text-muted-foreground">PDV · Caixa · Pedidos</p></div></div><div className="flex items-center gap-3"><span className="hidden text-sm font-bold sm:block">Olá, {firstName}</span><Button size="icon" variant="ghost" aria-label="Sair" onClick={()=>logout.mutate()}><LogOut/></Button></div></header>{profile.isPending?<p className="py-8">Carregando seu acesso...</p>:profile.error?<p className="py-8 text-destructive">{profile.error.message}</p>:profile.data?.role==="entregador"&&profile.data.status==="approved"?<DeliveryPanel/>:accessTabs(profile.data?.role??null,profile.data?.status??null).length?<PosDashboard role={profile.data?.role??null}/>:<CustomerAccount status={profile.data?.status??null}/>}</div></main>;
}
