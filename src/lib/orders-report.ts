import type { Json } from '@/integrations/supabase/types';
import type { ReportRange } from './report-rules';
export type OrderReportEntry = {
  id: string; order_number: number; customer_name: string; customer_phone: string;
  created_at: string; status: string; order_source: string; fulfillment_type: string;
  address: string | null; address_number: string | null; address_complement: string | null;
  notes: string; table_label: string | null; payment_method: string;
  subtotal_cents: number; delivery_fee_cents: number; discount_cents: number; total_cents: number;
  coupon_code: string | null; promotion_name: string | null;
  delivery_neighborhoods: { name: string } | null;
  order_items: { item_name: string; quantity: number; unit_price_cents: number; notes: string; selections: Json }[];
  order_payments: { payment_method: string; amount_cents: number }[];
};
export type OrderReportSummary = { all_count: number; valid_count: number; cancelled_count: number; total_cents: number; average_cents: number; counter_cents: number; online_cents: number };
export const orderStatusLabels: Record<string,string> = { received:'Recebido', confirmed:'Confirmado', preparing:'Em preparo', ready:'Pronto', out_for_delivery:'Saiu para entrega', completed:'Concluído', cancelled:'Cancelado' };
export const orderPaymentLabels: Record<string,string> = { cash:'Dinheiro', pix:'Pix', debit_card:'Débito', credit_card:'Crédito', digital_wallet:'Carteira digital', convenio:'Convênio' };
export const orderMoney = (cents:number) => new Intl.NumberFormat('pt-BR',{ style:'currency',currency:'BRL' }).format(cents/100);
export const orderDateTime = (value:string) => new Date(value).toLocaleString('pt-BR',{ dateStyle:'short',timeStyle:'short',timeZone:'America/Maceio' });
export const orderAddress = (order:OrderReportEntry) => [order.address,order.address_number,order.address_complement,order.delivery_neighborhoods?.name].filter(Boolean).join(', ');
export function selectionDescription(value:unknown):string {
  if (!Array.isArray(value)) return '';
  return value.flatMap((entry:unknown) => {
    if (!entry || typeof entry !== 'object' || !('name' in entry) || typeof entry.name !== 'string') return [];
    const quantity = 'quantity' in entry && typeof entry.quantity === 'number' ? `${entry.quantity}× ` : '';
    return [`${quantity}${entry.name}`];
  }).join(', ');
}
const escapeHtml = (value:string) => value.replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c] ?? c));
export function ordersReportHtml(orders:OrderReportEntry[],summary:OrderReportSummary,range:ReportRange) {
  const text = (value:string|null) => escapeHtml(value ?? '');
  return `<!doctype html><html lang="pt-BR"><head><meta charset="UTF-8"><title>Relatório de pedidos — Comedoria do Tio Lú</title><style>
  @page{size:A4;margin:14mm}body{font:12px/1.5 Arial,sans-serif;color:#171717}h1{font-size:24px}h2{font-size:16px}header{border-bottom:2px solid;padding-bottom:12px}article{border-bottom:1px solid #aaa;padding:12px 0;break-inside:avoid;overflow-wrap:anywhere}ul{padding-left:20px}p{margin:4px 0}.summary{padding:12px 0}.muted{color:#555}
  </style></head><body><header><h1>Comedoria do Tio Lú · Pedidos</h1><p>Período: ${text(range.startDate)} a ${text(range.endDate)} · horário de Maceió</p></header>
  <div class="summary"><strong>${summary.all_count} pedidos · ${summary.cancelled_count} cancelados</strong><p>Total sem cancelados: ${orderMoney(summary.total_cents)} · Ticket médio: ${orderMoney(summary.average_cents)}</p><p>Balcão: ${orderMoney(summary.counter_cents)} · Online: ${orderMoney(summary.online_cents)}</p><p class="muted">Cancelados constam no histórico, mas não entram nos valores do resumo.</p></div>
  ${orders.map(o => `<article><h2>#${String(o.order_number).padStart(4,'0')} · ${text(o.customer_name)} · ${text(orderStatusLabels[o.status] ?? o.status)}</h2><p>${orderDateTime(o.created_at)} · ${o.order_source==='counter'?'Balcão':'Online'} · ${o.fulfillment_type==='delivery'?'Entrega':'Retirada'} ${text(o.table_label)}</p><p>WhatsApp: ${text(o.customer_phone)||'Não informado'}</p>${orderAddress(o)?`<p>Endereço: ${text(orderAddress(o))}</p>`:''}<ul>${o.order_items.map(i=>`<li>${i.quantity}× ${text(i.item_name)} · ${orderMoney(i.unit_price_cents*i.quantity)}${selectionDescription(i.selections)?`<br>${text(selectionDescription(i.selections))}`:''}${i.notes?`<br>Observação: ${text(i.notes)}`:''}</li>`).join('')}</ul>${o.notes?`<p>Observações: ${text(o.notes)}</p>`:''}<p>Pagamento: ${o.order_payments.length?o.order_payments.map(p=>`${text(orderPaymentLabels[p.payment_method]??p.payment_method)} ${orderMoney(p.amount_cents)}`).join(' + '):text(orderPaymentLabels[o.payment_method]??o.payment_method)}</p>${o.coupon_code?`<p>Cupom: ${text(o.coupon_code)} · ${text(o.promotion_name)}</p>`:''}<p>Subtotal: ${orderMoney(o.subtotal_cents)} · Entrega: ${orderMoney(o.delivery_fee_cents)} · Desconto: ${orderMoney(o.discount_cents)}</p><p><strong>Total: ${orderMoney(o.total_cents)}</strong></p></article>`).join('') || '<p>Nenhum pedido neste período.</p>'}</body></html>`;
}
