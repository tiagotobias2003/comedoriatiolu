import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Eye, EyeOff, LoaderCircle, LockKeyhole, Mail } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import logoAsset from "@/assets/tio-lu-logo.jpeg.asset.json";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Entrar — Comedoria do Tio Lú" },
    { name: "description", content: "Acesso seguro ao sistema de vendas e gestão da Comedoria do Tio Lú." },
    { property: "og:title", content: "Entrar — Comedoria do Tio Lú" },
    { property: "og:description", content: "Acesso seguro ao sistema de vendas e gestão da Comedoria do Tio Lú." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ]}),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [mode, setMode] = useState<"login" | "signup" | "forgot">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    void supabase.auth.getUser().then(({ data }) => {
      if (data.user) void navigate({ to: "/dashboard", replace: true });
    });
  }, [navigate]);

  async function submit(event: FormEvent) {
    event.preventDefault(); setBusy(true); setMessage("");
    try {
      if (mode === "forgot") {
        const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw error;
        setMessage("Enviamos o link de recuperação para seu e-mail.");
      } else if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: window.location.origin } });
        if (error) throw error;
        if (!data.session) setMessage("Conta criada. Confirme seu e-mail para entrar.");
        else await navigate({ to: "/dashboard" });
      } else {
        const { error } = await supabase.auth.signInWithPassword({ email, password });
        if (error) throw error;
        await navigate({ to: "/dashboard" });
      }
    } catch (error) { setMessage(error instanceof Error ? error.message : "Não foi possível concluir."); }
    finally { setBusy(false); }
  }

  async function signInGoogle() {
    setBusy(true); setMessage("");
    const result = await lovable.auth.signInWithOAuth("google", { redirect_uri: window.location.origin });
    if (result.error) { setMessage(result.error.message); setBusy(false); return; }
    if (!result.redirected) await navigate({ to: "/dashboard" });
  }

  return <main className="app-backdrop grid min-h-screen place-items-center px-4 py-8">
    <section className="glass-panel grid w-full max-w-5xl overflow-hidden rounded-[28px] lg:grid-cols-[1.05fr_.95fr]">
      <div className="hidden min-h-[650px] flex-col justify-between bg-foreground p-10 text-primary-foreground lg:flex">
        <img src={logoAsset.url} alt="Comedoria do Tio Lú" className="h-28 w-28 rounded-2xl object-cover" />
        <div><p className="mb-3 text-sm font-bold uppercase tracking-[0.18em] text-accent">Sabor · tradição · gestão</p><h1 className="font-display text-5xl font-bold leading-tight">Tudo da Comedoria, em um só lugar.</h1><p className="mt-4 max-w-md text-primary-foreground/70">Vendas, caixa, delivery, estoque e CMV organizados para o dia render.</p></div>
        <p className="text-sm text-primary-foreground/55">Comedoria do Tio Lú · Maceió, AL</p>
      </div>
      <div className="bg-glass-strong p-6 sm:p-10 lg:p-12">
        <img src={logoAsset.url} alt="Comedoria do Tio Lú" className="mb-7 h-20 w-20 rounded-2xl object-cover lg:hidden" />
        <p className="text-sm font-extrabold uppercase tracking-[0.18em] text-primary">Área da equipe</p>
        <h2 className="font-display mt-2 text-3xl font-bold">{mode === "signup" ? "Criar acesso" : mode === "forgot" ? "Recuperar senha" : "Bem-vindo de volta"}</h2>
        <p className="mt-2 text-sm text-muted-foreground">{mode === "forgot" ? "Informe seu e-mail para receber o link." : "Entre para começar o atendimento."}</p>
        <form onSubmit={submit} className="mt-8 space-y-5">
          <div className="space-y-2"><Label htmlFor="email">E-mail</Label><div className="relative"><Mail className="absolute left-3 top-3.5 size-4 text-muted-foreground"/><Input id="email" type="email" required value={email} onChange={e=>setEmail(e.target.value)} placeholder="voce@comedoria.com.br" className="h-11 rounded-xl bg-background/70 pl-10"/></div></div>
          {mode !== "forgot" && <div className="space-y-2"><Label htmlFor="password">Senha</Label><div className="relative"><LockKeyhole className="absolute left-3 top-3.5 size-4 text-muted-foreground"/><Input id="password" type={showPassword?"text":"password"} required minLength={6} value={password} onChange={e=>setPassword(e.target.value)} className="h-11 rounded-xl bg-background/70 px-10"/><button type="button" aria-label={showPassword?"Ocultar senha":"Mostrar senha"} onClick={()=>setShowPassword(!showPassword)} className="absolute right-3 top-3.5 text-muted-foreground">{showPassword?<EyeOff className="size-4"/>:<Eye className="size-4"/>}</button></div></div>}
          {message && <p className="rounded-xl bg-secondary px-3 py-2 text-sm font-semibold text-secondary-foreground" role="status">{message}</p>}
          <Button type="submit" variant="pos" size="touch" className="w-full" disabled={busy}>{busy?<LoaderCircle className="animate-spin"/>:null}{mode === "signup" ? "Criar conta" : mode === "forgot" ? "Enviar link" : "Entrar"}</Button>
        </form>
        {mode !== "forgot" && <><div className="my-5 flex items-center gap-3 text-xs text-muted-foreground"><span className="h-px flex-1 bg-border"/>ou<span className="h-px flex-1 bg-border"/></div><Button type="button" variant="glass" size="touch" className="w-full" onClick={signInGoogle} disabled={busy}>G <span>Continuar com Google</span></Button></>}
        <div className="mt-6 flex flex-wrap justify-between gap-3 text-sm"><button className="font-bold text-primary" onClick={()=>setMode(mode === "signup" ? "login" : "signup")}>{mode === "signup" ? "Já tenho acesso" : "Criar acesso"}</button><button className="font-bold text-foreground/65" onClick={()=>setMode(mode === "forgot" ? "login" : "forgot")}>{mode === "forgot" ? "Voltar" : "Esqueci a senha"}</button></div>
      </div>
    </section>
  </main>;
}