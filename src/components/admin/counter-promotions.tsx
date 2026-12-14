import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Gift, Search, ChevronLeft, ChevronRight, KeyRound, ShieldCheck, Copy, Check } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getCounterCouponRecoveries, getCounterPromotionParticipants, redeemCounterCoupon, verifyCounterCouponRecovery } from '@/lib/promotions.functions';

const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Maceio' }).format(new Date(value));
type ReleasedCoupon = { code: string; promotion_name: string; redeemed_at: string | null; active: boolean; expires_at: string | null };
type ReleasedRecovery = { name: string; phone: string; coupons: ReleasedCoupon[] };

export function CounterPromotions({ customerPhone }: { customerPhone: string }) {
  const load = useServerFn(getCounterPromotionParticipants), redeem = useServerFn(redeemCounterCoupon), client = useQueryClient();
  const loadRecoveries = useServerFn(getCounterCouponRecoveries), verify = useServerFn(verifyCounterCouponRecovery);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [verifyId, setVerifyId] = useState<string | null>(null), [released, setReleased] = useState<Record<string, ReleasedRecovery>>({});
  const [copied, setCopied] = useState(''), [copyError, setCopyError] = useState('');
  const mutation = useMutation({ mutationFn: redeem, onSuccess: () => { setConfirmId(null); void client.invalidateQueries({ queryKey: ['counter-promotion-participants'] }); void client.invalidateQueries({ queryKey: ['promotions'] }); } });
  const [search, setSearch] = useState(''), [page, setPage] = useState(0), [term, setTerm] = useState('');
  const phone = customerPhone.replace(/\D/g, '');
  const input = search || (phone.length >= 10 ? customerPhone : '');
  useEffect(() => {
    const timer = setTimeout(() => { setTerm(input); setPage(0); }, 300);
    return () => clearTimeout(timer);
  }, [input]);
  const hasTerm = term.trim().length > 0;
  const query = useQuery({ queryKey: ['counter-promotion-participants', term, page], queryFn: () => load({ data: { search: term, page } }), enabled: hasTerm, refetchInterval: 15000 });
  const recoveryQuery = useQuery({ queryKey: ['counter-coupon-recoveries'], queryFn: () => loadRecoveries(), refetchInterval: 15000 });
  const verifyMutation = useMutation({ mutationFn: (id: string) => verify({ data: { id } }), onSuccess: (result, id) => {
    const request = recoveryQuery.data?.requests.find(item => item.id === id);
    setReleased(current => ({ ...current, [id]: { name: request?.promotion_customers.name ?? 'Cliente', phone: request?.promotion_customers.phone ?? '', coupons: result.coupons } }));
    setVerifyId(null);
    void client.invalidateQueries({ queryKey: ['counter-coupon-recoveries'] });
  } });
  async function copyCode(code: string) {
    try { await navigator.clipboard.writeText(code); setCopied(code); setCopyError(''); }
    catch { setCopyError(code); }
  }
  const pending = recoveryQuery.data?.requests ?? [];
  return <section className="my-5 border-y border-primary/30 py-4" aria-label="Clientes nas promoções">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-primary"><Gift/>Clientes nas promoções</h2>
      <div className="relative w-full sm:w-80"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input className="pl-9" aria-label="Buscar por nome do cliente, WhatsApp ou código da promoção" placeholder="Nome, WhatsApp ou código da promoção" value={input} maxLength={100} onChange={e => setSearch(e.target.value)}/></div>
    </div>
    <div className="mt-4 rounded-lg border border-primary/30 p-4">
      <h3 className="flex items-center gap-2 font-bold"><KeyRound className="size-4"/>Recuperações de cupom{pending.length > 0 && <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{pending.length} pendente(s)</span>}</h3>
      <p className="mt-1 text-xs text-muted-foreground">Confira a identidade do cliente antes de liberar qualquer código. Nenhum envio automático é feito.</p>
      {recoveryQuery.error && <p role="alert" className="mt-2 text-sm text-destructive">{recoveryQuery.error.message}</p>}
      {!recoveryQuery.isPending && pending.length === 0 && Object.keys(released).length === 0 && <p className="mt-3 text-sm text-muted-foreground">Nenhuma solicitação pendente.</p>}
      {pending.map(request => <article key={request.id} className="mt-3 rounded-lg bg-muted p-3">
        <p className="font-semibold">{request.promotion_customers.name}</p><p className="text-sm">WhatsApp: {request.promotion_customers.phone}</p><p className="text-xs text-muted-foreground">Solicitado em {dateTime(request.created_at)}</p>
        {verifyId === request.id ? <div className="mt-3"><p className="text-sm font-bold">Você conferiu a identidade deste cliente?</p><div className="mt-2 flex flex-wrap gap-2"><Button size="sm" disabled={verifyMutation.isPending} onClick={() => verifyMutation.mutate(request.id)}><ShieldCheck/>Confirmar e liberar cupons</Button><Button size="sm" variant="ghost" onClick={() => setVerifyId(null)}>Cancelar</Button></div></div> : <Button size="sm" variant="outline" className="mt-3" onClick={() => { verifyMutation.reset(); setVerifyId(request.id); }}>Conferir identidade</Button>}
      </article>)}
      {verifyMutation.error && <p role="alert" className="mt-2 text-sm text-destructive">{verifyMutation.error.message}</p>}
      {Object.entries(released).map(([id, entry]) => <article key={id} className="mt-3 rounded-lg border border-primary bg-primary/5 p-3">
        <p className="font-bold text-primary">Identidade conferida: {entry.name}</p><p className="text-xs">Informe o código ao cliente para que ele o insira no carrinho antes de finalizar.</p>
        {entry.coupons.length === 0 && <p className="mt-2 text-sm">Nenhum cupom encontrado neste cadastro.</p>}
        {entry.coupons.map(coupon => <div key={coupon.code} className="mt-3 border-t pt-3"><p className="text-sm font-semibold">{coupon.promotion_name}</p><p className="font-bold tracking-wider">{coupon.code}</p><p className="text-xs text-muted-foreground">{coupon.redeemed_at ? `Já utilizado em ${dateTime(coupon.redeemed_at)}` : !coupon.active ? 'Promoção encerrada' : coupon.expires_at && Date.parse(coupon.expires_at) <= Date.now() ? 'Expirado' : 'Válido'}</p><Button type="button" size="sm" variant="outline" className="mt-2" onClick={() => void copyCode(coupon.code)}>{copied === coupon.code ? <Check/> : <Copy/>}{copied === coupon.code ? 'Código copiado' : 'Copiar código'}</Button>{copyError === coupon.code && <p role="alert" className="mt-1 text-xs text-destructive">Não foi possível copiar. Anote o código exibido.</p>}</div>)}
      </article>)}
    </div>
    {!hasTerm && <p className="mt-3 text-sm text-muted-foreground">Digite o nome do cliente, o WhatsApp ou o código da promoção para ver a participação.</p>}
    {mutation.error && <p role="alert" className="mt-3 text-destructive">{mutation.error.message}</p>}
    {hasTerm && query.isPending && <p className="mt-3 text-sm text-muted-foreground">Consultando participantes...</p>}
    {hasTerm && query.error && <p role="alert" className="mt-3 text-sm text-destructive">{query.error.message}</p>}
    {hasTerm && query.data && <>
      <div className="mt-3 divide-y">{query.data.participants.map(entry => <div key={entry.id} className="flex flex-wrap items-center justify-between gap-2 py-3">
        <div className="min-w-0"><p className="break-words font-semibold">{entry.promotion_customers.name}</p><p className="text-sm text-muted-foreground">WhatsApp: {entry.promotion_customers.phone}</p><p className="font-bold">Cupom: {entry.code}</p><p className="text-sm">{entry.redeemed_at ? `Resgatado em ${dateTime(entry.redeemed_at)}` : 'Não utilizado'}</p></div>
        <div className="min-w-0 sm:text-right"><p className="flex items-center gap-2 break-words font-bold text-primary"><Gift className="size-4 shrink-0"/>Participa: {entry.promotions.name}</p><p className="text-xs text-muted-foreground">{entry.promotions.active ? 'Promoção ativa' : 'Promoção encerrada'}{entry.registered_at ? ` · Cadastro: ${dateTime(entry.registered_at)}` : ''}</p>{!entry.redeemed_at && entry.promotions.active && (!entry.promotions.expires_at || Date.parse(entry.promotions.expires_at) > Date.now()) && (confirmId === entry.id ? <div className="mt-2"><p className="text-xs">Confirmar uso único? No delivery, aplique no carrinho para descontar automaticamente.</p><Button size="sm" disabled={mutation.isPending} onClick={() => mutation.mutate({ data: { id: entry.id } })}>Confirmar resgate</Button><Button size="sm" variant="ghost" onClick={() => setConfirmId(null)}>Cancelar</Button></div> : <Button size="sm" variant="outline" className="mt-2" onClick={() => { mutation.reset(); setConfirmId(entry.id); }}>Resgatar no balcão</Button>)}</div>
      </div>)}</div>
      {query.data.count === 0 && <p className="mt-3 text-sm text-muted-foreground">Nenhum participante encontrado para esta busca.</p>}
      {query.data.count > 20 && <div className="mt-3 flex items-center justify-between gap-3"><span className="text-xs text-muted-foreground">{query.data.count} cadastro(s) · Página {page + 1}</span><div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Participantes anteriores" disabled={page === 0} onClick={() => setPage(page - 1)}><ChevronLeft/></Button><Button size="icon" variant="outline" aria-label="Próximos participantes" disabled={(page + 1) * 20 >= query.data.count} onClick={() => setPage(page + 1)}><ChevronRight/></Button></div></div>}
    </>}
  </section>;
}
