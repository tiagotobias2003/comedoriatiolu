import { useState } from 'react';
import type { z } from 'zod';
import { supabase } from '@/integrations/supabase/client';
import { PromotionImageField } from './promotion-image-field';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { QRCodeCanvas } from 'qrcode.react';
import { Plus, Download, Pencil, Users, Save, ExternalLink, ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { getPromotions, savePromotion, getPromotionVisits, getPromotionCustomers, savePromotionCustomer } from '@/lib/promotions.functions';
import { promotionSchema, promotionContactEditSchema } from '@/lib/promotion-rules';
import { PromotionContactFields, type PromotionContact } from '@/components/menu/promotion-contact-fields';

type Promotion = { id: string; token: string; name: string; description: string; active: boolean; image_path: string | null; image_src: string | null };
type Edit = { id?: string; name: string; description: string; active: boolean; image_path: string | null; image_src: string | null };
const urlFor = (token: string) => `https://comedoriatiolu.lovable.app/promocao/${token}`;
const dateTime = (value: string) => new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'medium', timeZone: 'America/Maceio' }).format(new Date(value));
export function PromotionsAdmin() {
  const client = useQueryClient(), load = useServerFn(getPromotions), save = useServerFn(savePromotion);
  const query = useQuery({ queryKey: ['promotions'], queryFn: () => load() });
  const [edit, setEdit] = useState<Edit | null>(null), [view, setView] = useState<Promotion | null>(null), [error, setError] = useState('');
  const [imageFile, setImageFile] = useState<File | null>(null);
  const mutation = useMutation({ mutationFn: async (input: { data: z.infer<typeof promotionSchema> }) => {
    let uploaded: string | null = null;
    try {
      if (imageFile) {
        const user = await supabase.auth.getUser();
        if (!user.data.user) throw new Error('Entre novamente para enviar a imagem.');
        const extension = imageFile.type === 'image/jpeg' ? 'jpg' : imageFile.type === 'image/png' ? 'png' : 'webp';
        const path = `${user.data.user.id}/${crypto.randomUUID()}.${extension}`;
        const result = await supabase.storage.from('promotion-images').upload(path, imageFile, { contentType: imageFile.type, upsert: false });
        if (result.error) throw new Error('Não foi possível enviar a imagem. Tente novamente.');
        uploaded = path;
      }
      return await save({ data: { ...input.data, ...(uploaded ? { image_path: uploaded } : {}) } });
    } catch (error) {
      if (uploaded) await supabase.storage.from('promotion-images').remove([uploaded]);
      throw error;
    }
  }, onSuccess: () => { setEdit(null); setImageFile(null); void client.invalidateQueries({ queryKey: ['promotions'] }); void client.invalidateQueries({ queryKey: ['public-promotion'] }); } });
  const download = (p: Promotion) => {
    const canvas = document.getElementById(`promo-qr-${p.id}`);
    if (!(canvas instanceof HTMLCanvasElement)) return;
    const link = document.createElement('a'); link.href = canvas.toDataURL('image/png'); link.download = `promocao-${p.id}.png`; link.click();
  };
  return <div className="py-4"><div className="mb-5 flex flex-wrap items-center justify-between gap-3"><h3 className="text-xl font-bold">Código Promocional</h3><Button onClick={() => { mutation.reset(); setError(''); setImageFile(null); setEdit({ name: '', description: '', active: true, image_path: null, image_src: null }); }}><Plus/>Novo código promocional</Button></div>
    {query.isPending && <p>Carregando promoções...</p>}{query.error && <p role="alert" className="text-destructive">{query.error.message}</p>}
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{query.data?.map(p => <article key={p.id} className="min-w-0 rounded-lg border bg-card p-4"><div className="flex items-start justify-between gap-2"><h4 className="break-words font-bold">{p.name}</h4><span className={`shrink-0 text-sm font-semibold ${p.active ? 'text-primary' : 'text-muted-foreground'}`}>{p.active ? 'Ativa' : 'Encerrada'}</span></div><p className="mt-2 whitespace-pre-wrap break-words text-sm text-muted-foreground">{p.description}</p><div className="my-4 flex justify-center"><QRCodeCanvas id={`promo-qr-${p.id}`} value={urlFor(p.token)} size={180} marginSize={3}/></div><div className="flex flex-wrap justify-center gap-2"><Button size="sm" variant="outline" onClick={() => download(p)}><Download/>Baixar QR</Button><Button size="sm" variant="outline" onClick={() => { mutation.reset(); setError(''); setImageFile(null); setEdit({ id: p.id, name: p.name, description: p.description, active: p.active, image_path: p.image_path, image_src: p.image_src }); }}><Pencil/>Editar</Button><Button size="sm" variant="outline" onClick={() => setView(p)}><Users/>Acessos</Button><Button size="sm" variant="ghost" asChild><a href={urlFor(p.token)} target="_blank" rel="noopener noreferrer"><ExternalLink/>Abrir promoção</a></Button></div></article>)}</div>
    {query.data?.length === 0 && <p className="py-8 text-muted-foreground">Nenhum código promocional cadastrado.</p>}
    <Dialog open={edit !== null} onOpenChange={open => { if (!open && !mutation.isPending) setEdit(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>{edit?.id ? 'Editar promoção' : 'Novo código promocional'}</DialogTitle><DialogDescription>O QR Code permanece o mesmo ao editar ou encerrar a promoção.</DialogDescription></DialogHeader>{edit && <form className="grid gap-4" onSubmit={e => { e.preventDefault(); const parsed = promotionSchema.safeParse({ ...(edit.id ? { id: edit.id } : {}), name: edit.name, description: edit.description, active: edit.active, image_path: edit.image_path }); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os dados.'); return; } setError(''); mutation.mutate({ data: parsed.data }); }}><div><Label htmlFor="promo-name">Nome da promoção</Label><Input id="promo-name" required minLength={2} maxLength={100} value={edit.name} onChange={e => setEdit({ ...edit, name: e.target.value })}/></div><div><Label htmlFor="promo-description">Descrição da promoção</Label><Textarea id="promo-description" maxLength={1000} value={edit.description} onChange={e => setEdit({ ...edit, description: e.target.value })}/></div><PromotionImageField file={imageFile} src={edit.image_src} disabled={mutation.isPending} onError={setError} onChange={file => { setImageFile(file); if (!file) setEdit({ ...edit, image_path: null, image_src: null }); }}/><Label className="flex items-center gap-3"><Switch checked={edit.active} onCheckedChange={active => setEdit({ ...edit, active })}/>{edit.active ? 'Promoção ativa' : 'Promoção encerrada'}</Label>{(error || mutation.error) && <p role="alert" className="text-destructive">{error || mutation.error?.message}</p>}<DialogFooter><Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => setEdit(null)}>Cancelar</Button><Button disabled={mutation.isPending}><Save/>{mutation.isPending ? 'Salvando...' : 'Salvar promoção'}</Button></DialogFooter></form>}</DialogContent></Dialog>
    <Dialog open={view !== null} onOpenChange={open => { if (!open) setView(null); }}><DialogContent className="max-h-[90dvh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>Acessos · {view?.name}</DialogTitle><DialogDescription>Situação atual: {view?.active ? 'Ativa' : 'Encerrada'}. Horários de Maceió. Acessos sem cadastro não têm contato identificado.</DialogDescription></DialogHeader>{view && <PromotionVisits key={view.id} promotionId={view.id}/>}</DialogContent></Dialog>
  </div>;
}
function Pagination({ page, count, change }: { page: number; count: number; change: (page: number) => void }) {
  return <div className="mt-4 flex items-center justify-between gap-3"><span className="text-sm text-muted-foreground">{count} registro(s) · Página {page + 1}</span><div className="flex gap-2"><Button size="icon" variant="outline" aria-label="Página anterior" disabled={page === 0} onClick={() => change(page - 1)}><ChevronLeft/></Button><Button size="icon" variant="outline" aria-label="Próxima página" disabled={(page + 1) * 50 >= count} onClick={() => change(page + 1)}><ChevronRight/></Button></div></div>;
}
function PromotionVisits({ promotionId }: { promotionId: string }) {
  const [page, setPage] = useState(0), load = useServerFn(getPromotionVisits);
  const query = useQuery({ queryKey: ['promotion-visits', promotionId, page], queryFn: () => load({ data: { promotionId, page } }), refetchInterval: 15000 });
  if (query.isPending) return <p>Carregando acessos...</p>;
  if (query.error) return <p role="alert" className="text-destructive">{query.error.message}</p>;
  return <div><div className="divide-y">{query.data?.visits.map(v => <div key={v.id} className="py-3"><p className="font-semibold">{v.promotion_customers?.name ?? 'Visitante sem cadastro'}</p><p className="text-sm">Acesso: {dateTime(v.accessed_at)} · {v.active_at_access ? 'Ativa no acesso' : 'Encerrada no acesso'}</p>{v.promotion_customers && <><p className="break-words text-sm">WhatsApp: {v.promotion_customers.phone}{v.promotion_customers.email ? ` · ${v.promotion_customers.email}` : ''}</p><p className="break-words text-sm text-muted-foreground">{v.promotion_customers.address}</p>{v.registered_at && <p className="text-xs text-muted-foreground">Cadastro: {dateTime(v.registered_at)}</p>}</>}</div>)}</div>{query.data?.count === 0 && <p className="py-5 text-muted-foreground">Nenhum acesso registrado.</p>}<Pagination page={page} count={query.data?.count ?? 0} change={setPage}/></div>;
}
export function PromotionCustomers({ search }: { search: string }) {
  const client = useQueryClient(), load = useServerFn(getPromotionCustomers), save = useServerFn(savePromotionCustomer);
  const [page, setPage] = useState(0), [edit, setEdit] = useState<(PromotionContact & { id: string }) | null>(null), [error, setError] = useState('');
  const query = useQuery({ queryKey: ['promotion-customers', search, page], queryFn: () => load({ data: { search: search.slice(0, 100), page } }) });
  const mutation = useMutation({ mutationFn: save, onSuccess: () => { setEdit(null); void client.invalidateQueries({ queryKey: ['promotion-customers'] }); void client.invalidateQueries({ queryKey: ['promotion-visits'] }); } });
  return <div className="mb-6 border-b pb-6"><h3 className="mb-3 text-lg font-bold">Clientes dos códigos promocionais</h3>{query.isPending && <p>Carregando clientes...</p>}{query.error && <p role="alert" className="text-destructive">{query.error.message}</p>}<div className="divide-y">{query.data?.customers.map(c => <div className="flex flex-wrap items-center justify-between gap-3 py-4" key={c.id}><div className="min-w-0"><h4 className="break-words font-bold">{c.name}</h4><p className="break-words text-sm">{c.phone}{c.email ? ` · ${c.email}` : ''}</p><p className="break-words text-sm text-muted-foreground">{c.address}</p><p className="text-xs text-muted-foreground">Cadastrado em {dateTime(c.created_at)}</p></div><Button variant="outline" onClick={() => { mutation.reset(); setError(''); setEdit({ id: c.id, name: c.name, phone: c.phone, address: c.address, email: c.email }); }}><Pencil/>Editar dados</Button></div>)}</div>{query.data?.count === 0 && <p className="py-4 text-muted-foreground">Nenhum cliente de promoção encontrado.</p>}<Pagination page={page} count={query.data?.count ?? 0} change={setPage}/><Dialog open={edit !== null} onOpenChange={open => { if (!open && !mutation.isPending) setEdit(null); }}><DialogContent className="max-h-[90dvh] overflow-y-auto"><DialogHeader><DialogTitle>Editar cliente da promoção</DialogTitle><DialogDescription>Dados de contato do cadastro promocional.</DialogDescription></DialogHeader>{edit && <form className="grid gap-4" onSubmit={e => { e.preventDefault(); const parsed = promotionContactEditSchema.safeParse(edit); if (!parsed.success) { setError(parsed.error.issues[0]?.message ?? 'Confira os dados.'); return; } setError(''); mutation.mutate({ data: parsed.data }); }}><PromotionContactFields prefix="promo-client" value={edit} onChange={value => setEdit({ ...value, id: edit.id })}/>{(error || mutation.error) && <p role="alert" className="text-destructive">{error || mutation.error?.message}</p>}<DialogFooter><Button type="button" variant="outline" disabled={mutation.isPending} onClick={() => setEdit(null)}>Cancelar</Button><Button disabled={mutation.isPending}><Save/>Salvar dados</Button></DialogFooter></form>}</DialogContent></Dialog></div>;
}