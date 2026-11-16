import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { employeeAccess } from "@/lib/access";

export type AiOrderLine={menuItemId:string;quantity:number;selectionIds:string[];extraIds:string[];notes:string};

const input=z.object({text:z.string().trim().max(2000).default(""),imageDataUrl:z.string().max(8_000_000).regex(/^data:image\/(png|jpe?g|webp|gif);base64,/).optional(),audioBase64:z.string().max(12_000_000).optional(),audioMime:z.string().max(60).optional()});

export const interpretOrder=createServerFn({method:"POST"}).middleware([requireSupabaseAuth]).inputValidator((v)=>input.parse(v)).handler(async({data,context})=>{
  await employeeAccess(context,"counter");
  const {generateResponse,transcribeAudio,GatewayError}=await import("@lovable.dev/ai-gateway");
  try{
    let heard="";
    if(data.audioBase64){
      const bytes=Uint8Array.from(atob(data.audioBase64),(c)=>c.charCodeAt(0));
      const mime=data.audioMime||"audio/webm";
      const result:any=await transcribeAudio({model:"openai/gpt-transcribe",file:new File([bytes],`pedido.${mime.includes("mp4")?"mp4":mime.includes("ogg")?"ogg":"webm"}`,{type:mime}),language:"pt"});
      heard=typeof result==="string"?result:(result?.text??"");
    }
    const request=[data.text,heard].filter(Boolean).join("\n");
    if(!request&&!data.imageDataUrl)throw new Error("Envie uma foto, um áudio ou um texto com o pedido.");
    const [items,options,extras]=await Promise.all([
      context.supabase.from("menu_items").select("id,name,category,slug").eq("available",true),
      context.supabase.from("menu_options").select("id,name,option_group").eq("available",true),
      context.supabase.from("sandwich_extras").select("id,name,applies_to").eq("available",true),
    ]);
    if(items.error||options.error||extras.error)throw new Error("Não foi possível ler o cardápio.");
    const catalog=JSON.stringify({itens:items.data,opcoes_do_prato:options.data,extras:extras.data});
    const instructions=`Você é o assistente do balcão da Comedoria do Tio Lú. Converta o pedido do cliente (texto, transcrição de áudio ou foto de comanda/anotação) em itens do cardápio abaixo. Use SOMENTE ids do catálogo. O item com slug "prato-tradicional" (Café Regional/monte seu prato) recebe as guarnições e acompanhamentos em selectionIds (ids de opcoes_do_prato). Extras (adicionais) vão em extraIds e só valem para a categoria em applies_to. Agrupe quantidades iguais. Se algo não existir no cardápio, não invente: cite em "unmatched". Em "message" escreva em português um resumo curto para o operador conferir.\nCATÁLOGO: ${catalog}`;
    const content:any[]=[{type:"input_text",text:request?`Pedido: ${request}`:"Leia o pedido na imagem."}];
    if(data.imageDataUrl)content.push({type:"input_image",image_url:data.imageDataUrl,detail:"auto"});
    const response:any=await generateResponse({model:"openai/gpt-6-astra",instructions,input:[{role:"user",content}],text:{format:{type:"json_schema",name:"pedido",strict:true,schema:{type:"object",additionalProperties:false,required:["lines","unmatched","message"],properties:{message:{type:"string"},unmatched:{type:"array",items:{type:"string"}},lines:{type:"array",items:{type:"object",additionalProperties:false,required:["menuItemId","quantity","selectionIds","extraIds","notes"],properties:{menuItemId:{type:"string"},quantity:{type:"integer"},selectionIds:{type:"array",items:{type:"string"}},extraIds:{type:"array",items:{type:"string"}},notes:{type:"string"}}}}}}}}} as any);
    const raw=response.output_text??response.output?.flatMap((o:any)=>o.content??[]).find((c:any)=>c.type==="output_text")?.text??"{}";
    const parsed=JSON.parse(raw) as {lines:AiOrderLine[];unmatched:string[];message:string};
    const itemIds=new Set((items.data??[]).map(i=>i.id)),optionIds=new Set((options.data??[]).map(o=>o.id)),extraIds=new Set((extras.data??[]).map(e=>e.id));
    const lines=(parsed.lines??[]).filter(l=>itemIds.has(l.menuItemId)).map(l=>({menuItemId:l.menuItemId,quantity:Math.min(20,Math.max(1,Math.round(l.quantity||1))),selectionIds:l.selectionIds.filter(id=>optionIds.has(id)),extraIds:l.extraIds.filter(id=>extraIds.has(id)),notes:(l.notes??"").slice(0,240)}));
    return {lines,unmatched:parsed.unmatched??[],message:parsed.message??"",heard};
  }catch(error){
    if(error instanceof GatewayError){
      if(error.httpStatus===429)throw new Error("Muitos pedidos ao assistente agora. Tente em alguns segundos.");
      if(error.httpStatus===402)throw new Error("Os créditos de IA acabaram. Peça ao administrador para recarregar.");
      console.error("AI order error",error.code,error.ids);
      throw new Error("O assistente não conseguiu entender agora. Tente novamente.");
    }
    throw error;
  }
});
