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

    const { error: profileError } = await supabase
      .from("profiles")
      .upsert({ id: userId, display_name: displayName }, { onConflict: "id" });
    if (profileError) throw profileError;

    const { data: currentRole } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", userId)
      .maybeSingle();

    if (!currentRole) {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { error: roleError } = await supabaseAdmin
        .from("user_roles")
        .insert({ user_id: userId, role: "operador" });
      if (roleError && roleError.code !== "23505") throw roleError;
    }

    return { displayName, role: currentRole?.role ?? "operador" };
  });