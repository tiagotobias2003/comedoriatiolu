import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';

export function PromotionImageField({ file, src, disabled, onChange, onError }: {
  file: File | null; src: string | null; disabled: boolean;
  onChange: (file: File | null) => void; onError: (message: string) => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  useEffect(() => {
    if (!file) { setPreview(null); return; }
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  const image = preview ?? src;
  return <div className="grid gap-3">
    <Label htmlFor="promo-image">Imagem da promoção</Label>
    {image && <img src={image} alt="Imagem da promoção" className="max-h-64 w-full rounded-lg border bg-muted object-contain"/>}
    <input ref={input} id="promo-image" type="file" className="sr-only" accept="image/jpeg,image/png,image/webp" disabled={disabled} onChange={e => {
      const selected = e.target.files?.[0];
      e.target.value = '';
      if (!selected) return;
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(selected.type)) { onError('Escolha uma imagem JPG, PNG ou WebP.'); return; }
      if (selected.size > 5 * 1024 * 1024) { onError('A imagem deve ter no máximo 5 MB.'); return; }
      onError(''); onChange(selected);
    }}/>
    <div className="flex flex-wrap gap-2">
      <Button type="button" variant="outline" disabled={disabled} onClick={() => input.current?.click()}><ImagePlus/>{image ? 'Trocar imagem' : 'Incluir imagem'}</Button>
      {image && <Button type="button" variant="ghost" disabled={disabled} onClick={() => onChange(null)}><Trash2/>Remover imagem</Button>}
    </div>
    <p className="text-xs text-muted-foreground">JPG, PNG ou WebP · até 5 MB</p>
  </div>;
}