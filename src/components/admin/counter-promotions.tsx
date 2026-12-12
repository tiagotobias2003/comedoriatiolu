import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Gift, Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { getCounterPromotionParticipants, redeemCounterCoupon } from '@/lib/promotions.functions';

const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Maceio' }).format(new Date(value));

export function CounterPromotions({ customerPhone }: { customerPhone: string }) {
  const load = useServerFn(getCounterPromotionParticipants), redeem = useServerFn(redeemCounterCoupon), client = useQueryClient();
  const [confirmId, setConfirmId] = useState<string | null>(null);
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
  return <section className="my-5 border-y border-primary/30 py-4" aria-label="Clientes nas promoções">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h2 className="flex items-center gap-2 text-lg font-bold text-primary"><Gift/>Clientes nas promoções</h2>
      <div className="relative w-full sm:w-80"><Search className="absolute left-3 top-3 size-4 text-muted-foreground"/><Input className="pl-9" aria-label="Buscar por nome do cliente, WhatsApp ou código da promoção" placeholder="Nome, WhatsApp ou código da promoção" value={input} maxLength={100} onChange={e => setSearch(e.target.value)}/></div>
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
