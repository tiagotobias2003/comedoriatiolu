import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

export const ensureCurrentUserProfile = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId, claims } = context;
    const displayName =
      typeof claims.user_metadata?.full_name === "string"
        ? claims.user_metadata.full_name
        : typeof claims.email === "string"
          ? claims.email.split("@")[0]
          : "Equipe Tio Lú";

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: userId, display_name: displayName }, { onConflict: "id" });
    if (profileError) throw profileError;

    const { data: currentRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    return { displayName, role: currentRole?.role ?? "operador" };
  });