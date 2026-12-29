import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { FileText, RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { getOperationsReport } from "@/lib/reports.functions";
import type { ReportPeriod } from "@/lib/report-rules";

const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);
const periodLabels: { value: ReportPeriod; label: string }[] = [
  { value: "daily", label: "Diário" },
  { value: "weekly", label: "Semanal" },
  { value: "monthly", label: "Mensal" },
  { value: "custom", label: "Personalizado" },
];
const paymentLabels: Record<string, string> = {
  cash: "Dinheiro",
  pix: "Pix",
  debit_card: "Débito",
  credit_card: "Crédito",
  digital_wallet: "Carteira digital",
  convenio: "Convênio",
};
const statusLabels: Record<string, string> = {
  received: "Recebido",
  confirmed: "Confirmado",
  preparing: "Em preparo",
  ready: "Pronto",
  out_for_delivery: "Saiu para entrega",
  completed: "Concluído",
  cancelled: "Cancelado",
};

function todayInput() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function dateLabel(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("pt-BR");
}

export function OperationsReport({ kind }: { kind: "cash" | "delivery" }) {
  const load = useServerFn(getOperationsReport);
  const [period, setPeriod] = useState<ReportPeriod>("daily");
  const [startDate, setStartDate] = useState(todayInput());
  const [endDate, setEndDate] = useState(todayInput());
  const validCustom = period !== "custom" || (Boolean(startDate && endDate) && endDate >= startDate);
  const query = useQuery({
    queryKey: ["operations-report", kind, period, startDate, endDate],
    queryFn: () => load({
      data: {
        kind,
        period,
        ...(period === "custom" ? { startDate, endDate } : {}),
      },
    }),
    enabled: validCustom,
  });
  const report = query.data;
  const title = kind === "cash" ? "Relatórios do caixa" : "Relatórios de entregas";

  return (
    <section className="glass-panel mt-6 rounded-lg p-5" aria-labelledby={`${kind}-report-title`}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 id={`${kind}-report-title`} className="flex items-center gap-2 text-2xl font-bold"><FileText />{title}</h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {kind === "delivery" ? "Somente pedidos de delivery, incluindo concluídos e cancelados." : "Vendas, pagamentos e movimentações do período."}
          </p>
        </div>
        <Button variant="outline" size="sm" disabled={!validCustom || query.isFetching} onClick={() => void query.refetch()}>
          <RefreshCw className={query.isFetching ? "animate-spin" : ""} />Atualizar
        </Button>
      </div>

      <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4" role="group" aria-label={`Período do relatório de ${kind === "cash" ? "caixa" : "entregas"}`}>
        {periodLabels.map((option) => (
          <Button key={option.value} type="button" variant={period === option.value ? "pos" : "outline"} aria-pressed={period === option.value} onClick={() => setPeriod(option.value)}>
            {option.label}
          </Button>
        ))}
      </div>

      {period === "custom" && (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <div><Label htmlFor={`${kind}-report-start`}>Data inicial</Label><Input id={`${kind}-report-start`} className="mt-2" type="date" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} /></div>
          <div><Label htmlFor={`${kind}-report-end`}>Data final</Label><Input id={`${kind}-report-end`} className="mt-2" type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} /></div>
        </div>
      )}
      {!validCustom && <p role="alert" className="mt-3 text-sm font-bold text-destructive">A data final deve ser igual ou posterior à inicial.</p>}
      {query.isPending && validCustom && <p className="py-8 text-center text-muted-foreground">Carregando relatório...</p>}
      {query.error && <p role="alert" className="mt-4 text-sm font-bold text-destructive">{query.error.message}</p>}

      {report && (
        <div className="mt-5">
          <p className="text-sm font-bold text-primary">Período: {dateLabel(report.range.startDate)} — {dateLabel(report.range.endDate)}</p>
          <div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">
            <ReportStat label={kind === "cash" ? "Vendas válidas" : "Total em delivery"} value={money(report.totalCents)} />
            <ReportStat label="Pedidos válidos" value={String(report.orderCount)} />
            <ReportStat label="Ticket médio" value={money(report.averageCents)} />
            <ReportStat label={report.kind === "cash" ? "Pedidos cancelados" : "Taxas de entrega"} value={report.kind === "cash" ? String(report.cancelledCount) : money(report.deliveryFeesCents)} />
          </div>

          <div className="mt-5 grid gap-5 lg:grid-cols-2">
            <section className="rounded-lg border bg-card p-4">
              <h3 className="font-bold">Formas de pagamento</h3>
              <div className="mt-3 divide-y">
                {report.payments.filter((payment) => payment.totalCents > 0).map((payment) => (
                  <div key={payment.method} className="flex justify-between gap-3 py-2 text-sm"><span>{paymentLabels[payment.method] ?? payment.method}</span><strong>{money(payment.totalCents)}</strong></div>
                ))}
                {!report.payments.some((payment) => payment.totalCents > 0) && <p className="py-3 text-sm text-muted-foreground">Nenhum pagamento no período.</p>}
              </div>
            </section>

            {report.kind === "cash" ? (
              <section className="rounded-lg border bg-card p-4">
                <h3 className="font-bold">Resumo do caixa</h3>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <span>Balcão</span><strong className="text-right">{money(report.counterCents)}</strong>
                  <span>Cardápio virtual</span><strong className="text-right">{money(report.onlineCents)}</strong>
                  <span>Suprimentos</span><strong className="text-right">{money(report.suppliesCents)}</strong>
                  <span>Sangrias</span><strong className="text-right">{money(report.withdrawalsCents)}</strong>
                  <span>Caixas abertos / fechados</span><strong className="text-right">{report.sessionsOpen} / {report.sessionsClosed}</strong>
                </div>
              </section>
            ) : (
              <section className="rounded-lg border bg-card p-4">
                <h3 className="font-bold">Situação das entregas</h3>
                <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-3 text-sm">
                  <span>Concluídas</span><strong className="text-right">{report.completedCount}</strong>
                  <span>Em andamento</span><strong className="text-right">{report.activeCount}</strong>
                  <span>Canceladas</span><strong className="text-right">{report.cancelledCount}</strong>
                  <span>A caminho agora</span><strong className="text-right">{report.statusCounts.out_for_delivery}</strong>
                </div>
              </section>
            )}
          </div>

          <section className="mt-5 rounded-lg border bg-card p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold">{kind === "delivery" ? "Pedidos delivery do período" : "Pedidos do período"}</h3>
              <span className="text-xs text-muted-foreground">{report.orderCount + report.cancelledCount > report.orders.length ? "100 mais recentes" : `${report.orders.length} pedido(s)`}</span>
            </div>
            <div className="mt-2 divide-y">
              {report.orders.map((order) => (
                <div key={order.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm">
                  <div>
                    <strong>#{String(order.order_number).padStart(4, "0")} · {order.customer_name}</strong>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {new Date(order.created_at).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })} · {statusLabels[order.status] ?? order.status}
                      {kind === "cash" ? ` · ${order.fulfillment_type === "delivery" ? "Delivery" : "Retirada"} · ${order.order_source === "counter" ? "Balcão" : "Cardápio virtual"}` : ""}
                    </p>
                  </div>
                  <strong>{money(order.total_cents)}</strong>
                </div>
              ))}
              {!report.orders.length && <p className="py-8 text-center text-sm text-muted-foreground">Nenhum pedido neste período.</p>}
            </div>
          </section>
        </div>
      )}
    </section>
  );
}

function ReportStat({ label, value }: { label: string; value: string }) {
  return <article className="rounded-lg border bg-card p-4"><p className="text-xs font-bold uppercase text-muted-foreground">{label}</p><strong className="mt-2 block break-words text-xl">{value}</strong></article>;
}
