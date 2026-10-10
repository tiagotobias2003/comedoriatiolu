import { Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const money = (cents: number) => new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" }).format(cents / 100);

export function PlateCartSelection({ options, quantities, setQuantities, notes, setNotes }: {
  options: Array<{ id: string; name: string; price_cents: number }>;
  quantities: Record<string, number>;
  setQuantities: (value: Record<string, number>) => void;
  notes: string;
  setNotes: (value: string) => void;
}) {
  const selected = options.filter((option) => (quantities[option.id] ?? 0) > 0);
  if (!selected.length) return null;
  return <section aria-label="Itens selecionados do prato" className="mb-5 border-b pb-5">
    <h3 className="font-menu-display text-xl font-bold">Itens selecionados · Café regional</h3>
    <div className="divide-y">{selected.map((option) => {
      const quantity = quantities[option.id] ?? 0;
      return <div key={option.id} className="py-4">
        <div className="flex justify-between gap-3"><div className="min-w-0"><p className="font-bold">{option.name}</p><p className="text-sm text-muted-foreground">{quantity} × {money(option.price_cents)}</p></div><strong className="shrink-0 text-primary">{money(option.price_cents * quantity)}</strong></div>
        <div className="mt-2 flex items-center gap-2">
          <Button variant="outline" size="icon" aria-label={`Retirar ${option.name}`} onClick={() => setQuantities({ ...quantities, [option.id]: Math.max(0, quantity - 1) })}><Minus /></Button>
          <span className="w-8 text-center font-bold">{quantity}</span>
          <Button variant="outline" size="icon" aria-label={`Adicionar mais ${option.name}`} onClick={() => setQuantities({ ...quantities, [option.id]: quantity + 1 })}><Plus /></Button>
          <Button variant="ghost" size="icon" aria-label={`Remover ${option.name}`} onClick={() => setQuantities({ ...quantities, [option.id]: 0 })}><Trash2 /></Button>
        </div>
      </div>;
    })}</div>
    <Label htmlFor="plate-notes">Observação do prato</Label>
    <Textarea id="plate-notes" value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-2" placeholder="Ex.: sem cebola" maxLength={240} />
  </section>;
}