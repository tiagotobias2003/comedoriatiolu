ALTER TABLE public.orders
ADD COLUMN tracking_token uuid NOT NULL DEFAULT gen_random_uuid();

ALTER TABLE public.orders
ADD CONSTRAINT orders_tracking_token_key UNIQUE (tracking_token);

CREATE INDEX orders_order_number_phone_lookup_idx
ON public.orders (order_number, customer_phone);

COMMENT ON COLUMN public.orders.tracking_token IS 'Unpredictable token used for privacy-preserving public order tracking.';