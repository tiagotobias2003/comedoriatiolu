export type ConvenioReceiptEntry = {
  orderNumber: number;
  createdAt: string;
  amountCents: number;
  status: string;
  items: { item_name: string; quantity: number }[];
};

export type ConvenioReceiptData = {
  employeeName: string;
  startDate: string;
  endDate: string;
  entries: ConvenioReceiptEntry[];
  pendingCents: number;
};

const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);
const dateLabel = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString('pt-BR');
const dateTimeLabel = (value: string) => new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Maceio' });

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character] ?? character);
}

/** Recibo independente do painel, pronto para impressão em folha A4. */
export function convenioReceiptHtml(data: ConvenioReceiptData) {
  const rows = data.entries.map((entry) => `<tr>
    <td>${escapeHtml(dateTimeLabel(entry.createdAt))}</td>
    <td>#${String(entry.orderNumber).padStart(4, '0')}</td>
    <td>${escapeHtml(entry.items.map((item) => `${item.quantity}× ${item.item_name}`).join(', ') || 'Consumo do pedido')}</td>
    <td class="money">${money(entry.amountCents)}</td>
    <td>${entry.status === 'pending' ? 'Pendente' : 'Descontado'}</td>
  </tr>`).join('');
  const empty = '<tr><td colspan="5" class="empty">Nenhum consumo neste período.</td></tr>';
  return `<!doctype html>
<html lang="pt-BR"><head><meta charset="UTF-8"><title>Recibo de consumo · Convênio</title>
<style>
  @page { size: A4; margin: 15mm; }
  * { box-sizing: border-box; }
  body { margin: 0; color: #171717; font: 12px/1.45 Arial, sans-serif; }
  header { border-bottom: 2px solid #171717; padding-bottom: 14px; margin-bottom: 18px; }
  h1 { margin: 4px 0 12px; font-size: 24px; }
  h2 { margin: 0; font-size: 13px; text-transform: uppercase; letter-spacing: .08em; }
  p { margin: 4px 0; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border-bottom: 1px solid #d4d4d4; padding: 9px 7px; text-align: left; vertical-align: top; }
  th { font-size: 11px; text-transform: uppercase; }
  td.money, th.money { text-align: right; white-space: nowrap; }
  .empty { padding: 28px; text-align: center; color: #666; }
  .total { display: flex; justify-content: space-between; border-top: 2px solid #171717; margin-top: 18px; padding-top: 12px; font-size: 18px; font-weight: bold; }
  .note { margin-top: 12px; color: #555; }
  .signatures { display: grid; grid-template-columns: 1fr 1fr; gap: 50px; margin-top: 85px; text-align: center; }
  .signature { border-top: 1px solid #171717; padding-top: 7px; }
</style></head><body>
<header><h2>Comedoria do Tio Lú</h2><h1>Recibo de consumo · Convênio</h1>
<p><strong>Colaborador:</strong> ${escapeHtml(data.employeeName)}</p>
<p><strong>Período:</strong> ${dateLabel(data.startDate)} a ${dateLabel(data.endDate)}</p></header>
<table><thead><tr><th>Data</th><th>Pedido</th><th>Itens</th><th class="money">Valor</th><th>Situação</th></tr></thead>
<tbody>${rows || empty}</tbody></table>
<div class="total"><span>Total pendente no período</span><span>${money(data.pendingCents)}</span></div>
<p class="note">Os valores marcados como descontados permanecem no histórico e não entram novamente no total pendente.</p>
<div class="signatures"><div class="signature">Assinatura do colaborador</div><div class="signature">Assinatura do responsável</div></div>
</body></html>`;
}

export function printConvenioReceipt(data: ConvenioReceiptData) {
  const popup = window.open('', '_blank', 'width=900,height=700');
  if (!popup) throw new Error('O navegador bloqueou a janela de impressão. Permita novas janelas e tente novamente.');
  popup.document.write(convenioReceiptHtml(data));
  popup.document.close();
  popup.focus();
  popup.print();
}
