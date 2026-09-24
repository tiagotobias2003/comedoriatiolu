import { useEffect } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike, Boxes, Calculator, ChartNoAxesCombined, ChevronRight, CircleDollarSign, ClipboardList, LogOut, Plus, ShoppingBag, WalletCards } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { ensureCurrentUserProfile } from "@/lib/profile.functions";
import { OrderingAdmin } from "@/components/admin/ordering-admin";
import logoAsset from "@/assets/tio-lu-logo.jpeg.asset.json";

export const Route = createFileRoute("/_authenticated/dashboard")({
  head: () => ({ meta: [
    { title: "Painel — Comedoria do Tio Lú" },
    { name: "description", content: "Painel diário de vendas, caixa, estoque e CMV da Comedoria do Tio Lú." },
    { property: "og:title", content: "Painel — Comedoria do Tio Lú" },
    { property: "og:description", content: "Painel diário de vendas, caixa, estoque e CMV da Comedoria do Tio Lú." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ]}), component: DashboardPage,
});

const nav = [{label:"Balcão",icon:ShoppingBag},{label:"Delivery",icon:Bike},{label:"Caixa",icon:WalletCards},{label:"Estoque",icon:Boxes},{label:"Fichas",icon:ClipboardList},{label:"Relatórios",icon:ChartNoAxesCombined}];
const orders=[{id:"#0248",name:"Prato completo · Carne de sol",detail:"Balcão · há 4 min",value:"R$ 42,00",status:"Em preparo"},{id:"#0247",name:"X-Frango + refrigerante",detail:"Delivery · há 9 min",value:"R$ 31,50",status:"Saiu"},{id:"#0246",name:"Prato tradicional · Frango",detail:"Balcão · há 13 min",value:"R$ 29,00",status:"Concluído"}];

function DashboardPage(){
  const navigate=useNavigate(); const queryClient=useQueryClient(); const ensureProfile=useServerFn(ensureCurrentUserProfile);
  const profile=useQuery({queryKey:["current-profile"],queryFn:()=>ensureProfile()});
  useEffect(()=>{void profile.refetch()},[]);
  const logout=useMutation({mutationFn:async()=>{await queryClient.cancelQueries();queryClient.clear();const {error}=await supabase.auth.signOut();if(error)throw error;},onSuccess:()=>navigate({to:"/auth",replace:true})});
  const firstName=profile.data?.displayName?.split(" ")[0]??"Equipe";
  return <main className="app-backdrop min-h-screen overflow-hidden p-3 sm:p-5">
    <div className="mx-auto max-w-7xl">
      <header className="glass-panel flex items-center justify-between gap-3 rounded-[28px] px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3"><img src={logoAsset.url} alt="Comedoria do Tio Lú" className="size-12 rounded-2xl object-cover"/><div><p className="font-display text-lg font-bold leading-none">Comedoria do Tio Lú</p><p className="mt-1 text-xs font-semibold text-muted-foreground">PDV · Cozinha · Alagoas</p></div></div>
        <nav className="hidden items-center gap-1 rounded-full bg-glass p-1 lg:flex">{nav.map(({label,icon:Icon},i)=><button key={label} className={`flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold ${i===0?"bg-glass-strong shadow-sm":"text-muted-foreground"}`}><Icon className="size-3.5"/>{label}</button>)}</nav>
        <div className="flex items-center gap-2"><span className="hidden items-center gap-2 rounded-full bg-glass px-3 py-2 text-xs font-bold sm:flex"><span className="size-2 rounded-full bg-accent"/>Caixa aberto</span><Button size="icon" variant="ghost" aria-label="Sair" onClick={()=>logout.mutate()}><LogOut/></Button></div>
      </header>
      <div className="mt-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><p className="text-sm font-extrabold uppercase tracking-[0.18em] text-primary">Visão de hoje</p><h1 className="font-display mt-1 text-3xl font-bold">Bom trabalho, {firstName}.</h1><p className="mt-1 text-sm text-muted-foreground">Dados demonstrativos para aprovar a primeira etapa.</p></div><Button variant="pos" size="touch"><Plus/>Iniciar venda</Button></div>
      <section className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[{l:"Faturamento",v:"R$ 3.420",d:"+12% vs ontem",c:"text-accent"},{l:"Pedidos",v:"84",d:"6 em andamento"},{l:"Ticket médio",v:"R$ 40,71",d:"balcão + delivery"},{l:"CMV estimado",v:"31,4%",d:"meta: até 32%",c:"text-accent"}].map(x=><article key={x.l} className="glass-panel rounded-2xl p-4"><p className="text-xs font-bold uppercase text-muted-foreground">{x.l}</p><p className="font-display mt-1 text-2xl font-bold">{x.v}</p><p className={`mt-1 text-xs font-bold ${x.c??"text-muted-foreground"}`}>{x.d}</p></article>)}
      </section>
      <OrderingAdmin />
      <section className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_.7fr]">
        <article className="glass-panel rounded-[28px] p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">Operação</p><h2 className="font-display text-xl font-bold">Pedidos recentes</h2></div><Button variant="ghost" size="sm">Ver todos <ChevronRight/></Button></div><div className="mt-4 space-y-2">{orders.map((o,i)=><div key={o.id} className="glass-soft flex items-center gap-3 rounded-2xl px-4 py-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary text-xs font-extrabold">{o.id}</span><div className="min-w-0"><p className="truncate text-sm font-extrabold">{o.name}</p><p className="text-xs text-muted-foreground">{o.detail}</p></div><div className="ml-auto text-right"><p className="text-sm font-extrabold">{o.value}</p><p className={i===2?"text-xs font-bold text-accent":"text-xs font-bold text-primary"}>{o.status}</p></div></div>)}</div></article>
        <article className="glass-panel rounded-[28px] p-5"><div className="flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase tracking-[0.18em] text-primary">Estoque</p><h2 className="font-display text-xl font-bold">Atenção hoje</h2></div><Boxes className="text-primary"/></div><div className="mt-4 space-y-4">{[{n:"Queijo coalho",q:"1,8 kg",w:"w-[28%]"},{n:"Filé de tilápia",q:"2,4 kg",w:"w-[38%]"},{n:"Macaxeira",q:"5,2 kg",w:"w-[55%]"}].map(x=><div key={x.n}><div className="flex justify-between text-sm"><span className="font-bold">{x.n}</span><span className="text-muted-foreground">{x.q}</span></div><div className="mt-2 h-2 overflow-hidden rounded-full bg-glass-strong"><div className={`h-full rounded-full bg-primary ${x.w}`}/></div></div>)}</div></article>
      </section>
      <section className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">{[{l:"Nova venda",d:"Balcão",i:ShoppingBag},{l:"Pedido delivery",d:"Entrega ou retirada",i:Bike},{l:"Movimentar caixa",d:"Sangria ou suprimento",i:CircleDollarSign},{l:"Calcular preço",d:"Ficha e CMV",i:Calculator}].map(({l,d,i:Icon})=><button key={l} className="glass-panel flex min-h-24 items-center gap-3 rounded-2xl p-4 text-left transition-transform hover:-translate-y-0.5"><span className="grid size-10 shrink-0 place-items-center rounded-xl bg-secondary"><Icon className="size-5"/></span><span><strong className="block text-sm">{l}</strong><span className="text-xs text-muted-foreground">{d}</span></span></button>)}</section>
    </div>
  </main>;
}