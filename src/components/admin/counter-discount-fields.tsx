import { BadgePercent, Gift, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';

export type CounterDiscountType = 'fixed' | 'percent';
export type CounterCouponQuote = { code: string; discountCents: number; promotionName: string };

type Props = {
  subtotal: number;
  couponInput: string;
  appliedCode: string;
  customerName: string;
  customerPhone: string;
  coupon: CounterCouponQuote | null;
  couponPending: boolean;
  couponError: string | null;
  manualType: CounterDiscountType;
  manualValue: string;
  onCouponInputChange: (value: string) => void;
  onApplyCoupon: () => void;
  onRemoveCoupon: () => void;
  onManualTypeChange: (value: CounterDiscountType) => void;
  onManualValueChange: (value: string) => void;
};

const money = (cents: number) => new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(cents / 100);

export function CounterDiscountFields({
  subtotal, couponInput, appliedCode, customerName, customerPhone, coupon, couponPending, couponError,
  manualType, manualValue, onCouponInputChange, onApplyCoupon, onRemoveCoupon, onManualTypeChange, onManualValueChange,
}: Props) {
  const canApply = Boolean(couponInput.trim() && customerName.trim() && customerPhone.replace(/\D/g, '').length >= 10 && subtotal > 0 && !couponPending);
  return <section aria-label="Cupom e desconto" className="mt-5 rounded-lg border bg-muted/30 p-4">
    <h3 className="flex items-center gap-2 text-sm font-bold"><Gift className="size-4 text-primary"/>Cupom promocional</h3>
    <div className="mt-2 flex flex-col gap-2 sm:flex-row">
      <div className="min-w-0 flex-1">
        <Label htmlFor="counter-coupon-code" className="sr-only">Código promocional</Label>
        <Input id="counter-coupon-code" value={couponInput} maxLength={50} placeholder="Digite o código do cliente" onChange={(event) => onCouponInputChange(event.target.value.toUpperCase())}/>
      </div>
      <Button type="button" variant="outline" disabled={!canApply} onClick={onApplyCoupon}><Gift/>Aplicar cupom</Button>
    </div>
    <p className="mt-2 text-xs text-muted-foreground">Informe o nome e o WhatsApp cadastrados na promoção para validar o código.</p>
    {appliedCode && couponPending && <p role="status" className="mt-2 text-sm">Validando cupom...</p>}
    {couponError && <p role="alert" className="mt-2 text-sm text-destructive">{couponError}</p>}
    {coupon && !couponPending && <p role="status" className="mt-2 text-sm font-bold text-primary">Cupom aplicado: {coupon.promotionName} · Desconto de {money(coupon.discountCents)}</p>}
    {appliedCode && <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={onRemoveCoupon}><X/>Remover cupom</Button>}

    <div className="mt-4 border-t pt-4">
      <h3 className="flex items-center gap-2 text-sm font-bold"><BadgePercent className="size-4 text-primary"/>Desconto manual</h3>
      <div className="mt-2 grid grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)] gap-2">
        <Select value={manualType} onValueChange={(value) => onManualTypeChange(value as CounterDiscountType)} disabled={Boolean(appliedCode)}>
          <SelectTrigger aria-label="Tipo de desconto"><SelectValue/></SelectTrigger>
          <SelectContent><SelectItem value="fixed">R$ · valor fixo</SelectItem><SelectItem value="percent">% · percentual</SelectItem></SelectContent>
        </Select>
        <div>
          <Label htmlFor="counter-discount-value" className="sr-only">Valor do desconto</Label>
          <Input id="counter-discount-value" aria-label="Valor do desconto" value={manualValue} disabled={Boolean(appliedCode)} inputMode="decimal" placeholder={manualType === 'fixed' ? 'Ex.: 5,00' : 'Ex.: 10'} onChange={(event) => onManualValueChange(event.target.value)}/>
        </div>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Use um cupom ou um desconto manual. O desconto é calculado sobre o subtotal e não pode deixar o total negativo.</p>
      {appliedCode && <p className="mt-2 text-xs font-bold text-primary">Remova o cupom para usar o desconto manual.</p>}
    </div>
  </section>;
}
