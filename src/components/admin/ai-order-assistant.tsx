import { useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Camera, Check, Mic, Sparkles, Square, Undo2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { interpretOrder, type AiOrderLine } from "@/lib/ai-order.functions";

export type AssistantPending = { count: number; keys: string[] };

function toBase64(blob:Blob){return new Promise<string>((ok,fail)=>{const r=new FileReader();r.onload=()=>ok(String(r.result));r.onerror=fail;r.readAsDataURL(blob);});}
async function shrinkImage(file:File){const url=URL.createObjectURL(file);const img=new Image();await new Promise((ok,fail)=>{img.onload=ok;img.onerror=fail;img.src=url;});const scale=Math.min(1,1600/Math.max(img.width,img.height));const c=document.createElement("canvas");c.width=img.width*scale;c.height=img.height*scale;c.getContext("2d")?.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(url);return c.toDataURL("image/jpeg",0.85);}

export function AiOrderAssistant({onAdd,pending,confirmDisabled,confirmHint,onConfirm,onUndo}:{onAdd:(lines:AiOrderLine[])=>AssistantPending;pending:AssistantPending|null;confirmDisabled:boolean;confirmHint?:string|undefined;onConfirm:()=>void;onUndo:()=>void}){
  const interpret=useServerFn(interpretOrder);
  const [text,setText]=useState(""),[image,setImage]=useState<string|null>(null),[audio,setAudio]=useState<Blob|null>(null),[recording,setRecording]=useState(false),[result,setResult]=useState<string|null>(null);
  const recorder=useRef<MediaRecorder|null>(null),fileRef=useRef<HTMLInputElement>(null);
  const run=useMutation({mutationFn:async()=>{const audioData=audio?(await toBase64(audio)).split(",")[1]:undefined;return interpret({data:{text,imageDataUrl:image??undefined,audioBase64:audioData,audioMime:audio?.type}});},onSuccess:(r)=>{const added=onAdd(r.lines);setResult([r.heard&&`Ouvi: "${r.heard}"`,r.message,`${added.count} item(ns) colocados na venda.`,r.unmatched.length?`Não encontrei no cardápio: ${r.unmatched.join(", ")}.`:""].filter(Boolean).join("\n"));setText("");setImage(null);setAudio(null);}});
  async function toggleRecord(){if(recording){recorder.current?.stop();return;}try{const stream=await navigator.mediaDevices.getUserMedia({audio:true});const rec=new MediaRecorder(stream);const chunks:Blob[]=[];rec.ondataavailable=(e)=>chunks.push(e.data);rec.onstop=()=>{stream.getTracks().forEach(t=>t.stop());setAudio(new Blob(chunks,{type:rec.mimeType||"audio/webm"}));setRecording(false);};rec.start();recorder.current=rec;setRecording(true);}catch{setResult("Não consegui usar o microfone. Libere o acesso no navegador.");}}
  return <section className="mt-4 rounded-lg border bg-card p-4"><div className="flex items-center gap-2"><Sparkles className="size-5 text-primary"/><h3 className="font-bold">Assistente de pedidos</h3></div><p className="mt-1 text-sm text-muted-foreground">Fale, fotografe a comanda ou escreva o pedido. O assistente coloca os itens na venda para você conferir.</p>
    <Textarea className="mt-3" rows={2} value={text} onChange={(e)=>setText(e.target.value)} placeholder="Ex.: 2 cuscuz com charque e ovo, 1 X-frango com bacon extra e 1 suco"/>
    <div className="mt-3 flex flex-wrap items-center gap-2">
      <Button type="button" variant={recording?"destructive":"outline"} onClick={toggleRecord}>{recording?<><Square/>Parar gravação</>:<><Mic/>Gravar áudio</>}</Button>
      <Button type="button" variant="outline" onClick={()=>fileRef.current?.click()}><Camera/>Foto do pedido</Button>
      <input ref={fileRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={async(e)=>{const f=e.target.files?.[0];if(f)setImage(await shrinkImage(f));e.target.value="";}}/>
      <Button type="button" variant="pos" disabled={run.isPending||recording||(!text.trim()&&!image&&!audio)} onClick={()=>{setResult(null);run.mutate();}}><Sparkles/>{run.isPending?"Interpretando...":"Montar pedido"}</Button>
    </div>
    {(image||audio)&&<div className="mt-3 flex flex-wrap items-center gap-3 text-sm">{image&&<span className="relative"><img src={image} alt="Foto do pedido" className="h-16 rounded-md border object-cover"/><button type="button" aria-label="Remover foto" className="absolute -right-2 -top-2 rounded-full bg-background p-0.5 shadow" onClick={()=>setImage(null)}><X className="size-3"/></button></span>}{audio&&<span className="flex items-center gap-2"><audio controls src={URL.createObjectURL(audio)} className="h-8"/><Button size="icon" variant="ghost" aria-label="Remover áudio" onClick={()=>setAudio(null)}><X/></Button></span>}</div>}
    {run.error&&<p className="mt-3 text-sm font-bold text-destructive">{run.error.message}</p>}
    {result&&<p className="mt-3 whitespace-pre-line rounded-md bg-secondary p-3 text-sm">{result}</p>}
    {pending&&<div className="mt-3 rounded-lg border-2 border-primary/50 bg-secondary/60 p-3">
      <p className="text-sm font-bold">{pending.count} item(ns) do assistente na venda. Confira e confirme para finalizar.</p>
      {confirmHint&&<p className="mt-1 text-xs font-semibold text-muted-foreground">{confirmHint}</p>}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button type="button" variant="pos" size="touch" disabled={confirmDisabled} onClick={onConfirm}><Check/>Confirmar e enviar para aprovação</Button>
        <Button type="button" variant="outline" onClick={onUndo}><Undo2/>Desfazer itens do assistente</Button>
      </div>
    </div>}
  </section>;
}
