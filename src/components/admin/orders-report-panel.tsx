import { useState } from 'react';
import { getRouteApi } from '@tanstack/react-router';
import { useMutation,useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Printer,RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { getOrdersReport } from '@/lib/orders-report.functions';
import { reportPeriods,type ReportPeriod } from '@/lib/report-rules';
import { orderAddress,orderDateTime,orderMoney,orderPaymentLabels,orderStatusLabels,selectionDescription,ordersReportHtml,type OrderReportEntry } from '@/lib/orders-report';
const route=getRouteApi('/_authenticated/dashboard');
const periodLabels:Record<ReportPeriod,string>={daily:'Diário',weekly:'Semanal',monthly:'Mensal',custom:'Personalizado'};
const today=()=>new Intl.DateTimeFormat('en-CA',{timeZone:'America/Maceio',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date());
export function OrdersReportPanel(){
  const search=route.useSearch(),navigate=route.useNavigate(),load=useServerFn(getOrdersReport);
  const period=reportPeriods.includes(search.orderPeriod as ReportPeriod)?search.orderPeriod as ReportPeriod:'daily';
  const startDate=search.orderStart??today(),endDate=search.orderEnd??today(),offset=Math.max(0,Math.floor(search.orderOffset??0));
  const [printError,setPrintError]=useState('');
  const valid=period!=='custom'||Boolean(startDate&&endDate&&endDate>=startDate);
  const params={period,...(period==='custom'?{startDate,endDate}:{})};
  const query=useQuery({queryKey:['orders-report',period,startDate,endDate,offset],queryFn:()=>load({data:{...params,offset}}),enabled:valid,refetchInterval:30000});
  const report=query.data;
  const printing=useMutation({mutationFn:async(popup:Window)=>{
    const first=await load({data:{...params,offset:0}});
    const orders:OrderReportEntry[]=[...first.orders];
    let batch=first;
    while(batch.hasMore){
      batch=await load({data:{...params,offset:batch.nextOffset,rangeStart:first.range.start,rangeEnd:first.range.end}});
      if(!batch.orders.length)throw new Error('A lista mudou durante a impressão. Atualize e tente novamente.');
      orders.push(...batch.orders);
    }
    if(popup.closed)throw new Error('A janela de impressão foi fechada. Tente novamente.');
    popup.document.open();popup.document.write(ordersReportHtml(orders,first.summary,first.range));popup.document.close();popup.focus();popup.print();
  },onError:(error,popup)=>{popup.close();setPrintError(error.message);}});
  const changePeriod=(value:ReportPeriod)=>void navigate({search:prev=>({...prev,orderPeriod:value,orderOffset:0})});
  return <section className="glass-panel mt-4 rounded-lg p-4 sm:p-5" aria-label="Consulta de pedidos">
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3 sm:flex sm:items-center sm:justify-between"><div className="min-w-0"><h2 className="text-2xl font-bold">Pedidos</h2><p className="mt-1 text-sm text-muted-foreground">Todos os pedidos do período, incluindo cancelados · horário de Maceió.</p></div><Button aria-label="Atualizar pedidos" size="icon" variant="outline" disabled={query.isFetching||!valid} onClick={()=>void query.refetch()}><RefreshCw/></Button></div>
    <div role="group" aria-label="Período dos pedidos" className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">{reportPeriods.map(value=><Button key={value} variant={value===period?'pos':'outline'} aria-pressed={value===period} onClick={()=>changePeriod(value)}>{periodLabels[value]}</Button>)}</div>
    {period==='custom'&&<div className="mt-4 grid gap-3 sm:grid-cols-2"><div><Label htmlFor="orders-start">Data inicial</Label><Input id="orders-start" className="mt-2" type="date" value={startDate} onChange={e=>void navigate({search:prev=>({...prev,orderStart:e.target.value,orderOffset:0})})}/></div><div><Label htmlFor="orders-end">Data final</Label><Input id="orders-end" className="mt-2" type="date" value={endDate} onChange={e=>void navigate({search:prev=>({...prev,orderEnd:e.target.value,orderOffset:0})})}/></div></div>}
    {!valid&&<p role="alert" className="mt-3 text-destructive">Informe um período válido, com a data final igual ou posterior à inicial.</p>}
    {query.isPending&&valid&&<p className="py-8 text-center">Carregando pedidos...</p>}
    {query.error&&<p role="alert" className="mt-3 text-destructive">{query.error.message}</p>}
    {report&&<><p className="mt-4 text-sm font-bold text-primary">Período: {report.range.startDate.split('-').reverse().join('/')} — {report.range.endDate.split('-').reverse().join('/')}</p><div className="mt-3 grid grid-cols-2 gap-3 lg:grid-cols-4">{[['Todos os pedidos',String(report.summary.all_count)],['Cancelados',String(report.summary.cancelled_count)],['Total sem cancelados',orderMoney(report.summary.total_cents)],['Ticket médio',orderMoney(report.summary.average_cents)]].map(([label,value])=><div key={label} className="rounded-lg border bg-card p-3"><p className="text-xs text-muted-foreground">{label}</p><strong className="mt-1 block text-xl">{value}</strong></div>)}</div><p className="mt-3 text-sm">Balcão: <strong>{orderMoney(report.summary.counter_cents)}</strong> · Online: <strong>{orderMoney(report.summary.online_cents)}</strong></p>
    <Button className="mt-4" variant="outline" disabled={printing.isPending||query.isFetching||!valid} onClick={()=>{setPrintError('');const popup=window.open('','_blank','width=900,height=700');if(!popup){setPrintError('Permita novas janelas no navegador para imprimir.');return;}popup.document.write('<html lang="pt-BR"><head><title>Preparando relatório de pedidos</title></head><body><p>Preparando todos os pedidos do período...</p></body></html>');popup.document.close();printing.mutate(popup);}}><Printer/>{printing.isPending?'Preparando impressão...':'Imprimir / Salvar em PDF'}</Button><p className="mt-2 text-xs text-muted-foreground">A4 · inclui todos os pedidos do período, não apenas esta página. Escolha “Salvar como PDF” na impressão.</p>
    {printError&&<p role="alert" className="mt-3 text-destructive">{printError}</p>}
    <div className="mt-5 space-y-3">{report.orders.map(order=><article key={order.id} className="rounded-lg border bg-card p-4"><div className="grid grid-cols-[minmax(0,1fr)_auto] gap-3"><div className="min-w-0"><h3 className="break-words font-bold">#{String(order.order_number).padStart(4,'0')} · {order.customer_name}</h3><p className="mt-1 text-xs text-muted-foreground">{orderDateTime(order.created_at)} · {order.order_source==='counter'?'Balcão':'Online'} · {order.fulfillment_type==='delivery'?'Entrega':'Retirada'}</p></div><span className={`self-start rounded-md px-2 py-1 text-xs font-bold ${order.status==='cancelled'?'bg-destructive/10 text-destructive':'bg-secondary text-secondary-foreground'}`}>{orderStatusLabels[order.status]??order.status}</span></div>
    <div className="mt-3 space-y-1 break-words text-sm"><p>WhatsApp: {order.customer_phone||'Não informado'}</p>{order.table_label&&<p>Mesa: {order.table_label}</p>}{orderAddress(order)&&<p>Endereço: {orderAddress(order)}</p>}</div>
    <ul className="mt-3 divide-y border-y">{order.order_items.map((item,index)=><li key={index} className="py-2 text-sm"><div className="flex justify-between gap-3"><span className="min-w-0 break-words">{item.quantity}× {item.item_name}</span><strong className="shrink-0">{orderMoney(item.quantity*item.unit_price_cents)}</strong></div>{selectionDescription(item.selections)&&<p className="mt-1 break-words text-xs text-muted-foreground">{selectionDescription(item.selections)}</p>}{item.notes&&<p className="mt-1 break-words text-xs">Observação: {item.notes}</p>}</li>)}</ul>
    {order.notes&&<p className="mt-2 break-words text-sm">Observações: {order.notes}</p>}<p className="mt-3 text-sm">Pagamento: {order.order_payments.length?order.order_payments.map(p=>`${orderPaymentLabels[p.payment_method]??p.payment_method}: ${orderMoney(p.amount_cents)}`).join(' + '):orderPaymentLabels[order.payment_method]??order.payment_method}</p>{order.coupon_code&&<p className="mt-2 text-sm text-primary">Cupom: {order.coupon_code} · {order.promotion_name}</p>}<p className="mt-2 text-xs text-muted-foreground">Subtotal {orderMoney(order.subtotal_cents)} · Entrega {orderMoney(order.delivery_fee_cents)} · Desconto {orderMoney(order.discount_cents)}</p><p className="mt-2 text-right font-bold">Total {orderMoney(order.total_cents)}</p></article>)}</div>
    {!report.orders.length&&<p className="py-8 text-center text-muted-foreground">Nenhum pedido neste período.</p>}<div className="mt-4 flex flex-wrap items-center justify-between gap-2"><span className="text-xs text-muted-foreground">{report.orders.length?`${offset+1}–${report.nextOffset} de ${report.summary.all_count} pedidos`:'0 pedidos'}</span><div className="flex gap-2"><Button variant="outline" disabled={!offset||query.isFetching} onClick={()=>void navigate({search:prev=>({...prev,orderOffset:Math.max(0,offset-50)})})}>Anterior</Button><Button variant="outline" disabled={!report.hasMore||query.isFetching} onClick={()=>void navigate({search:prev=>({...prev,orderOffset:report.nextOffset})})}>Próxima</Button></div></div></>}
  </section>;
}
