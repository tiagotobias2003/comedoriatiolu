CREATE FUNCTION public.order_period_summary(_start timestamptz, _end timestamptz)
RETURNS TABLE(all_count bigint, valid_count bigint, cancelled_count bigint, total_cents bigint, average_cents bigint, counter_cents bigint, online_cents bigint)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path = public AS $$
 SELECT count(*), count(*) FILTER (WHERE o.status <> 'cancelled'), count(*) FILTER (WHERE o.status = 'cancelled'),
 coalesce(sum(o.total_cents) FILTER (WHERE o.status <> 'cancelled'),0)::bigint,
 coalesce(round(avg(o.total_cents) FILTER (WHERE o.status <> 'cancelled')),0)::bigint,
 coalesce(sum(o.total_cents) FILTER (WHERE o.status <> 'cancelled' AND o.order_source = 'counter'),0)::bigint,
 coalesce(sum(o.total_cents) FILTER (WHERE o.status <> 'cancelled' AND o.order_source = 'online'),0)::bigint
 FROM public.orders o WHERE o.created_at >= _start AND o.created_at < _end
 AND EXISTS (SELECT 1 FROM public.employee_access e WHERE e.user_id = auth.uid() AND e.status = 'approved' AND e.role IN ('admin','gerente','caixa'));
$$;
REVOKE ALL ON FUNCTION public.order_period_summary(timestamptz,timestamptz) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.order_period_summary(timestamptz,timestamptz) TO authenticated;
CREATE INDEX IF NOT EXISTS orders_period_id_idx ON public.orders(created_at DESC,id DESC);