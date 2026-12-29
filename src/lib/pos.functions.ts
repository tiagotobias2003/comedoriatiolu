import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { activeKitchenStatuses, canAdvanceKitchenOrder, sortKitchenOrders } from "@/lib/kitchen-rules";
import { extraFitsCategory } from "@/lib/extra-rules";
import { convenioAssignmentsValid } from "@/lib/convenio-rules";
import { counterDiscountCents, counterDiscountSchema } from "@/lib/counter-discount";

import { employeeAccess } from "@/lib/access";

const paymentMethod=z.enum(["pix","cash","debit_card","credit_card","digital_wallet","convenio"]);
const salePayment=z.object({method:paymentMethod,amountCents:z.number().int().positive(),employeeId:z.string().uuid().nullable().optional()});
const saleItem=z.object({menuItemId:z.string().uuid(),quantity:z.number().int().min(1).max(20),selectionIds:z.array(z.string().uuid()).max(100),extras:z.array(z.object({id:z.string().uuid(),quantity:z.number().int().min(1).max(5)})).max(20),notes:z.string().trim().max(240).default("")});
const kitchenStatus=z.enum(["received","confirmed","preparing","ready","out_for_delivery","completed","cancelled"]);

const counterSaleSchema=z.object({
  sessionId:z.string().uuid(),
  customerName:z.string().trim().max(100),
  customerPhone:z.string().trim().max(24),
  notes:z.string().trim().max(400),
  items:z.array(saleItem).min(1).max(40),
  payments:z.array(salePayment).max(5),
  couponCode:z.string().trim().toUpperCase().max(50).nullable().default(null),
  manualDiscount:counterDiscountSchema.nullable().default(null),
  clientSaleId:z.string().uuid().optional(),
  offlineCreatedAt:z.string().datetime().optional(),
}).superRefine((value,ctx)=>{
  if(value.couponCode&&value.manualDiscount&&value.manualDiscount.value>0)ctx.addIssue({code:z.ZodIssueCode.custom,message:"Use um cupom ou um desconto manual, não os dois."});
  if(value.couponCode&&(value.customerName.trim().length<2||value.customerPhone.replace(/\D/g,"").length<10))ctx.addIssue({code:z.ZodIssueCode.custom,message:"Informe o nome e o WhatsApp cadastrados para usar o cupom."});
});

/** Venda feita sem internet mantém o horário real, limitado às últimas 48 h. */
function offlineTime(value?:string){if(!value)return {};const t=new Date(value).getTime(),now=Date.now();return t<=now&&now-t<48*3600*1000?{created_at:new Date(t).toISOString()}:{};}

async function requireStaff(context:{supabase:any;userId:string}){
  const access=await employeeAccess(context,'counter');
  return {isManager:access.role==='admin'||access.role==='gerente',unitId:access.unit_id,isAdmin:access.role==='admin'};
}

export const getPosData=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  const access=await requireStaff(context);
  const [items,options,extras,sessionResult,todayOrders]=await Promise.all([
    context.supabase.from("menu_items").select("id,slug,name,description,image_url,category,price_cents,available,display_order").eq("available",true).order("display_order"),
    context.supabase.from("menu_options").select("id,name,option_group,price_cents,available,display_order").eq("available",true).order("display_order"),
    context.supabase.from("sandwich_extras").select("id,name,price_cents,available,display_order,applies_to").eq("available",true).order("display_order"),
    context.supabase.from("cash_sessions").select("*").eq("operator_id",context.userId).eq("status","open").maybeSingle(),
    context.supabase.from("orders").select("id,order_number,customer_name,total_cents,status,order_source,created_at").gte("created_at",new Date(new Date().setHours(0,0,0,0)).toISOString()).neq("status","cancelled").order("created_at",{ascending:false}).limit(30),
  ]);
  const error=items.error??options.error??extras.error??sessionResult.error??todayOrders.error;if(error)throw new Error("Não foi possível carregar o PDV.");
  const session=sessionResult.data;
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  const employeeAccess=await supabaseAdmin.from("employee_access").select("user_id,role,job_title").eq("status","approved").order("user_id");
  if(employeeAccess.error)throw new Error("Não foi possível carregar os colaboradores do Convênio.");
  const employeeIds=(employeeAccess.data??[]).map((row)=>row.user_id);
  const people=employeeIds.length?await supabaseAdmin.from("profiles").select("id,display_name").in("id",employeeIds):{data:[],error:null};
  if(people.error)throw new Error("Não foi possível carregar os nomes dos colaboradores.");
  const employees=(employeeAccess.data??[]).map((row)=>({id:row.user_id,name:people.data?.find((person)=>person.id===row.user_id)?.display_name??"Colaborador",role:row.role,jobTitle:row.job_title}));
  let movements:any[]=[];let payments:any[]=[];
  if(session){const [movementResult,paymentResult]=await Promise.all([context.supabase.from("cash_movements").select("*").eq("cash_session_id",session.id).order("created_at",{ascending:false}),context.supabase.from("order_payments").select("*").eq("cash_session_id",session.id)]);if(movementResult.error||paymentResult.error)throw new Error("Não foi possível conferir o caixa.");movements=movementResult.data??[];payments=paymentResult.data??[]}
  return {items:items.data??[],options:options.data??[],extras:extras.data??[],session,movements,payments,orders:todayOrders.data??[],employees,isManager:access.isManager,isAdmin:access.isAdmin};
});

