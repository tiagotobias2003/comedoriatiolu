import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const ensureCurrentUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;
    const metadataName = claims.user_metadata?.["full_name"];
    const emailName = typeof claims.email === "string" ? claims.email.split("@")[0] : undefined;
    const displayName =
      typeof metadataName === "string"
        ? metadataName
        : emailName ?? "Equipe Tio Lú";

    const { data: existing, error: readError } = await supabase.from("profiles").select("display_name").eq("id",userId).maybeSingle();
    if(readError) throw new Error("Não foi possível consultar seu perfil.");
    if(!existing){const {error}=await supabase.from("profiles").insert({id:userId,display_name:displayName});if(error&&error.code!=="23505")throw new Error("Não foi possível criar seu perfil.");}
    const {data:access,error}=await supabase.from("employee_access").select("role,status,unit_id").eq("user_id",userId).maybeSingle();
    if(error)throw new Error("Não foi possível consultar seu acesso.");
    return {displayName:existing?.display_name??displayName,role:access?.role??null,status:access?.status??null,unitId:access?.unit_id??null};
  });
