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
  return <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-secondary px-5 py-4 text-secondary-foreground" aria-label="Horário dos pedidos">
    <div className="flex items-center gap-3"><Clock3 className="size-5 shrink-0"/><div><p className="font-bold">{hours ? hours.open ? 'Aberto para pedidos' : 'Restaurante fechado' : 'Horário dos pedidos'}</p><p className="text-xs">{ORDERING_HOURS_LABEL}</p></div></div>
    {hours && <div className="text-sm"><span>{hours.open ? 'Pedidos encerram em' : 'Pedidos abrem em'} </span><span className="inline-block w-20 font-bold tabular-nums">{hours.countdown}</span></div>}
  </div>;
}