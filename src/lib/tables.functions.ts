import { createServerFn } from '@tanstack/react-start';
import { z } from 'zod';
import { requireSupabaseAuth } from '@/integrations/supabase/auth-middleware';
import { employeeAccess } from './access';
const tableSchema=z.object({id:z.string().uuid().optional(),number:z.number().int().min(1).max(9999),label:z.string().trim().max(60),unitId:z.string().uuid().nullable(),active:z.boolean()});
export const getRestaurantTables=createServerFn({method:'GET'}).middleware([requireSupabaseAuth]).handler(async({context})=>{
  await employeeAccess(context,'administration');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const {data,error}=await supabaseAdmin.from('restaurant_tables').select('id,number,label,unit_id,active').order('number');
  if(error)throw new Error('Não foi possível carregar as mesas.');return data??[];
});
export const saveRestaurantTable=createServerFn({method:'POST'}).middleware([requireSupabaseAuth]).inputValidator((i)=>tableSchema.parse(i)).handler(async({context,data})=>{
  await employeeAccess(context,'administration');
  const {supabaseAdmin}=await import('@/integrations/supabase/client.server');
  const values={number:data.number,label:data.label||`Mesa ${data.number}`,unit_id:data.unitId,active:data.active};
  const r=data.id?await supabaseAdmin.from('restaurant_tables').update(values).eq('id',data.id).select('id').single():await supabaseAdmin.from('restaurant_tables').insert(values).select('id').single();
  if(r.error)throw new Error(r.error.code==='23505'?'Já existe uma mesa com este número.':'Não foi possível salvar a mesa.');return {ok:true};
});
