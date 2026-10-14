import type { SupabaseClient } from '@supabase/supabase-js';
import type { Database } from '@/integrations/supabase/types';
import { accessTabs } from './access-rules';
export async function employeeAccess(context: {supabase: SupabaseClient<Database>; userId: string}, tab: string) {
 const {data,error}=await context.supabase.from('employee_access').select('*').eq('user_id',context.userId).maybeSingle();
 if(error || !data || !accessTabs(data.role,data.status).includes(tab)) throw new Error('Acesso não autorizado ou aguardando aprovação do administrador.');
 return data;
}
