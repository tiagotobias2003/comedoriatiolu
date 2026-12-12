import { useEffect, useRef, useState } from 'react';
import { createFileRoute, Link } from '@tanstack/react-router';
import { queryOptions, useSuspenseQuery, useMutation } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { CheckCircle2, ArrowRight, Gift } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { PromotionContactFields, type PromotionContact } from '@/components/menu/promotion-contact-fields';
import { getPublicPromotion, beginPromotionVisit, registerPromotionCustomer } from '@/lib/promotions.functions';
import { promotionRegistrationSchema } from '@/lib/promotion-rules';
import logo from '@/assets/tio-lu-logo.png.asset.json';

const promotionQuery = (token: string) => queryOptions({ queryKey: ['public-promotion', token], queryFn: () => getPublicPromotion({ data: { token } }), staleTime: 0 });
export const Route = createFileRoute('/promocao/$token')({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(promotionQuery(params.token)),
  head: ({ loaderData }) => ({ meta: [
    { title: 'Código Promocional — Comedoria do Tio Lú' },
    { name: 'description', content: 'Consulte a promoção da Comedoria do Tio Lú e faça seu cadastro de contato.' },
    { property: 'og:title', content: 'Código Promocional — Comedoria do Tio Lú' },
    { property: 'og:description', content: 'Promoções e cadastro de clientes da Comedoria do Tio Lú.' },
    { property: 'og:type', content: 'website' }, { name: 'twitter:card', content: 'summary_large_image' },
    ...(loaderData?.image_src?.startsWith('https://') ? [{ property: 'og:image', content: loaderData.image_src }, { name: 'twitter:image', content: loaderData.image_src }] : []),
  ] }),
  errorComponent: () => <main className="min-h-screen bg-background p-6"><h1 className="text-2xl font-bold">Código promocional indisponível</h1><p className="my-4">Confira o endereço ou tente novamente mais tarde.</p><Button asChild><Link to="/">Ir ao cardápio</Link></Button></main>,
  notFoundComponent: () => <p>Promoção não encontrada.</p>,
  component: PromotionPage,
});
function PromotionPage() {
  const { token } = Route.useParams();
  return <PromotionRegistration key={token} token={token}/>;
}
function PromotionRegistration({ token }: { token: string }) {
  const { data: promotion } = useSuspenseQuery(promotionQuery(token));
  const begin = useServerFn(beginPromotionVisit), register = useServerFn(registerPromotionCustomer);
  const started = useRef(false), [visitId, setVisitId] = useState<string | null>(null), [accessError, setAccessError] = useState('');
  const [contact, setContact] = useState<PromotionContact>({ name: '', address: '', phone: '', email: '' }), [consent, setConsent] = useState(false), [error, setError] = useState('');
  const mutation = useMutation({ mutationFn: register });
  const startAccess = () => { setAccessError(''); void begin({ data: { token } }).then(result => setVisitId(result.visitId)).catch(() => setAccessError('Não foi possível registrar o acesso. Tente novamente.')); };
  useEffect(() => { if (!promotion || started.current) return; started.current = true; startAccess(); }, [token]);
  return <main className="app-backdrop min-h-screen px-4 py-6 sm:py-10"><div className="mx-auto max-w-xl"><header className="mb-8 flex items-center gap-4"><img src={logo.url} alt="Comedoria do Tio Lú" className="size-20 rounded-lg object-cover"/><div><p className="text-xl font-bold">Comedoria do Tio Lú</p><p className="text-sm text-muted-foreground">Código Promocional</p></div></header>{!promotion ? <><h1 className="text-2xl font-bold">Promoção não encontrada</h1><p className="mt-3">Confira o QR Code informado.</p></> : <><div className="mb-3 flex items-center gap-2 text-primary"><Gift/><span className="font-bold">{promotion.active ? 'Promoção ativa' : 'Promoção encerrada'}</span></div><h1 className="break-words text-3xl font-bold">{promotion.name}</h1>{promotion.description && <p className="mt-4 whitespace-pre-wrap break-words text-muted-foreground">{promotion.description}</p>}{promotion.image_src && <img src={promotion.image_src} alt={promotion.name} className="mt-6 max-h-[32rem] w-full rounded-lg bg-muted object-contain"/>}{promotion.expires_at && <p className="mt-3 text-sm">Válida até {new Date(promotion.expires_at).toLocaleString('pt-BR', { timeZone: 'America/Maceio' })}</p>}{promotion.participant_limit !== null && <p className="mt-2 text-sm">Participantes: {promotion.participant_count} / {promotion.participant_limit}{promotion.participant_count >= promotion.participant_limit ? ' · Vagas esgotadas para novos participantes.' : ''}</p>}{mutation.isSuccess ? <div className="mt-8 border-y py-8"><CheckCircle2 className="mb-3 size-10 text-primary"/><h2 className="text-2xl font-bold">Cadastro concluído!</h2><p className="mt-2">Seus dados de contato foram registrados nesta promoção.</p><p className="mt-4 text-sm">Seu cupom individual</p><p className="my-3 text-3xl font-extrabold tracking-wider">{mutation.data?.code}</p><Button type="button" variant="outline" onClick={() => { if (mutation.data?.code) void navigator.clipboard.writeText(mutation.data.code); }}>Copiar código</Button><p className="mt-3 text-sm">Informe este código, seu nome e WhatsApp no carrinho para aplicar o desconto. Uso único.</p></div> : promotion.active ? <form className="mt-7 grid gap-4 border-t pt-6" onSubmit={e => { e.preventDefault(); const parsed = promotionRegistrationSchema.safeParse({ ...contact, consent, token, visitId }); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os dados.'); return; } setError(''); mutation.mutate({ data: parsed.data }); }}><h2 className="text-xl font-bold">Seu cadastro</h2><PromotionContactFields value={contact} onChange={setContact} prefix="registration"/><div className="flex items-start gap-3"><Checkbox id="promotion-consent" checked={consent} onCheckedChange={checked => setConsent(checked === true)}/><Label htmlFor="promotion-consent" className="text-sm leading-relaxed">Autorizo a Comedoria do Tio Lú a guardar estes dados para meu cadastro e o registro de acesso à promoção.</Label></div>{(error || mutation.error) && <p role="alert" className="text-destructive">{error || mutation.error?.message}</p>}<Button size="lg" className="h-12 w-full" disabled={!visitId || !consent || mutation.isPending}>{mutation.isPending ? 'Cadastrando...' : 'Concluir cadastro'}<ArrowRight/></Button></form> : <p className="mt-6 border-t py-6">Esta promoção não aceita mais cadastros.</p>}</>}{accessError && <div className="mt-4"><p role="alert" className="text-destructive">{accessError}</p><Button variant="outline" className="mt-2" onClick={startAccess}>Tentar novamente</Button></div>}<Button className="mt-6 w-full" size="lg" variant="outline" asChild><Link to="/">Ir ao cardápio<ArrowRight/></Link></Button></div></main>;
}