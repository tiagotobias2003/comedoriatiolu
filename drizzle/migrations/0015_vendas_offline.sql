ALTER TABLE public.orders ADD COLUMN IF NOT EXISTS client_sale_id uuid;
CREATE UNIQUE INDEX IF NOT EXISTS orders_client_sale_id_key ON public.orders(client_sale_id) WHERE client_sale_id IS NOT NULL;