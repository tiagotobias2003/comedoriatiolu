import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Bike, CheckCircle2, ClipboardList, ImagePlus, RefreshCw, Save, Settings2, Trash2, Upload } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { supabase } from "@/integrations/supabase/client";
import { getOrderAdminData, updateMenuContent, updateMenuOption, updateMenuPrice, updateNeighborhoodFee, updateOrderStatus, updateSandwichExtra } from "@/lib/ordering.functions";

const money = (cents:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(cents/100);
const statusLabels:Record<string,string>={received:"Recebido",confirmed:"Confirmado",preparing:"Em preparo",ready:"Pronto",out_for_delivery:"Saiu para entrega",completed:"Concluído",cancelled:"Cancelado"};

export function OrderingAdmin(){
  const queryClient=useQueryClient(); const getData=useServerFn(getOrderAdminData); const saveItem=useServerFn(updateMenuPrice); const saveContent=useServerFn(updateMenuContent); const saveOption=useServerFn(updateMenuOption); const saveExtra=useServerFn(updateSandwichExtra); const saveFee=useServerFn(updateNeighborhoodFee); const saveStatus=useServerFn(updateOrderStatus);
  const query=useQuery({queryKey:["ordering-admin"],queryFn:()=>getData(),refetchInterval:30000});
  const refresh=()=>queryClient.invalidateQueries({queryKey:["ordering-admin"]});
  const itemMutation=useMutation({mutationFn:saveItem,onSuccess:refresh}); const contentMutation=useMutation({mutationFn:saveContent,onSuccess:()=>{refresh();void queryClient.invalidateQueries({queryKey:["public-menu"]});}}); const feeMutation=useMutation({mutationFn:saveFee,onSuccess:refresh}); const statusMutation=useMutation({mutationFn:saveStatus,onSuccess:refresh});
  const optionMutation=useMutation({mutationFn:saveOption,onSuccess:()=>{refresh();void queryClient.invalidateQueries({queryKey:["public-menu"]});}}); const extraMutation=useMutation({mutationFn:saveExtra,onSuccess:()=>{refresh();void queryClient.invalidateQueries({queryKey:["public-menu"]});}});
  if(query.isLoading)return <div className="glass-panel mt-5 rounded-2xl p-8 text-center font-bold">Carregando operação...</div>;
  if(query.error)return <div className="glass-panel mt-5 rounded-2xl p-8"><p className="font-bold text-destructive">{query.error.message}</p><Button className="mt-4" onClick={()=>query.refetch()}><RefreshCw/>Tentar novamente</Button></div>;
  const data=query.data;
  return <section className="mt-6"><Tabs defaultValue="orders"><TabsList className="h-auto w-full justify-start overflow-x-auto rounded-xl bg-glass p-1"><TabsTrigger value="orders" className="min-h-11"><ClipboardList/> Pedidos</TabsTrigger><TabsTrigger value="menu" className="min-h-11"><Settings2/> Cardápio</TabsTrigger><TabsTrigger value="choices" className="min-h-11"><Settings2/> Opções</TabsTrigger><TabsTrigger value="extras" className="min-h-11"><Settings2/> Extras</TabsTrigger><TabsTrigger value="delivery" className="min-h-11"><Bike/> Bairros</TabsTrigger></TabsList>
    <TabsContent value="orders"><div className="glass-panel rounded-2xl p-4 sm:p-6"><div className="flex items-center justify-between"><div><p className="text-xs font-extrabold uppercase text-primary">Operação online</p><h2 className="font-display text-2xl font-bold">Pedidos recebidos</h2></div><Button variant="ghost" size="icon" onClick={()=>query.refetch()} aria-label="Atualizar"><RefreshCw/></Button></div><div className="mt-4 space-y-3">{data?.orders.length?data.orders.map((order)=><article key={order.id} className="rounded-xl border bg-card p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><p className="font-display text-xl font-bold">#{String(order.order_number).padStart(4,"0")} · {order.customer_name}</p><p className="text-sm text-muted-foreground">{order.fulfillment_type==="delivery"?"Delivery":"Retirada"} · {order.customer_phone}</p></div><strong className="text-lg text-primary">{money(order.total_cents)}</strong></div><div className="mt-3 space-y-1 text-sm">{order.order_items.map((item)=><p key={item.id}><strong>{item.quantity}×</strong> {item.item_name}</p>)}</div><div className="mt-4 flex flex-wrap gap-2">{["confirmed","preparing","ready",order.fulfillment_type==="delivery"?"out_for_delivery":"completed"].map((status)=><Button key={status} variant={order.status===status?"pos":"outline"} size="sm" disabled={statusMutation.isPending} onClick={()=>statusMutation.mutate({data:{id:order.id,status:status as "confirmed"|"preparing"|"ready"|"out_for_delivery"|"completed"}})}>{order.status===status&&<CheckCircle2/>}{statusLabels[status]}</Button>)}</div></article>):<p className="py-10 text-center text-muted-foreground">Nenhum pedido recebido ainda.</p>}</div></div></TabsContent>
    <TabsContent value="menu"><div className="glass-panel rounded-2xl p-4 sm:p-6"><h2 className="font-display text-2xl font-bold">Cardápio, fotos e preços</h2><p className="text-sm text-muted-foreground">Edite o nome, o texto, a foto, o preço e a disponibilidade.</p><div className="mt-4 divide-y">{data?.items.map((item)=><MenuEditableRow key={item.id} item={item} saving={itemMutation.isPending||contentMutation.isPending} onSavePrice={(price,available)=>itemMutation.mutateAsync({data:{id:item.id,priceCents:price,available}})} onSaveContent={(name,description,imagePath)=>contentMutation.mutateAsync({data:{id:item.id,name,description,imagePath}})}/>)}</div></div></TabsContent>
    <TabsContent value="choices"><div className="glass-panel rounded-2xl p-4 sm:p-6"><h2 className="font-display text-2xl font-bold">Guarnições e proteínas</h2><p className="text-sm text-muted-foreground">Edite os textos e a disponibilidade das escolhas do Café Regional.</p><div className="mt-4 divide-y">{data?.options.map((option)=><OptionEditableRow key={option.id} option={option} saving={optionMutation.isPending} onSave={(name,available)=>optionMutation.mutate({data:{id:option.id,name,available}})}/>)}</div></div></TabsContent>
    <TabsContent value="extras"><div className="glass-panel rounded-2xl p-4 sm:p-6"><h2 className="font-display text-2xl font-bold">Acompanhamentos e porções extras</h2><p className="text-sm text-muted-foreground">Valores demonstrativos: edite nome, texto, foto, preço e disponibilidade.</p><div className="mt-4 divide-y">{data?.extras.map((extra)=><ExtraEditableRow key={extra.id} extra={extra} saving={extraMutation.isPending} onSave={(payload)=>extraMutation.mutateAsync({data:{id:extra.id,...payload}})}/>)}</div></div></TabsContent>
    <TabsContent value="delivery"><div className="glass-panel rounded-2xl p-4 sm:p-6"><h2 className="font-display text-2xl font-bold">Taxas por bairro</h2><p className="text-sm text-muted-foreground">Ative bairros e defina o valor da entrega.</p><div className="mt-4 divide-y">{data?.neighborhoods.map((item)=><EditableRow key={item.id} name={item.name} cents={item.fee_cents} available={item.available} onSave={(fee,available)=>feeMutation.mutate({data:{id:item.id,feeCents:fee,available}})}/>)}</div></div></TabsContent>
  </Tabs></section>;
}

type AdminMenuItem = {
  id:string; name:string; description:string; image_url:string|null; image_src:string|null;
  price_cents:number; available:boolean;
};

function MenuEditableRow({item,saving,onSavePrice,onSaveContent}:{item:AdminMenuItem;saving:boolean;onSavePrice:(cents:number,available:boolean)=>Promise<unknown>;onSaveContent:(name:string,description:string,imagePath:string|null)=>Promise<unknown>}){
  const [value,setValue]=useState((item.price_cents/100).toFixed(2).replace(".",","));
  const [enabled,setEnabled]=useState(item.available);
  const [description,setDescription]=useState(item.description);
  const [name,setName]=useState(item.name);
  const [preview,setPreview]=useState<string|null>(item.image_src??null);
  const [imagePath,setImagePath]=useState<string|null>(item.image_url);
  const [file,setFile]=useState<File|null>(null);
  const [message,setMessage]=useState("");
  const inputRef=useRef<HTMLInputElement>(null);

  function chooseFile(selected:File|undefined){
    if(!selected)return;
    if(!["image/jpeg","image/png","image/webp"].includes(selected.type)){setMessage("Use uma imagem JPG, PNG ou WebP.");return;}
    if(selected.size>5*1024*1024){setMessage("A imagem deve ter no máximo 5 MB.");return;}
    if(preview?.startsWith("blob:"))URL.revokeObjectURL(preview);
    setFile(selected);setPreview(URL.createObjectURL(selected));setMessage("");
  }

  async function save(){
    setMessage("");
    let nextPath=imagePath;
    let uploadedPath:string|null=null;
    try{
      if(file){
        const extension={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type]??"jpg";
        uploadedPath=`items/${item.id}/${Date.now()}.${extension}`;
        const {error}=await supabase.storage.from("menu-items").upload(uploadedPath,file,{contentType:file.type,cacheControl:"3600",upsert:false});
        if(error)throw new Error("Não foi possível enviar a foto.");
        nextPath=uploadedPath;
      }
      await Promise.all([
        onSavePrice(Math.max(0,Math.round(Number(value.replace(",","."))*100)),enabled),
        onSaveContent(name,description,nextPath),
      ]);
      if(file&&imagePath){await supabase.storage.from("menu-items").remove([imagePath]);}
      setImagePath(nextPath);setFile(null);setMessage("Alterações salvas.");
    }catch(error){
      if(uploadedPath)await supabase.storage.from("menu-items").remove([uploadedPath]);
      setMessage(error instanceof Error?error.message:"Não foi possível salvar.");
    }
  }

  async function removeImage(){
    setMessage("");
    try{
      await onSaveContent(name,description,null);
      if(imagePath)await supabase.storage.from("menu-items").remove([imagePath]);
      if(preview?.startsWith("blob:"))URL.revokeObjectURL(preview);
      setImagePath(null);setPreview(null);setFile(null);setMessage("Foto removida.");
    }catch(error){setMessage(error instanceof Error?error.message:"Não foi possível remover a foto.");}
  }

  return <article className="grid gap-5 py-6 lg:grid-cols-[220px_1fr]">
    <div><div className="aspect-[4/3] overflow-hidden rounded-lg border bg-muted">{preview?<img src={preview} alt={`Prévia de ${item.name}`} className="h-full w-full object-cover"/>:<div className="grid h-full place-items-center text-center text-muted-foreground"><div><ImagePlus className="mx-auto size-9"/><p className="mt-2 text-xs font-semibold">Sem foto</p></div></div>}</div><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event)=>chooseFile(event.target.files?.[0])}/><div className="mt-2 grid grid-cols-2 gap-2"><Button type="button" variant="outline" size="sm" onClick={()=>inputRef.current?.click()}><Upload/>{preview?"Trocar":"Enviar"}</Button><Button type="button" variant="ghost" size="sm" disabled={!preview} onClick={removeImage}><Trash2/>Remover</Button></div><p className="mt-2 text-xs text-muted-foreground">JPG, PNG ou WebP · até 5 MB</p></div>
    <div className="space-y-4"><div className="flex flex-wrap items-start justify-between gap-3"><div className="min-w-64 flex-1"><label htmlFor={`name-${item.id}`} className="text-sm font-semibold">Nome</label><Input id={`name-${item.id}`} value={name} onChange={(event)=>setName(event.target.value)} maxLength={100} className="mt-2"/><p className="mt-1 text-xs text-muted-foreground">Preço atual: {money(item.price_cents)}</p></div><div className="flex items-center gap-2"><Switch checked={enabled} onCheckedChange={setEnabled} aria-label={`Disponibilidade de ${item.name}`}/><span className="text-xs font-bold">{enabled?"Ativo":"Pausado"}</span></div></div><div><label htmlFor={`description-${item.id}`} className="text-sm font-semibold">Descrição</label><Textarea id={`description-${item.id}`} value={description} onChange={(event)=>setDescription(event.target.value)} maxLength={500} className="mt-2 min-h-24" placeholder="Descreva os ingredientes e o preparo"/><p className="mt-1 text-right text-xs text-muted-foreground">{description.length}/500</p></div><div className="flex flex-wrap items-end justify-between gap-3"><div className="w-36"><label htmlFor={`price-${item.id}`} className="text-sm font-semibold">Preço</label><Input id={`price-${item.id}`} aria-label={`Valor de ${item.name}`} value={value} onChange={(event)=>setValue(event.target.value)} inputMode="decimal" className="mt-2"/></div><div className="flex items-center gap-3">{message&&<p role="status" className="text-sm font-semibold text-muted-foreground">{message}</p>}<Button type="button" variant="pos" disabled={saving} onClick={save}><Save/>{saving?"Salvando...":"Salvar item"}</Button></div></div></div>
  </article>;
}

function OptionEditableRow({option,saving,onSave}:{option:{id:string;name:string;option_group:string;available:boolean};saving:boolean;onSave:(name:string,available:boolean)=>void}){const [name,setName]=useState(option.name);const [enabled,setEnabled]=useState(option.available);const group={side:"Guarnição",regular_protein:"Proteína",special_protein:"Especial"}[option.option_group]??"Opção";return <div className="grid gap-3 py-4 sm:grid-cols-[130px_1fr_auto_auto] sm:items-center"><span className="text-xs font-bold uppercase text-muted-foreground">{group}</span><Input aria-label={`Nome de ${option.name}`} value={name} onChange={(event)=>setName(event.target.value)} maxLength={100}/><div className="flex items-center gap-2"><Switch checked={enabled} onCheckedChange={setEnabled}/><span className="text-xs font-bold">{enabled?"Ativa":"Pausada"}</span></div><Button size="icon" variant="pos" disabled={saving} aria-label={`Salvar ${option.name}`} onClick={()=>onSave(name,enabled)}><Save/></Button></div>}

type AdminExtra={id:string;name:string;description:string;image_url:string|null;image_src:string|null;price_cents:number;available:boolean};
function ExtraEditableRow({extra,saving,onSave}:{extra:AdminExtra;saving:boolean;onSave:(payload:{name:string;description:string;imagePath:string|null;priceCents:number;available:boolean})=>Promise<unknown>}){const [name,setName]=useState(extra.name);const [description,setDescription]=useState(extra.description);const [value,setValue]=useState((extra.price_cents/100).toFixed(2).replace(".",","));const [enabled,setEnabled]=useState(extra.available);const [preview,setPreview]=useState<string|null>(extra.image_src);const [imagePath,setImagePath]=useState<string|null>(extra.image_url);const [file,setFile]=useState<File|null>(null);const [message,setMessage]=useState("");const inputRef=useRef<HTMLInputElement>(null);function chooseFile(selected:File|undefined){if(!selected)return;if(!["image/jpeg","image/png","image/webp"].includes(selected.type)||selected.size>5*1024*1024){setMessage("Use JPG, PNG ou WebP de até 5 MB.");return}setFile(selected);setPreview(URL.createObjectURL(selected));setMessage("")}async function save(){let nextPath=imagePath;let uploaded:string|null=null;try{if(file){const extension={"image/jpeg":"jpg","image/png":"png","image/webp":"webp"}[file.type]??"jpg";uploaded=`extras/${extra.id}/${Date.now()}.${extension}`;const {error}=await supabase.storage.from("menu-items").upload(uploaded,file,{contentType:file.type});if(error)throw new Error("Não foi possível enviar a foto.");nextPath=uploaded}await onSave({name,description,imagePath:nextPath,priceCents:Math.max(0,Math.round(Number(value.replace(",","."))*100)),available:enabled});if(file&&imagePath)await supabase.storage.from("menu-items").remove([imagePath]);setImagePath(nextPath);setFile(null);setMessage("Alterações salvas.")}catch(error){if(uploaded)await supabase.storage.from("menu-items").remove([uploaded]);setMessage(error instanceof Error?error.message:"Não foi possível salvar.")}}async function remove(){await onSave({name,description,imagePath:null,priceCents:Math.max(0,Math.round(Number(value.replace(",","."))*100)),available:enabled});if(imagePath)await supabase.storage.from("menu-items").remove([imagePath]);setImagePath(null);setPreview(null);setFile(null);setMessage("Foto removida.")}return <article className="grid gap-5 py-6 lg:grid-cols-[180px_1fr]"><div><div className="aspect-[4/3] overflow-hidden rounded-lg border bg-muted">{preview?<img src={preview} alt={`Prévia de ${name}`} className="h-full w-full object-cover"/>:<div className="grid h-full place-items-center text-muted-foreground"><ImagePlus/></div>}</div><input ref={inputRef} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={(event)=>chooseFile(event.target.files?.[0])}/><div className="mt-2 grid grid-cols-2 gap-2"><Button variant="outline" size="sm" onClick={()=>inputRef.current?.click()}><Upload/>{preview?"Trocar":"Enviar"}</Button><Button variant="ghost" size="sm" disabled={!preview} onClick={remove}><Trash2/>Remover</Button></div></div><div className="space-y-3"><div className="flex gap-3"><Input value={name} onChange={(event)=>setName(event.target.value)} aria-label={`Nome de ${extra.name}`} maxLength={100}/><div className="flex items-center gap-2"><Switch checked={enabled} onCheckedChange={setEnabled}/><span className="text-xs font-bold">{enabled?"Ativo":"Pausado"}</span></div></div><Textarea value={description} onChange={(event)=>setDescription(event.target.value)} maxLength={500} aria-label={`Descrição de ${extra.name}`}/><div className="flex flex-wrap items-center justify-between gap-3"><Input className="w-36" value={value} onChange={(event)=>setValue(event.target.value)} inputMode="decimal" aria-label={`Valor de ${extra.name}`}/><div className="flex items-center gap-3">{message&&<span className="text-sm text-muted-foreground">{message}</span>}<Button variant="pos" disabled={saving} onClick={save}><Save/>Salvar extra</Button></div></div></div></article>}

function EditableRow({name,cents,available,onSave}:{name:string;cents:number;available:boolean;onSave:(cents:number,available:boolean)=>void}){
  const [value,setValue]=useState((cents/100).toFixed(2).replace(".",",")); const [enabled,setEnabled]=useState(available);
  return <div className="grid gap-3 py-4 sm:grid-cols-[1fr_130px_auto_auto] sm:items-center"><div><strong>{name}</strong><p className="text-xs text-muted-foreground">Atual: {money(cents)}</p></div><Input aria-label={`Valor de ${name}`} value={value} onChange={(event)=>setValue(event.target.value)} inputMode="decimal"/><div className="flex items-center gap-2"><Switch checked={enabled} onCheckedChange={setEnabled} aria-label={`Disponibilidade de ${name}`}/><span className="text-xs font-bold">{enabled?"Ativo":"Pausado"}</span></div><Button size="icon" variant="pos" aria-label={`Salvar ${name}`} onClick={()=>onSave(Math.max(0,Math.round(Number(value.replace(",","."))*100)),enabled)}><Save/></Button></div>;
}