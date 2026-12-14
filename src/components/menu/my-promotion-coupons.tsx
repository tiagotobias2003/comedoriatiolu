import { useState } from 'react';
import { useMutation, useQuery } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Gift, KeyRound } from 'lucide-react';
import { getMyPromotionCoupons, requestCouponRecovery } from '@/lib/promotions.functions';
import { couponRecoverySchema, myCouponsSchema } from '@/lib/promotion-rules';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
const date = (v: string) => new Date(v).toLocaleString('pt-BR', { timeZone: 'America/Maceio' });
const money = (v: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(v / 100);
export function MyPromotionCoupons({ name, phone, onApply }: { name: string; phone: string; onApply: (code: string) => void }) {
  const [open, setOpen] = useState(false), [code, setCode] = useState(''), [proof, setProof] = useState('');
  const [recoveryOpen, setRecoveryOpen] = useState(false), [sentContact, setSentContact] = useState('');
  const load = useServerFn(getMyPromotionCoupons), recover = useServerFn(requestCouponRecovery);
  const valid = myCouponsSchema.safeParse({ name, phone, code }).success;
  const validContact = couponRecoverySchema.safeParse({ name, phone }).success;
  const contactKey = `${name}|${phone}`;
  const recovery = useMutation({ mutationFn: recover, onSuccess: () => setSentContact(contactKey) });
  const query = useQuery({ queryKey: ['my-promotion-coupons', proof, name, phone], queryFn: () => load({ data: { name, phone, code: proof } }), enabled: open && !!proof && myCouponsSchema.safeParse({ name, phone, code: proof }).success, retry: false, staleTime: 0 });
  return <section className="rounded-xl border-2 border-primary/30 p-4" aria-label="Meus códigos promocionais">
    <Button type="button" variant="outline" className="h-auto w-full whitespace-normal" aria-expanded={open} onClick={() => setOpen(!open)}><Gift/>Meus códigos promocionais</Button>
    {open && <div className="mt-4 space-y-3">
      <p className="text-sm text-muted-foreground">Preencha nome e WhatsApp acima. Para proteger seus cupons, informe um código individual que você já recebeu, mesmo utilizado.</p>
      <Label htmlFor="my-coupon-proof">Código recebido no cadastro</Label>
      <Input id="my-coupon-proof" value={code} maxLength={50} placeholder="Ex.: TL-8K3P4D6A" onChange={e => { setCode(e.target.value.toUpperCase()); setProof(''); }}/>
      <Button type="button" disabled={!valid || query.isFetching} onClick={() => { if (proof === code.trim()) void query.refetch(); else setProof(code.trim()); }}>Consultar meus códigos</Button>
      {proof && query.isFetching && <p role="status">Consultando seus códigos...</p>}
      {proof && query.error && <p role="alert" className="text-destructive">{query.error.message}</p>}
      {proof && query.isSuccess && <>
        <p role="status" className="font-bold text-primary">{query.data.filter(c => c.status === 'Válido').length} cupom(ns) disponível(is).</p>
        {query.data.map(c => <article key={c.code} className={`rounded-lg border p-3 ${c.status === 'Válido' ? 'border-primary bg-primary/5' : 'bg-muted'}`}>
          <p className="font-bold">{c.promotionName}</p><p className="font-bold tracking-wider">{c.code}</p>
          <p className={c.status === 'Válido' ? 'font-bold text-primary' : 'text-muted-foreground'}>{c.status}</p>
          <p className="text-sm">{c.discountType === 'percent' ? `${c.discountValue}%` : money(c.discountValue)} de desconto sobre os produtos.</p>
          {c.expiresAt && <p className="text-xs">Validade: {date(c.expiresAt)}</p>}
          {c.redeemedAt && <p className="text-xs">Utilizado em {date(c.redeemedAt)}</p>}
          {c.status === 'Válido' && <Button type="button" className="mt-2" onClick={() => onApply(c.code)}>Aplicar este cupom</Button>}
        </article>)}
      </>}
      <div className="border-t pt-3">
        <Button type="button" variant="ghost" className="h-auto whitespace-normal px-0" aria-expanded={recoveryOpen} onClick={() => setRecoveryOpen(!recoveryOpen)}><KeyRound/>Perdi ou não lembro meu código</Button>
        {recoveryOpen && <div className="mt-2 rounded-lg bg-muted p-3">
          <p className="text-sm">Usaremos o nome e o WhatsApp preenchidos no carrinho para pedir uma conferência à equipe. Esses dados sozinhos não liberam o cupom.</p>
          {!validContact && <p className="mt-2 text-sm font-bold text-destructive">Preencha seu nome completo e um WhatsApp válido com DDD.</p>}
          <Button type="button" variant="outline" className="mt-3" disabled={!validContact || recovery.isPending} onClick={() => recovery.mutate({ data: { name, phone } })}>{recovery.isPending ? 'Enviando solicitação...' : 'Solicitar conferência pela equipe'}</Button>
          {recovery.error && <p role="alert" className="mt-2 text-sm text-destructive">{recovery.error.message}</p>}
          {sentContact === contactKey && <div role="status" className="mt-3 text-sm font-bold text-primary"><p>Solicitação enviada para a equipe da Comedoria.</p><p className="mt-1 font-normal text-foreground">Após a conferência no Balcão, informe o código recebido no campo de cupom antes de finalizar o pedido para obter o desconto. Nenhum código será enviado automaticamente.</p></div>}
        </div>}
      </div>
    </div>}
  </section>;
}
