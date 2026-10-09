ALTER TABLE public.orders ADD COLUMN ready_at timestamptz;
COMMENT ON COLUMN public.orders.ready_at IS 'First time the order was marked ready; historical orders without a recorded transition remain null.';
CREATE FUNCTION public.capture_order_ready_time() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.ready_at := CASE WHEN NEW.status = 'ready' THEN clock_timestamp() ELSE NULL END;
  ELSE
    NEW.ready_at := OLD.ready_at;
    IF NEW.status = 'ready' AND OLD.status IS DISTINCT FROM 'ready' AND OLD.ready_at IS NULL THEN
      NEW.ready_at := clock_timestamp();
    END IF;
  END IF;
  RETURN NEW;
END;
$$;
CREATE TRIGGER capture_order_ready_time BEFORE INSERT OR UPDATE ON public.orders FOR EACH ROW EXECUTE FUNCTION public.capture_order_ready_time();
CREATE INDEX orders_ready_at_metrics_idx ON public.orders (ready_at) WHERE ready_at IS NOT NULL;