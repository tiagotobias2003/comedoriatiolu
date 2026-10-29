import { useEffect, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { CloudOff, RefreshCw, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createCounterSale, updateKitchenOrderStatus } from "@/lib/pos.functions";
import { discardSale, listSales, listStatusUpdates, onQueueChange, syncQueue, type OfflineSale } from "@/lib/offline-store";

const money = (c: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(c / 100);

export function useOnline() {
  const [online, setOnline] = useState(true);
  useEffect(() => {
    const updateState = () => setOnline(navigator.onLine);
    updateState();
    window.addEventListener("online", updateState);
    window.addEventListener("offline", updateState);
    return () => { window.removeEventListener("online", updateState); window.removeEventListener("offline", updateState); };
  }, []);
  return online;
}

/** Faixa de aviso offline + envio automático da fila quando a internet volta. */
export function OfflineBar() {
  const online = useOnline(), client = useQueryClient();
  const sell = useServerFn(createCounterSale), saveStatus = useServerFn(updateKitchenOrderStatus);
  const [sales, setSales] = useState<OfflineSale[]>([]), [statusCount, setStatusCount] = useState(0), [busy, setBusy] = useState(false);

  useEffect(() => {
    const load = async () => { setSales(await listSales()); setStatusCount((await listStatusUpdates()).length); };
    void load();
    return onQueueChange(() => void load());
  }, []);

  const sync = async () => {
    setBusy(true);
    try {
      await syncQueue(
        (sale) => sell({ data: { ...(sale.payload as any), clientSaleId: sale.clientSaleId, offlineCreatedAt: sale.createdAt } }),
        (u) => saveStatus({ data: { id: u.id, status: u.status as any } }),
      );
      void client.invalidateQueries();
    } finally { setBusy(false); }
  };

  useEffect(() => {
    if (!online) return;
    void sync();
    const timer = window.setInterval(() => void sync(), 30000);
    return () => window.clearInterval(timer);
  }, [online]);

  const pending = sales.filter((s) => s.status === "pending"), review = sales.filter((s) => s.status === "review");
  if (online && !pending.length && !review.length && !statusCount) return null;
  return <div className={`mt-3 rounded-lg border-2 p-3 ${online ? "border-primary bg-card" : "border-destructive bg-destructive/10"}`}>
    <div className="flex flex-wrap items-center justify-between gap-2">
      <p className="flex items-center gap-2 font-bold">{!online && <CloudOff className="size-5 text-destructive" />}
        {online ? "Internet de volta" : "Sem internet"} · {pending.length} venda(s) aguardando envio{statusCount ? ` · ${statusCount} andamento(s) da cozinha` : ""}
      </p>
      {online && (pending.length > 0 || statusCount > 0) && <Button size="sm" variant="outline" disabled={busy} onClick={() => void sync()}><RefreshCw className={busy ? "animate-spin" : ""} />Enviar agora</Button>}
    </div>
    {!online && <p className="mt-1 text-sm">Continue vendendo no balcão: a comanda é impressa na hora e vai em papel para a cozinha. Tudo será enviado quando a internet voltar.</p>}
    {review.length > 0 && <div className="mt-3 space-y-2"><p className="text-sm font-bold text-destructive">Revisar: vendas recusadas pelo sistema</p>
      {review.map((s) => <div key={s.clientSaleId} className="flex flex-wrap items-center justify-between gap-2 rounded-md border bg-card p-2 text-sm">
        <span><strong>{s.label}</strong> · {money(s.totalCents)} · {new Date(s.createdAt).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} — {s.error}</span>
        <Button size="sm" variant="ghost" onClick={() => void discardSale(s.clientSaleId)}><Trash2 />Descartar (lance de novo)</Button>
      </div>)}
    </div>}
  </div>;
}