export const getKitchenOrders=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  await employeeAccess(context,'orders');
  const {data,error}=await context.supabase.from("orders")
    .select("id,order_number,customer_name,fulfillment_type,order_source,status,notes,created_at,order_items(id,item_name,quantity,selections,notes)")
    .in("status",[...activeKitchenStatuses])
    .order("created_at",{ascending:true})
    .order("order_number",{ascending:true});
  if(error)throw new Error("Não foi possível carregar a fila da cozinha.");
  const localDate=new Date(Date.now()-3*60*60*1000).toISOString().slice(0,10);
  const startOfDay=`${localDate}T00:00:00-03:00`;
  const prepared:{created_at:string;ready_at:string|null}[]=[];
  for(let offset=0;;offset+=1000){
    const result=await context.supabase.from("orders").select("created_at,ready_at")
      .gte("ready_at",startOfDay).neq("status","cancelled").order("ready_at").order("id").range(offset,offset+999);
    if(result.error)throw new Error("Não foi possível carregar os tempos da cozinha.");
    const page=result.data??[];
    prepared.push(...page);
    if(page.length<1000)break;
  }
  return {orders:sortKitchenOrders(data??[]),prepared};
});

export const updateKitchenOrderStatus=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({id:z.string().uuid(),status:kitchenStatus}).parse(input)).handler(async({data,context})=>{
  await employeeAccess(context,'orders');
  const {data:order,error:readError}=await context.supabase.from("orders").select("id,status,fulfillment_type").eq("id",data.id).maybeSingle();
  if(readError||!order)throw new Error("Pedido não encontrado.");
  if(!canAdvanceKitchenOrder(order.status,data.status,order.fulfillment_type))throw new Error("Este pedido já foi atualizado. Recarregue a fila.");
  const {data:updated,error}=await context.supabase.from("orders").update({status:data.status,updated_at:new Date().toISOString()}).eq("id",data.id).eq("status",order.status).select("id").maybeSingle();
  if(error||!updated)throw new Error("O pedido mudou ou não pôde ser atualizado. Recarregue a fila.");
  return {ok:true};
});

export const openCashSession=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({openingCents:z.number().int().min(0).max(100000000)}).parse(input)).handler(async({data,context})=>{
  const access=await requireStaff(context);const {data:existing}=await context.supabase.from("cash_sessions").select("id").eq("operator_id",context.userId).eq("status","open").maybeSingle();if(existing)throw new Error("Você já possui um caixa aberto.");
  const {error}=await context.supabase.from("cash_sessions").insert({operator_id:context.userId,opening_cents:data.openingCents,unit_id:access.unitId});if(error)throw new Error("Não foi possível abrir o caixa.");return {ok:true};
});

export const addCashMovement=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({sessionId:z.string().uuid(),type:z.enum(["supply","withdrawal"]),amountCents:z.number().int().positive(),reason:z.string().trim().min(2).max(200)}).parse(input)).handler(async({data,context})=>{
  await requireStaff(context);const {data:session}=await context.supabase.from("cash_sessions").select("id,unit_id").eq("id",data.sessionId).eq("operator_id",context.userId).eq("status","open").maybeSingle();if(!session)throw new Error("Caixa aberto não encontrado.");
  const {error}=await context.supabase.from("cash_movements").insert({cash_session_id:data.sessionId,operator_id:context.userId,movement_type:data.type,amount_cents:data.amountCents,reason:data.reason});if(error)throw new Error("Não foi possível registrar a movimentação.");return {ok:true};
});

