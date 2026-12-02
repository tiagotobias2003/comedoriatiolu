import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
export type PromotionContact = { name: string; address: string; phone: string; email: string };
export function PromotionContactFields({ value, onChange, prefix }: { value: PromotionContact; onChange: (value: PromotionContact) => void; prefix: string }) {
  return <><div><Label htmlFor={`${prefix}-name`}>Nome</Label><Input id={`${prefix}-name`} required minLength={2} maxLength={100} autoComplete="name" value={value.name} onChange={e => onChange({ ...value, name: e.target.value })}/></div>
    <div><Label htmlFor={`${prefix}-address`}>Endereço</Label><Input id={`${prefix}-address`} required minLength={2} maxLength={240} autoComplete="street-address" value={value.address} onChange={e => onChange({ ...value, address: e.target.value })}/></div>
    <div><Label htmlFor={`${prefix}-phone`}>WhatsApp com DDD</Label><Input id={`${prefix}-phone`} type="tel" required maxLength={24} autoComplete="tel" placeholder="(82) 99999-9999" value={value.phone} onChange={e => onChange({ ...value, phone: e.target.value })}/></div>
    <div><Label htmlFor={`${prefix}-email`}>E-mail (opcional)</Label><Input id={`${prefix}-email`} type="email" maxLength={255} autoComplete="email" value={value.email} onChange={e => onChange({ ...value, email: e.target.value })}/></div></>;
}