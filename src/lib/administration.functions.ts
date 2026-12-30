import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { employeeAccess } from './access';
import { personContactSchema, newEmployeeSchema, employeeCreationMessage } from './person-contact';
import { employeeJobTitleSchema } from './employee-job-titles';
const unitSchema=z.object({id:z.string().uuid().optional(),name:z.string().trim().min(2).max(100),neighborhood:z.string().trim().min(2).max(100),address:z.string().trim().max(240),phone:z.string().trim().max(24),active:z.boolean()});
export const getAdministration=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 await employeeAccess(context,'administration');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const [units,people,access,orders]=await Promise.all([supabaseAdmin.from('restaurant_units').select('*').order('name'),supabaseAdmin.from('profiles').select('id,display_name,phone,contact_address,created_at').order('display_name'),supabaseAdmin.from('employee_access').select('*'),supabaseAdmin.from('orders').select('id,order_number,customer_id,customer_name,customer_phone,total_cents,status,created_at,unit_id').order('created_at',{ascending:false}).limit(500)]);
 if(units.error||people.error||access.error||orders.error)throw new Error('Não foi possível carregar a administração.');
 return {units:units.data??[],people:people.data??[],access:access.data??[],orders:orders.data??[],currentUserId:context.userId};
});
export const saveRestaurantUnit=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>unitSchema.parse(input)).handler(async({context,data})=>{
 await employeeAccess(context,'administration');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 if(data.id&&!data.active){const {count,error}=await supabaseAdmin.from('cash_sessions').select('id',{head:true,count:'exact'}).eq('unit_id',data.id).eq('status','open');if(error||count)throw new Error('Feche os caixas desta unidade antes de pausá-la.');}
 const {id,...values}=data;
 const result=id?await supabaseAdmin.from('restaurant_units').update(values).eq('id',id).select('id').single():await supabaseAdmin.from('restaurant_units').insert(values).select('id').single();
 if(result.error)throw new Error('Não foi possível salvar a unidade.');return {ok:true};
});
export const savePersonContact=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>personContactSchema.parse(input)).handler(async({context,data})=>{
  await employeeAccess(context,'administration');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data:person,error}=await supabaseAdmin.from('profiles').update({display_name:data.name,phone:data.phone,contact_address:data.address}).eq('id',data.userId).select('id').maybeSingle();
  if(error||!person)throw new Error('Não foi possível salvar os dados desta pessoa.');
  return {ok:true};
});
export const saveEmployeeAccess=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({userId:z.string().uuid(),role:z.enum(['admin','gerente','caixa','entregador']),status:z.enum(['pending','approved','blocked']),unitId:z.string().uuid().nullable(),jobTitle:employeeJobTitleSchema.default(null)}).parse(input)).handler(async({context,data})=>{
 await employeeAccess(context,'administration');
 const {error}=await context.supabase.rpc('manage_employee_access',{_user_id:data.userId,_role:data.role,_status:data.status,_unit_id:data.unitId as string});
 if(error){
  if(/Close cash session first/i.test(error.message))throw new Error('Feche o caixa deste colaborador antes de alterar seu acesso.');
  if(/Select unit|Inactive unit/i.test(error.message))throw new Error('Escolha uma unidade ativa para funções que não são Administrador.');
  if(/Last administrator/i.test(error.message))throw new Error('Cadastre outro administrador antes de remover o último acesso administrativo.');
  if(/Cannot change own access/i.test(error.message))throw new Error('Você não pode alterar seu próprio acesso.');
  throw new Error('Não foi possível liberar o perfil. Confira os dados e tente novamente.');
 }
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const category=await supabaseAdmin.from('employee_access').update({job_title:data.jobTitle}).eq('user_id',data.userId);
 if(category.error)throw new Error('O acesso foi salvo, mas a categoria não pôde ser atualizada. Tente novamente.');
 return {ok:true};
});

