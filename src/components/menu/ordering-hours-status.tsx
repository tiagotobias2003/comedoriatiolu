import { useEffect, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { orderingHours, ORDERING_HOURS_LABEL } from '@/lib/ordering-hours';

export function useOrderingHours() {
  const [hours, setHours] = useState<ReturnType<typeof orderingHours> | null>(null);
  useEffect(() => {
    const update = () => setHours(orderingHours());
    update();
    const timer = setInterval(update, 1000);
    window.addEventListener('focus', update);
    return () => { clearInterval(timer); window.removeEventListener('focus', update); };
  }, []);
  return hours;
}

export function OrderingHoursStatus({ hours }: { hours: ReturnType<typeof orderingHours> | null }) {
  return <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-3 border-b border-border bg-secondary px-4 py-2.5 text-secondary-foreground" aria-label="Horário dos pedidos">
    <div className="flex min-w-0 items-center gap-2"><Clock3 className="size-4 shrink-0"/><div className="min-w-0"><p className="text-sm font-bold">{hours ? hours.open ? 'Aberto para pedidos' : 'Restaurante fechado' : 'Horário dos pedidos'}</p><p className="text-[11px] leading-4">{ORDERING_HOURS_LABEL}</p></div></div>
    {hours && <div className="text-right text-[11px] leading-4"><span className="block">{hours.open ? 'Encerra em' : 'Abre em'}</span><span className="text-sm font-bold tabular-nums">{hours.countdown}</span></div>}
  </div>;
}