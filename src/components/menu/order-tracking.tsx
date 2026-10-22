import { ReviewInvite } from "@/components/menu/review-invite";
import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { ArrowLeft, Check, Clock3, PackageCheck, RefreshCw, Search, Store, Truck } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { findPublicOrder, getPublicOrderTracking } from "@/lib/ordering.functions";
import logoAsset from "@/assets/tio-lu-logo.jpeg.asset.json";

const STORAGE_KEY = "tio-lu-recent-orders";
const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

type SavedOrder = { token: string; orderNumber: number; savedAt: string };

function getSavedOrders(): SavedOrder[] {
  if (typeof window === "undefined") return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "[]") as unknown;
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((entry): entry is SavedOrder => Boolean(entry && typeof entry === "object" && "token" in entry && "orderNumber" in entry));
  } catch {
    return [];
  }
}

export function saveTrackedOrder(order: SavedOrder) {
  if (typeof window === "undefined") return;
  const recent = [order, ...getSavedOrders().filter((entry) => entry.token !== order.token)].slice(0, 5);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(recent));
}

export function OrderLookup() {
  const navigate = useNavigate();
  const findOrder = useServerFn(findPublicOrder);
  const [saved, setSaved] = useState<SavedOrder[]>([]);
  const [orderNumber, setOrderNumber] = useState("");
  const [phoneLast4, setPhoneLast4] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => setSaved(getSavedOrders()), []);

  async function searchOrder() {
    setLoading(true);
    setMessage("");
    try {
      const result = await findOrder({ data: { orderNumber: Number(orderNumber), phoneLast4 } });
      saveTrackedOrder({ token: result.token, orderNumber: result.orderNumber, savedAt: new Date().toISOString() });
      await navigate({ to: "/acompanhar/$token", params: { token: result.token } });
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "Não foi possível localizar o pedido.");
    } finally {
      setLoading(false);
    }
  }

  return <TrackingShell>
    <main className="mx-auto w-full max-w-3xl px-5 py-10 sm:py-16">
      <p className="text-sm font-bold uppercase text-accent">Acompanhe em tempo real</p>
      <h1 className="mt-2 font-menu-display text-4xl font-bold sm:text-5xl">Onde está meu pedido?</h1>
      <p className="mt-3 max-w-xl text-muted-foreground">Consulte com o número do pedido e os quatro últimos dígitos do telefone informado na compra.</p>

      {saved.length > 0 && <section className="mt-10">
        <h2 className="font-menu-display text-2xl font-bold">Pedidos neste aparelho</h2>
        <div className="mt-4 grid gap-3 sm:grid-cols-2">{saved.map((order) => <Link key={order.token} to="/acompanhar/$token" params={{ token: order.token }} className="flex items-center justify-between rounded-md border bg-card p-4 transition-shadow hover:shadow-md"><span><small className="font-bold uppercase text-muted-foreground">Pedido</small><strong className="block text-xl text-primary">#{String(order.orderNumber).padStart(4, "0")}</strong></span><PackageCheck className="size-7 text-accent"/></Link>)}</div>
      </section>}

      <section className="mt-10 border-t pt-8">
        <h2 className="font-menu-display text-2xl font-bold">Buscar outro pedido</h2>
        <div className="mt-4 grid gap-4 rounded-md border bg-card p-5 sm:grid-cols-[1fr_1fr_auto] sm:items-end">
          <div><Label htmlFor="order-number">Número do pedido</Label><Input id="order-number" value={orderNumber} onChange={(event) => setOrderNumber(event.target.value.replace(/\D/g, ""))} inputMode="numeric" placeholder="Ex.: 0042" className="mt-2"/></div>
          <div><Label htmlFor="phone-last4">Últimos 4 dígitos do telefone</Label><Input id="phone-last4" value={phoneLast4} onChange={(event) => setPhoneLast4(event.target.value.replace(/\D/g, "").slice(0, 4))} inputMode="numeric" maxLength={4} placeholder="Ex.: 1234" className="mt-2"/></div>
          <Button variant="pos" size="touch" disabled={loading || !orderNumber || phoneLast4.length !== 4} onClick={searchOrder}><Search/>{loading ? "Buscando..." : "Buscar"}</Button>
        </div>
        {message && <p role="alert" className="mt-3 rounded-md bg-destructive/10 p-3 text-sm font-bold text-destructive">{message}</p>}
      </section>
      <ReviewInvite/>
    </main>
  </TrackingShell>;
}

export function OrderTracking({ token }: { token: string }) {
  const fetchTracking = useServerFn(getPublicOrderTracking);
  const query = useQuery({ queryKey: ["order-tracking", token], queryFn: () => fetchTracking({ data: { token } }), refetchInterval: 10_000 });

  useEffect(() => {
    if (!query.data) return;
    saveTrackedOrder({ token, orderNumber: query.data.orderNumber, savedAt: new Date().toISOString() });
  }, [query.data, token]);

  if (query.isLoading) return <TrackingShell><div className="grid min-h-[60vh] place-items-center"><div className="text-center"><RefreshCw className="mx-auto size-8 animate-spin text-accent"/><p className="mt-3 font-bold">Carregando seu pedido...</p></div></div></TrackingShell>;
  if (query.error || !query.data) return <TrackingShell><div className="mx-auto max-w-xl px-5 py-20 text-center"><h1 className="font-menu-display text-3xl font-bold">Pedido não encontrado</h1><p className="mt-3 text-muted-foreground">Confira o link ou faça uma nova consulta.</p><Button asChild variant="pos" className="mt-6"><Link to="/acompanhar"><Search/>Consultar pedido</Link></Button></div></TrackingShell>;

  const order = query.data;
  const steps = order.fulfillmentType === "delivery"
    ? ["received", "confirmed", "preparing", "ready", "out_for_delivery", "completed"]
    : ["received", "confirmed", "preparing", "ready", "completed"];
  const labels: Record<string, string> = { received: "Recebido", confirmed: "Confirmado", preparing: "Em preparo", ready: "Pronto", out_for_delivery: "Saiu para entrega", completed: "Concluído" };
  const currentIndex = steps.indexOf(order.status);

  return <TrackingShell>
    <main className="mx-auto w-full max-w-4xl px-5 py-10 sm:py-16">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><p className="text-sm font-bold uppercase text-accent">Acompanhamento do pedido</p><h1 className="mt-1 font-menu-display text-4xl font-bold">#{String(order.orderNumber).padStart(4, "0")}</h1><p className="mt-2 text-muted-foreground">Feito às {new Date(order.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}</p></div>
        <div className="rounded-md border bg-card px-4 py-3 text-right"><p className="text-xs font-bold uppercase text-muted-foreground">Total</p><strong className="text-2xl text-primary">{money(order.totalCents)}</strong></div>
      </div>

      {order.status === "cancelled" ? <div className="mt-8 rounded-md bg-destructive/10 p-5 text-destructive"><h2 className="font-menu-display text-2xl font-bold">Pedido cancelado</h2><p className="mt-1 text-sm">Entre em contato com a Comedoria caso precise de ajuda.</p></div> : <section className="mt-10 rounded-md border bg-card p-5 sm:p-7">
        <h2 className="font-menu-display text-2xl font-bold">Evolução do pedido</h2>
        <ol className="mt-6 grid gap-0 sm:grid-cols-5">{steps.map((step, index) => { const complete = index <= currentIndex; const active = index === currentIndex; return <li key={step} className="relative flex gap-3 pb-6 sm:block sm:pb-0 sm:text-center"><div className={`relative z-10 grid size-9 shrink-0 place-items-center rounded-full border-2 ${complete ? "border-accent bg-accent text-accent-foreground" : "border-border bg-background text-muted-foreground"}`}>{complete ? <Check className="size-5"/> : index + 1}</div>{index < steps.length - 1 && <div className={`absolute left-4 top-9 h-[calc(100%-2.25rem)] w-0.5 sm:left-1/2 sm:top-4 sm:h-0.5 sm:w-full ${index < currentIndex ? "bg-accent" : "bg-border"}`}/>}<div className="sm:mt-3"><strong className={active ? "text-accent" : ""}>{labels[step]}</strong>{active && <p className="text-xs text-muted-foreground">Etapa atual</p>}</div></li>; })}</ol>
      </section>}

      <section className="mt-6 grid gap-5 sm:grid-cols-[1fr_240px]">
        <div className="rounded-md border bg-card p-5"><h2 className="font-menu-display text-2xl font-bold">Resumo</h2><div className="mt-4 divide-y">{order.items.map((item) => <div key={item.id} className="flex justify-between gap-3 py-3"><span><strong>{item.quantity}× {item.name}</strong>{item.details.length > 0 && <small className="mt-1 block text-muted-foreground">{item.details.join(" · ")}</small>}</span><strong>{money(item.unitPriceCents * item.quantity)}</strong></div>)}</div></div>
        <aside className="rounded-md border bg-primary p-5 text-primary-foreground"><div className="flex items-center gap-3">{order.fulfillmentType === "delivery" ? <Truck className="size-7 text-secondary"/> : <Store className="size-7 text-secondary"/>}<div><small className="font-bold uppercase text-primary-foreground/65">Recebimento</small><strong className="block">{order.fulfillmentType === "delivery" ? "Delivery" : "Retirada no balcão"}</strong></div></div><div className="mt-5 flex items-center gap-2 border-t border-primary-foreground/15 pt-4 text-sm text-primary-foreground/70"><Clock3 className="size-4"/>Atualizado às {new Date(query.dataUpdatedAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}</div><Button variant="secondary" size="sm" className="mt-4 w-full" onClick={() => query.refetch()} disabled={query.isFetching}><RefreshCw className={query.isFetching ? "animate-spin" : ""}/>Atualizar agora</Button></aside>
      </section>
      <ReviewInvite/>
    </main>
  </TrackingShell>;
}

function TrackingShell({ children }: { children: ReactNode }) {
  return <div className="menu-theme min-h-screen bg-background font-menu-body text-foreground"><header className="border-b bg-primary text-primary-foreground"><div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-5"><Link to="/" className="flex items-center gap-3"><img src={logoAsset.url} alt="Comedoria do Tio Lú" className="size-12 rounded-md object-cover"/><strong className="hidden font-menu-display text-xl sm:block">Comedoria do Tio Lú</strong></Link><Button asChild variant="ghost" className="text-primary-foreground hover:bg-primary-foreground/10 hover:text-primary-foreground"><Link to="/"><ArrowLeft/>Cardápio</Link></Button></div></header>{children}<footer className="border-t-4 border-secondary bg-primary px-5 py-6 text-center text-primary-foreground"><p className="font-menu-display text-lg font-bold">Comedoria do Tio Lú</p></footer></div>;
}