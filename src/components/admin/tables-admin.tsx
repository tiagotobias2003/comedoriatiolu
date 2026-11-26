import {useState} from 'react';
import {useMutation,useQuery,useQueryClient} from '@tanstack/react-query';
import {useServerFn} from '@tanstack/react-start';
import {QRCodeCanvas} from 'qrcode.react';
import {Plus,Save,Download,Pencil,Printer} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Label} from '@/components/ui/label';
import {Switch} from '@/components/ui/switch';
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from '@/components/ui/select';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription,DialogFooter} from '@/components/ui/dialog';
import {getRestaurantTables,saveRestaurantTable} from '@/lib/tables.functions';
type Edit={id?:string;number:number;label:string;unitId:string;active:boolean};
const MENU_URL='https://comedoriatiolu.lovable.app';
export const tableUrl=(id:string)=>`${MENU_URL}/?mesa=${id}`;
export function TablesAdmin({units}:{units:{id:string;name:string}[]}){
 const client=useQueryClient(),load=useServerFn(getRestaurantTables),save=useServerFn(saveRestaurantTable);
 const q=useQuery({queryKey:['restaurant-tables'],queryFn:()=>load()});
 const [edit,setEdit]=useState<Edit|null>(null);
 const m=useMutation({mutationFn:save,onSuccess:()=>{setEdit(null);client.invalidateQueries({queryKey:['restaurant-tables']});}});
 const download=(id:string,name:string)=>{const c=document.getElementById(`qr-${id}`) as HTMLCanvasElement|null;if(!c)return;const a=document.createElement('a');a.href=c.toDataURL('image/png');a.download=`qrcode-${name.replace(/\s+/g,'-').toLowerCase()}.png`;a.click();};
 if(q.isPending)return <p className="py-6">Carregando mesas...</p>;
 if(q.error)return <p role="alert" className="py-6 text-destructive">{q.error.message}</p>;
 const tables=q.data??[];
 const next=Math.max(0,...tables.map(t=>t.number))+1;
 return <div className="py-4"><div className="mb-4 flex flex-wrap justify-between gap-2 print:hidden"><p className="text-sm text-muted-foreground">Cada QR Code abre o cardápio já com a mesa indicada no pedido.</p><div className="flex gap-2"><Button variant="outline" onClick={()=>window.print()}><Printer/>Imprimir todos</Button><Button onClick={()=>{m.reset();setEdit({number:next,label:`Mesa ${next}`,unitId:'none',active:true});}}><Plus/>Nova mesa</Button></div></div>
 <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">{tables.map(t=><article key={t.id} className={`rounded-lg border bg-card p-4 text-center ${t.active?'':'opacity-60'}`}><h3 className="text-lg font-bold">{t.label}</h3><p className="text-xs text-muted-foreground">{t.active?'Ativa':'Pausada'}{t.unit_id?` · ${units.find(u=>u.id===t.unit_id)?.name??''}`:''}</p><div className="my-3 flex justify-center rounded-md bg-card p-2"><QRCodeCanvas id={`qr-${t.id}`} value={tableUrl(t.id)} size={180} marginSize={2}/></div><div className="flex justify-center gap-2 print:hidden"><Button size="sm" variant="outline" onClick={()=>download(t.id,t.label)}><Download/>Baixar</Button><Button size="sm" variant="outline" onClick={()=>{m.reset();setEdit({id:t.id,number:t.number,label:t.label,unitId:t.unit_id??'none',active:t.active});}}><Pencil/>Editar</Button></div></article>)}</div>
 <Dialog open={edit!==null} onOpenChange={o=>{if(!o&&!m.isPending)setEdit(null);}}><DialogContent><DialogHeader><DialogTitle>{edit?.id?'Editar mesa':'Nova mesa'}</DialogTitle><DialogDescription>O QR Code continua o mesmo ao editar a mesa.</DialogDescription></DialogHeader>{edit&&<form className="grid gap-4" onSubmit={e=>{e.preventDefault();m.mutate({data:{...(edit.id?{id:edit.id}:{}),number:edit.number,label:edit.label,unitId:edit.unitId==='none'?null:edit.unitId,active:edit.active}});}}><div><Label htmlFor="t-num">Número</Label><Input id="t-num" type="number" min={1} required value={edit.number} onChange={e=>setEdit({...edit,number:Number(e.target.value)})}/></div><div><Label htmlFor="t-label">Nome exibido</Label><Input id="t-label" maxLength={60} value={edit.label} onChange={e=>setEdit({...edit,label:e.target.value})}/></div><Select value={edit.unitId} onValueChange={v=>setEdit({...edit,unitId:v})}><SelectTrigger aria-label="Unidade da mesa"><SelectValue/></SelectTrigger><SelectContent><SelectItem value="none">Sem unidade</SelectItem>{units.map(u=><SelectItem key={u.id} value={u.id}>{u.name}</SelectItem>)}</SelectContent></Select><Label className="flex items-center gap-3"><Switch checked={edit.active} onCheckedChange={active=>setEdit({...edit,active})}/>Mesa ativa</Label>{m.error&&<p role="alert" className="text-destructive">{m.error.message}</p>}<DialogFooter><Button type="button" variant="outline" onClick={()=>setEdit(null)}>Cancelar</Button><Button disabled={m.isPending}><Save/>{m.isPending?'Salvando...':'Salvar mesa'}</Button></DialogFooter></form>}</DialogContent></Dialog></div>;
}