export const closeCashSession=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({sessionId:z.string().uuid(),countedCents:z.number().int().min(0),notes:z.string().trim().max(400)}).parse(input)).handler(async({data,context})=>{
  await requireStaff(context);const {data:session}=await context.supabase.from("cash_sessions").select("id,unit_id").eq("id",data.sessionId).eq("operator_id",context.userId).eq("status","open").maybeSingle();if(!session)throw new Error("Caixa aberto não encontrado.");
  const {error}=await context.supabase.from("cash_sessions").update({status:"closed",closing_counted_cents:data.countedCents,closing_notes:data.notes,closed_at:new Date().toISOString(),updated_at:new Date().toISOString()}).eq("id",data.sessionId);if(error)throw new Error("Não foi possível fechar o caixa.");return {ok:true};
});

export const createCounterSale=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>counterSaleSchema.parse(input)).handler(async({data,context})=>{
  await requireStaff(context);
  if(!convenioAssignmentsValid(data.payments))throw new Error("Selecione o colaborador em cada pagamento de Convênio e não associe colaboradores a outras formas.");
  const convenioEmployeeIds=[...new Set(data.payments.filter((payment)=>payment.method==="convenio").map((payment)=>payment.employeeId).filter((id):id is string=>Boolean(id)))];
  const {supabaseAdmin}=await import("@/integrations/supabase/client.server");
  if(convenioEmployeeIds.length){
    const approved=await supabaseAdmin.from("employee_access").select("user_id").eq("status","approved").in("user_id",convenioEmployeeIds);
    if(approved.error||(approved.data??[]).length!==convenioEmployeeIds.length)throw new Error("Selecione um colaborador aprovado para o Convênio.");
  }
  if(data.clientSaleId){const {data:existing}=await context.supabase.from("orders").select("order_number,total_cents").eq("client_sale_id",data.clientSaleId).maybeSingle();if(existing)return {orderNumber:existing.order_number,totalCents:existing.total_cents,duplicate:true};}
  const {data:session}=await context.supabase.from("cash_sessions").select("id,unit_id").eq("id",data.sessionId).eq("operator_id",context.userId).eq("status","open").maybeSingle();if(!session)throw new Error("Abra seu caixa antes de vender.");
  const itemIds=[...new Set(data.items.map((item)=>item.menuItemId))],optionIds=[...new Set(data.items.flatMap((item)=>item.selectionIds))],extraIds=[...new Set(data.items.flatMap((item)=>item.extras.map((extra)=>extra.id)))];
  const [itemResult,optionResult,extraResult]=await Promise.all([context.supabase.from("menu_items").select("id,slug,name,category,price_cents,available").in("id",itemIds).eq("available",true),optionIds.length?context.supabase.from("menu_options").select("id,name,option_group,price_cents").in("id",optionIds):Promise.resolve({data:[],error:null}),extraIds.length?context.supabase.from("sandwich_extras").select("id,name,price_cents,applies_to").in("id",extraIds):Promise.resolve({data:[],error:null})]);
  if(itemResult.error||optionResult.error||extraResult.error||(itemResult.data?.length??0)!==itemIds.length)throw new Error("Um item não está mais disponível.");
  const menuMap=new Map((itemResult.data??[]).map((item)=>[item.id,item])),optionMap=new Map((optionResult.data??[]).map((item)=>[item.id,item])),extraMap=new Map((extraResult.data??[]).map((item)=>[item.id,item]));
  const priced=data.items.map((item)=>{const menu=menuMap.get(item.menuItemId);if(!menu)throw new Error("Item indisponível.");const selected=item.selectionIds.map((id)=>optionMap.get(id));const extras=item.extras.map(({id,quantity})=>({extra:extraMap.get(id),quantity}));if(selected.some((value)=>!value)||extras.some(({extra})=>!extra))throw new Error("Uma opção não está mais disponível.");const free=menu.category==="prato"&&menu.slug==="prato-tradicional";if(free&&!selected.length)throw new Error("Escolha ao menos uma opção para o prato.");if(extras.some(({extra})=>!extraFitsCategory(extra?.applies_to??"",menu.category)))throw new Error("Este extra não é permitido neste item.");const unit=menu.price_cents+(free?selected.reduce((sum,value)=>sum+(value?.price_cents??0),0):0)+extras.reduce((sum,{extra,quantity})=>sum+(extra?.price_cents??0)*quantity,0);return {...item,menu,unit,selections:[...selected.map((value)=>({id:value?.id,name:value?.name,price_cents:value?.price_cents,type:"choice"})),...extras.map(({extra,quantity})=>({id:extra?.id,name:extra?.name,price_cents:extra?.price_cents,quantity,type:"extra"}))]}});
  const subtotal=priced.reduce((sum,item)=>sum+item.unit*item.quantity,0);
  let discountCents=0;
  let promotionName:string|null=null;
  if(data.couponCode){
    const digits=data.customerPhone.replace(/\D/g,"");
    const normalizedPhone=digits.length===11?`55${digits}`:digits;
    const quote=await supabaseAdmin.rpc("quote_promotion_coupon",{_code:data.couponCode,_name:data.customerName,_phone:normalizedPhone,_subtotal:subtotal});
    if(quote.error||!quote.data?.[0])throw new Error(quote.error?.message??"Confira o código, nome e WhatsApp do cliente.");
    discountCents=quote.data[0].discount_cents;
    promotionName=quote.data[0].promotion_name;
  }else{
    discountCents=counterDiscountCents(subtotal,data.manualDiscount);
    if(discountCents>0)promotionName="Desconto no balcão";
  }
  const total=subtotal-discountCents;
  const paid=data.payments.reduce((sum,payment)=>sum+payment.amountCents,0);
  if((total===0&&paid!==0)||(total>0&&paid!==total))throw new Error("A soma dos pagamentos deve ser igual ao total da venda.");
  const mainPayment=data.payments[0];
  const {data:order,error:orderError}=await supabaseAdmin.from("orders").insert({customer_name:data.customerName||"Cliente balcão",customer_phone:data.customerPhone,fulfillment_type:"pickup",payment_method:mainPayment?.method??"cash",notes:data.notes,subtotal_cents:subtotal,delivery_fee_cents:0,total_cents:total,discount_cents:discountCents,coupon_code:data.couponCode,promotion_name:promotionName,status:"received",order_source:"counter",operator_id:context.userId,cash_session_id:data.sessionId,unit_id:session.unit_id,client_sale_id:data.clientSaleId??null,...offlineTime(data.offlineCreatedAt)}).select("id,order_number,total_cents").single();
  if(orderError?.code==="23505"&&data.clientSaleId){const {data:existing}=await supabaseAdmin.from("orders").select("order_number,total_cents").eq("client_sale_id",data.clientSaleId).maybeSingle();if(existing)return {orderNumber:existing.order_number,totalCents:existing.total_cents,duplicate:true};}
  if(orderError||!order)throw new Error("Não foi possível registrar a venda.");
  const {error:itemError}=await supabaseAdmin.from("order_items").insert(priced.map((item)=>({order_id:order.id,menu_item_id:item.menu.id,item_name:item.menu.name,quantity:item.quantity,unit_price_cents:item.unit,selections:item.selections as Json[],notes:item.notes})));
  const {error:paymentError}=itemError||!data.payments.length?{error:null}:await supabaseAdmin.from("order_payments").insert(data.payments.map((payment)=>({order_id:order.id,cash_session_id:data.sessionId,payment_method:payment.method,amount_cents:payment.amountCents,convenio_employee_id:payment.method==="convenio"?(payment.employeeId??null):null})));
  if(itemError||paymentError){if(data.couponCode)await supabaseAdmin.from("promotion_coupons").update({redeemed_at:null,order_id:null}).eq("order_id",order.id);await supabaseAdmin.from("orders").delete().eq("id",order.id);throw new Error("Não foi possível concluir a venda.");}
  return {orderNumber:order.order_number,totalCents:order.total_cents,duplicate:false};
});