export const deleteEmployee=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({userId:z.string().uuid()}).strict().parse(input)).handler(async({context,data})=>{
 await employeeAccess(context,'administration');
 if(data.userId===context.userId)throw new Error('Você não pode excluir seu próprio acesso.');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const target=await supabaseAdmin.from('employee_access').select('user_id,role,status').eq('user_id',data.userId).maybeSingle();
 if(target.error)throw new Error('Não foi possível conferir o colaborador.');
 if(!target.data)throw new Error('Este colaborador já foi removido.');
 if(target.data.role==='admin'&&target.data.status==='approved'){
  const admins=await supabaseAdmin.from('employee_access').select('user_id',{head:true,count:'exact'}).eq('role','admin').eq('status','approved');
  if(admins.error)throw new Error('Não foi possível conferir os administradores.');
  if((admins.count??0)<=1)throw new Error('Cadastre outro administrador antes de excluir o último acesso administrativo.');
 }
 if(target.data.role==='caixa'&&target.data.status==='approved'){
  const sessions=await supabaseAdmin.from('cash_sessions').select('id',{head:true,count:'exact'}).eq('operator_id',data.userId).eq('status','open');
  if(sessions.error)throw new Error('Não foi possível conferir o caixa do colaborador.');
  if((sessions.count??0)>0)throw new Error('Feche o caixa deste colaborador antes de excluir seu acesso.');
 }
 const removed=await supabaseAdmin.from('employee_access').delete().eq('user_id',data.userId);
 if(removed.error)throw new Error('Não foi possível excluir o acesso do colaborador.');
 return {ok:true};
});
export const requestEmployeeAccess=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({role:z.enum(['gerente','caixa','entregador']),unitId:z.string().uuid().nullable()}).parse(input)).handler(async({context,data})=>{
 const {error}=await context.supabase.rpc('request_employee_access',{_role:data.role,_unit_id:data.unitId as string});if(error)throw new Error('Não foi possível enviar a solicitação.');return {ok:true};
});
export const getMyAccount=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const [profile,orders,units]=await Promise.all([context.supabase.from('profiles').select('*').eq('id',context.userId).single(),context.supabase.from('orders').select('id,order_number,total_cents,status,created_at,tracking_token,unit_id,order_items(item_name,quantity)').eq('customer_id',context.userId).order('created_at',{ascending:false}).limit(100),context.supabase.from('restaurant_units').select('id,name,neighborhood').eq('active',true).order('name')]);
 if(profile.error||orders.error||units.error)throw new Error('Não foi possível carregar sua conta.');return {profile:profile.data,orders:orders.data??[],units:units.data??[]};
});
export const saveMyContact=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({name:z.string().trim().min(2).max(100),phone:z.string().trim().max(24),address:z.string().trim().max(240)}).parse(input)).handler(async({context,data})=>{
 const {error}=await context.supabase.from('profiles').update({display_name:data.name,phone:data.phone,contact_address:data.address}).eq('id',context.userId);if(error)throw new Error('Não foi possível salvar seus contatos.');return {ok:true};
});
export const getDeliveries=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
 const access=await employeeAccess(context,'deliveries');
 let query=context.supabase.from('orders').select('id,order_number,customer_name,customer_phone,address,address_number,address_complement,notes,status,total_cents,payment_method,change_for_cents,unit_id,delivery_driver_id,created_at,order_items(item_name,quantity,selections,notes)').eq('fulfillment_type','delivery').in('status',['received','confirmed','preparing','ready','out_for_delivery']).order('created_at');
 if(access.role==='entregador')query=query.eq('delivery_driver_id',context.userId);
 const result=await query;if(result.error)throw new Error('Não foi possível carregar as entregas.');
 const drivers=access.role==='entregador'?{data:[]}:await context.supabase.from('employee_access').select('user_id,unit_id').eq('role','entregador').eq('status','approved');
 let people:{id:string;display_name:string}[]=[];
 if(access.role!=='entregador'){const {supabaseAdmin}=await import('@/integrations/supabase/client.server');const ids=(drivers.data??[]).map(d=>d.user_id);if(ids.length){const r=await supabaseAdmin.from('profiles').select('id,display_name').in('id',ids);people=r.data??[];}}
 return {orders:result.data??[],drivers:(drivers.data??[]).map(d=>({...d,name:people.find(p=>p.id===d.user_id)?.display_name??'Entregador'})),canAssign:access.role!=='entregador'};
});
export const assignDelivery=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({orderId:z.string().uuid(),driverId:z.string().uuid().nullable()}).parse(input)).handler(async({context,data})=>{
 const access=await employeeAccess(context,'deliveries');if(access.role==='entregador')throw new Error('Apenas a gestão pode atribuir entregas.');
 const {data:order}=await context.supabase.from('orders').select('id,unit_id').eq('id',data.orderId).eq('fulfillment_type','delivery').maybeSingle();if(!order)throw new Error('Entrega não encontrada.');
 if(data.driverId){const {data:driver}=await context.supabase.from('employee_access').select('unit_id').eq('user_id',data.driverId).eq('role','entregador').eq('status','approved').maybeSingle();if(!driver||driver.unit_id!==order.unit_id)throw new Error('Escolha um entregador aprovado desta unidade.');}
 const {error}=await context.supabase.from('orders').update({delivery_driver_id:data.driverId}).eq('id',order.id);if(error)throw new Error('Não foi possível atribuir a entrega.');return {ok:true};
});
export const completeDelivery=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>z.object({id:z.string().uuid()}).parse(input)).handler(async({context,data})=>{
 await employeeAccess(context,'deliveries');
 const {data:order}=await context.supabase.from('orders').select('id,status').eq('id',data.id).eq('status','out_for_delivery').maybeSingle();if(!order)throw new Error('A entrega deve estar a caminho para ser concluída.');
 const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
 const {data:updated,error}=await supabaseAdmin.from('orders').update({status:'completed'}).eq('id',order.id).eq('status','out_for_delivery').select('id').maybeSingle();if(error||!updated)throw new Error('A entrega já foi atualizada.');return {ok:true};
});
export const createEmployee=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((input)=>newEmployeeSchema.parse(input)).handler(async({context,data})=>{
  await employeeAccess(context,'administration');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  if(data.unitId){
    const {data:unit,error}=await supabaseAdmin.from('restaurant_units').select('id').eq('id',data.unitId).eq('active',true).maybeSingle();
    if(error||!unit)throw new Error('Escolha uma unidade ativa para o colaborador.');
  }else if(data.role!=='admin'){
    const {data:activeUnit,error}=await supabaseAdmin.from('restaurant_units').select('id').eq('active',true).limit(1).maybeSingle();
    if(error)throw new Error('Não foi possível verificar as unidades ativas.');
    if(activeUnit)throw new Error('Escolha uma unidade ativa para funções que não são Administrador.');
  }
  const created=await supabaseAdmin.auth.admin.createUser({email:data.email,password:data.password,email_confirm:true,user_metadata:{display_name:data.name}});
  if(created.error||!created.data.user){
    console.error('Falha ao criar conta de colaborador:',created.error?.code??'erro desconhecido');
    throw new Error(employeeCreationMessage(created.error?.message??''));
  }
  const id=created.data.user.id;
  const profile=await supabaseAdmin.from('profiles').upsert({id,display_name:data.name,phone:data.phone,contact_address:''});
  const access=profile.error?profile:await context.supabase.rpc('manage_employee_access',{_user_id:id,_role:data.role,_status:'approved',_unit_id:data.unitId as string});
  if(access.error){
    await supabaseAdmin.auth.admin.deleteUser(id);
    if(/Select unit|Inactive unit/i.test(access.error.message))throw new Error('Escolha uma unidade ativa para o colaborador.');
    if(/Close cash session first/i.test(access.error.message))throw new Error('Feche o caixa deste colaborador antes de liberar o acesso.');
    throw new Error('Não foi possível liberar o colaborador. Verifique os dados e tente novamente.');
  }
  const category=await supabaseAdmin.from('employee_access').update({job_title:data.jobTitle}).eq('user_id',id);
  if(category.error){
    await supabaseAdmin.auth.admin.deleteUser(id);
    throw new Error('Não foi possível salvar a categoria do colaborador. Tente novamente.');
  }
  return {ok:true};
});
