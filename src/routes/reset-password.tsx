import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/reset-password")({
  ssr: false,
  head: () => ({ meta: [
    { title: "Nova senha — Comedoria do Tio Lú" },
    { name: "description", content: "Defina uma nova senha para acessar o sistema da Comedoria do Tio Lú." },
    { property: "og:title", content: "Nova senha — Comedoria do Tio Lú" },
    { property: "og:description", content: "Defina uma nova senha para acessar o sistema da Comedoria do Tio Lú." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ]}), component: ResetPasswordPage,
});

function ResetPasswordPage() {
  const navigate = useNavigate(); const [password,setPassword]=useState(""); const [message,setMessage]=useState("");
  const isRecovery = typeof window !== "undefined" && (window.location.hash.includes("type=recovery") || window.location.search.includes("type=recovery"));
  async function submit(e:FormEvent){e.preventDefault(); if(!isRecovery){setMessage("Este link de recuperação não é válido.");return;} const {error}=await supabase.auth.updateUser({password}); if(error){setMessage(error.message);return;} await navigate({to:"/dashboard"});}
  return <main className="app-backdrop grid min-h-screen place-items-center px-4"><section className="glass-panel w-full max-w-md rounded-[28px] p-8"><p className="text-sm font-extrabold uppercase tracking-[0.18em] text-primary">Acesso seguro</p><h1 className="font-display mt-2 text-3xl font-bold">Defina sua nova senha</h1><form onSubmit={submit} className="mt-7 space-y-4"><div className="space-y-2"><Label htmlFor="new-password">Nova senha</Label><Input id="new-password" type="password" minLength={6} required value={password} onChange={e=>setPassword(e.target.value)} className="h-11 rounded-xl bg-background/70"/></div>{message&&<p className="text-sm text-destructive">{message}</p>}<Button variant="pos" size="touch" className="w-full">Salvar nova senha</Button></form></section></main>;
}