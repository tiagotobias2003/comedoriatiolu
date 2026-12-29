import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { employeeAccess } from './access';
import { getReportRange } from './report-rules';
import type { OrderReportEntry } from './orders-report';
const input = z.object({ period:z.enum(['daily','weekly','monthly','custom']), startDate:z.string().max(10).optional(), endDate:z.string().max(10).optional(), offset:z.number().int().min(0).default(0), rangeStart:z.string().datetime().optional(), rangeEnd:z.string().datetime().optional() });
export const getOrdersReport = createServerFn({ method:'GET' })
  .middleware([requireSupabaseAuth]).inputValidator(d=>input.parse(d))
  .handler(async({data,context})=>{
    await employeeAccess(context,'orders');
    const range = getReportRange(data.period,data.startDate,data.endDate);
    // Freeze the export range across page requests, including a midnight boundary.
    if(data.rangeStart && data.rangeEnd){
      const span = Date.parse(data.rangeEnd)-Date.parse(data.rangeStart);
      if(span<=0 || span>366*86400000) throw new Error('Período inválido.');
      range.start=data.rangeStart;range.end=data.rangeEnd;
      range.startDate=new Date(Date.parse(data.rangeStart)-3*3600000).toISOString().slice(0,10);
      range.endDate=new Date(Date.parse(data.rangeEnd)-3*3600000-1).toISOString().slice(0,10);
    }
    const summaryResult = await context.supabase.rpc('order_period_summary',{_start:range.start,_end:range.end});
    const summary=summaryResult.data?.[0];
    if(summaryResult.error || !summary) throw new Error('Não foi possível carregar o resumo dos pedidos.');
    const orders:OrderReportEntry[]=[];
    while(orders.length<50){
      const from=data.offset+orders.length;
      const result=await context.supabase.from('orders').select('id,order_number,customer_name,customer_phone,created_at,status,order_source,fulfillment_type,address,address_number,address_complement,notes,table_label,payment_method,subtotal_cents,delivery_fee_cents,discount_cents,total_cents,coupon_code,promotion_name,delivery_neighborhoods(name),order_items(item_name,quantity,unit_price_cents,notes,selections),order_payments(payment_method,amount_cents)')
        .gte('created_at',range.start).lt('created_at',range.end).order('created_at',{ascending:false}).order('id',{ascending:false}).range(from,from+49-orders.length);
      if(result.error)throw new Error('Não foi possível carregar os pedidos do período.');
      if(!result.data?.length)break;
      orders.push(...result.data);
    }
    return { orders,summary,range,nextOffset:data.offset+orders.length,hasMore:data.offset+orders.length<Number(summary.all_count) };
  });
