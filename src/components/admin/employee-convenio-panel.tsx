import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CalendarDays, Check, FileText, Printer, WalletCards } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { closeEmployeeConvenioPeriod, getEmployeeConvenioDetails, getEmployeeConvenioSummary } from '@/lib/convenio.functions';
import { printConvenioReceipt } from '@/lib/convenio-receipt';

const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const roleLabels: Record<string, string> = { admin: 'Administrador', gerente: 'Gerente', caixa: 'Caixa', entregador: 'Entregador' };

function todayInput() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}
function monthStartInput() { return `${todayInput().slice(0, 8)}01`; }
function dateLabel(value: string) { return new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR'); }
function dateTimeLabel(value: string) { return new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Maceio' }); }

export function EmployeeConvenioPanel() {
  const client = useQueryClient();
  const loadSummary = useServerFn(getEmployeeConvenioSummary);
  const loadDetails = useServerFn(getEmployeeConvenioDetails);
  const closePeriod = useServerFn(closeEmployeeConvenioPeriod);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [startDate, setStartDate] = useState(monthStartInput());
  const [endDate, setEndDate] = useState(todayInput());
  const [closedNotice, setClosedNotice] = useState(false);
  const [printError, setPrintError] = useState<string | null>(null);
  const summary = useQuery({ queryKey: ['employee-convenios'], queryFn: () => loadSummary() });
  const details = useQuery({
    queryKey: ['employee-convenio', selectedId, startDate, endDate],
    enabled: selectedId !== null,
    queryFn: () => {
      if (!selectedId) throw new Error('Selecione um colaborador.');
      return loadDetails({ data: { employeeId: selectedId, startDate, endDate } });
    },
  });
  const closeMutation = useMutation({
    mutationFn: closePeriod,
    onSuccess: () => {
      setClosedNotice(true);
      client.invalidateQueries({ queryKey: ['employee-convenios'] });
      client.invalidateQueries({ queryKey: ['employee-convenio'] });
    },
  });
  const detail = details.data;
  const pendingCents = detail?.entries.filter((entry) => entry.status === 'pending').reduce((sum, entry) => sum + entry.amountCents, 0) ?? 0;

  function openEmployee(id: string) {
    setSelectedId(id);
    setClosedNotice(false);
    setPrintError(null);
    closeMutation.reset();
  }

  function printReceipt() {
    if (!detail) return;
    try {
      printConvenioReceipt({ employeeName: detail.employee.name, startDate, endDate, entries: detail.entries, pendingCents });
      setPrintError(null);
    } catch (error) {
      setPrintError(error instanceof Error ? error.message : 'Não foi possível abrir a impressão.');
    }
  }

  return <section className="mt-8 rounded-lg border bg-card p-5" aria-labelledby="convenio-title">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h3 id="convenio-title" className="flex items-center gap-2 text-xl font-bold"><WalletCards />Convênio dos colaboradores</h3><p className="mt-1 text-sm text-muted-foreground">Consumos registrados no Balcão para conferência e desconto posterior.</p></div>
      <Button variant="outline" size="sm" onClick={() => void summary.refetch()} disabled={summary.isFetching}>Atualizar</Button>
    </div>
    {summary.isPending && <p className="py-6 text-sm text-muted-foreground">Carregando consumos...</p>}
    {summary.error && <p role="alert" className="mt-4 text-sm font-bold text-destructive">{summary.error.message}</p>}
    {summary.data && <div className="mt-4 divide-y">
      {summary.data.map((employee) => <div key={employee.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
        <div><strong>{employee.name}</strong><p className="text-sm text-muted-foreground">{employee.role ? roleLabels[employee.role] ?? employee.role : 'Ex-colaborador'} · {employee.status === 'removed' ? 'Acesso removido' : employee.status === 'approved' ? 'Aprovado' : 'Bloqueado'}</p></div>
        <div className="flex items-center gap-3"><div className="text-right"><strong>{money(employee.pendingCents)}</strong><p className="text-xs text-muted-foreground">pendente</p></div><Button variant="outline" size="sm" onClick={() => openEmployee(employee.id)}><FileText />Ver consumo</Button></div>
      </div>)}
      {!summary.data.length && <p className="py-6 text-sm text-muted-foreground">Nenhum colaborador ou consumo pendente registrado.</p>}
    </div>}

    <Dialog open={selectedId !== null} onOpenChange={(open) => { if (!open) setSelectedId(null); }}>
      <DialogContent className="max-h-[92dvh] max-w-4xl overflow-y-auto">
        <DialogHeader><DialogTitle>Consumo do colaborador</DialogTitle><DialogDescription>Confira os lançamentos e imprima o recibo do período selecionado.</DialogDescription></DialogHeader>
        {detail && <div className="convenio-receipt rounded-lg border bg-card p-4 text-foreground">
          <div className="border-b pb-4"><p className="text-sm font-bold uppercase tracking-wide">Comedoria do Tio Lú</p><h3 className="mt-1 text-2xl font-bold">Recibo de consumo · Convênio</h3><p className="mt-2"><strong>Colaborador:</strong> {detail.employee.name}</p><p><strong>Período:</strong> {dateLabel(startDate)} a {dateLabel(endDate)}</p></div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 no-print">
            <div><Label htmlFor="convenio-start">Data inicial</Label><Input id="convenio-start" type="date" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} /></div>
            <div><Label htmlFor="convenio-end">Data final</Label><Input id="convenio-end" type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} /></div>
          </div>
          {details.isPending && <p className="py-6 text-sm text-muted-foreground">Carregando extrato...</p>}
          {details.error && <p role="alert" className="mt-4 text-sm font-bold text-destructive">{details.error.message}</p>}
          {detail && <>
            <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[560px] border-collapse text-sm"><thead><tr className="border-b text-left"><th className="py-2 pr-3">Data</th><th className="py-2 pr-3">Pedido</th><th className="py-2 pr-3">Itens</th><th className="py-2 pr-3 text-right">Valor</th><th className="py-2 text-right">Situação</th></tr></thead><tbody>
              {detail.entries.map((entry) => <tr key={entry.id} className="border-b align-top"><td className="py-3 pr-3 whitespace-nowrap">{dateTimeLabel(entry.createdAt)}</td><td className="py-3 pr-3">#{String(entry.orderNumber).padStart(4, '0')}</td><td className="py-3 pr-3">{entry.items.map((item) => `${item.quantity}× ${item.item_name}`).join(', ') || 'Consumo do pedido'}</td><td className="py-3 pr-3 text-right whitespace-nowrap">{money(entry.amountCents)}</td><td className="py-3 text-right whitespace-nowrap">{entry.status === 'pending' ? 'Pendente' : 'Descontado'}</td></tr>)}
              {!detail.entries.length && <tr><td colSpan={5} className="py-6 text-center text-muted-foreground">Nenhum consumo neste período.</td></tr>}
            </tbody></table></div>
            <div className="mt-4 flex justify-between border-t pt-4 text-lg font-bold"><span>Total pendente no período</span><span>{money(pendingCents)}</span></div>
            <p className="mt-2 text-sm text-muted-foreground">Os valores marcados como descontados permanecem no histórico e não entram novamente no total pendente.</p>
            {detail.settlements.length > 0 && <div className="mt-5 border-t pt-4"><h4 className="font-bold">Fechamentos anteriores</h4>{detail.settlements.map((settlement) => <p key={settlement.id} className="mt-2 text-sm">{dateLabel(settlement.period_start)} a {dateLabel(settlement.period_end)} · {money(settlement.total_cents)} · Descontado</p>)}</div>}
            <div className="mt-8 grid gap-8 border-t pt-8 text-sm sm:grid-cols-2"><div className="border-t pt-2 text-center">Assinatura do colaborador</div><div className="border-t pt-2 text-center">Assinatura do responsável</div></div>
          </>}
        </div>}
        {printError && <p role="alert" className="text-sm font-bold text-destructive">{printError}</p>}
        {closedNotice && <p role="status" className="text-sm font-bold text-primary">Período marcado como descontado.</p>}
        {closeMutation.error && <p role="alert" className="text-sm font-bold text-destructive">{closeMutation.error.message}</p>}
        <DialogFooter className="no-print">
          <Button type="button" variant="outline" onClick={() => setSelectedId(null)}>Fechar</Button>
          <Button type="button" variant="outline" disabled={!detail || !pendingCents || closeMutation.isPending} onClick={() => { if (!detail || !pendingCents) return; if (window.confirm('Confirmar o desconto dos consumos pendentes deste período?')) closeMutation.mutate({ data: { employeeId: detail.employee.id, startDate, endDate } }); }}><Check />{closeMutation.isPending ? 'Fechando...' : 'Marcar como descontado'}</Button>
          <Button type="button" onClick={printReceipt} disabled={!detail}><Printer />Imprimir recibo</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  </section>;
}
