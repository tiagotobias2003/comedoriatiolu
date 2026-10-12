import {Banknote,Calculator,Check,Delete} from "lucide-react";
import {Button} from "@/components/ui/button";
import {Input} from "@/components/ui/input";
import {Label} from "@/components/ui/label";
import {cashChange} from "@/lib/cash-change";

const money=(c:number)=>new Intl.NumberFormat("pt-BR",{style:"currency",currency:"BRL"}).format(c/100);
export function ChangeCalculator({total,otherPayments,received,setReceived,onApply,disabled}:{total:number;otherPayments:number;received:string;setReceived:(value:string)=>void;onApply:(due:number)=>void;disabled:boolean}){
 const receivedCents=Math.max(0,Math.round((Number(received.replace(",","."))||0)*100));
 const result=cashChange(total,otherPayments,receivedCents);
 function key(value:string){
   const current=received.replace(".",",");
   if(value===","){if(!current.includes(","))setReceived(`${current||"0"},`);return;}
   if(current.includes(",")&&(current.split(",")[1]?.length??0)>=2)return;
   setReceived(current==="0"?value:current+value);
 }
 return <section aria-label="Calculadora de troco" className="mt-4 border-t pt-4">
  <h3 className="flex items-center gap-2 text-sm font-bold"><Calculator className="size-4"/>Calculadora de troco</h3>
  <div className="mt-2 flex justify-between text-sm"><span>A pagar em dinheiro</span><strong>{money(result.dueCents)}</strong></div>
  <Label htmlFor="cash-received" className="mt-3 block">Dinheiro recebido (R$)</Label>
  <Input id="cash-received" className="mt-2 h-12 text-lg font-bold" inputMode="decimal" placeholder="0,00" value={received} onChange={(e)=>{const value=e.target.value;if(/^\d{0,9}([,.]\d{0,2})?$/.test(value))setReceived(value)}}/>
  <div className="mt-2 grid grid-cols-4 gap-2">{[10,20,50,100].map((amount)=><Button key={amount} variant="outline" size="sm" onClick={()=>setReceived(`${amount},00`)}>R$ {amount}</Button>)}</div>
  <div className="mt-2 grid grid-cols-3 gap-2">{["7","8","9","4","5","6","1","2","3",",","0"].map((value)=><Button key={value} variant="outline" className="h-9" onClick={()=>key(value)} aria-label={`Digitar ${value}`}>{value}</Button>)}<Button variant="outline" className="h-9" aria-label="Apagar último dígito" title="Apagar último dígito" onClick={()=>setReceived(received.slice(0,-1))}><Delete className="size-4"/></Button></div>
  <div role="status" aria-live="polite" className="mt-3 rounded-lg bg-accent px-4 py-3 text-accent-foreground"><p className="flex items-center gap-2 text-sm font-bold uppercase"><Banknote className="size-4"/>Troco a devolver</p><strong className="mt-1 block break-words text-3xl">{money(result.changeCents)}</strong></div>
  {received&&result.missingCents>0&&<p className="mt-2 text-sm font-bold text-destructive">Faltam {money(result.missingCents)} em dinheiro.</p>}
  {otherPayments>total&&<p className="mt-2 text-sm font-bold text-destructive">Os outros pagamentos ultrapassam o total.</p>}
  <Button variant="outline" className="mt-3 w-full" disabled={disabled||!result.canApply} onClick={()=>onApply(result.dueCents)}><Check/>Aplicar pagamento em dinheiro</Button>
 </section>;
}