export const getOrdersForApproval=createServerFn({method:"GET"}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  await employeeAccess(context,'counter');
  const {data,error}=await context.supabase.from("orders")
    .select("id,order_number,created_at,customer_name,customer_phone,fulfillment_type,order_source,payment_method,notes,address,address_number,address_complement,subtotal_cents,delivery_fee_cents,total_cents,discount_cents,coupon_code,promotion_name,change_for_cents,status,delivery_neighborhoods(name),order_items(item_name,quantity,unit_price_cents,notes,selections),order_payments(payment_method,amount_cents)")
    .eq("status","received").order("created_at",{ascending:true}).limit(50);
  if(error)throw new Error("Não foi possível carregar os pedidos para aprovação.");
  return (data??[]).map(({delivery_neighborhoods,order_items,order_payments,...order}:any)=>({...order,neighborhood:delivery_neighborhoods?.name??null,items:order_items??[],payments:order_payments??[]}));
});

export const approveOrder=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({id:z.string().uuid()}).parse(input)).handler(async({data,context})=>{
  await employeeAccess(context,'counter');
  const {data:updated,error}=await context.supabase.from("orders").update({status:"confirmed",updated_at:new Date().toISOString()}).eq("id",data.id).eq("status","received").select("id").maybeSingle();
  if(error||!updated)throw new Error("Este pedido já foi aprovado ou mudou. Recarregue a lista.");
  return {ok:true};
});
