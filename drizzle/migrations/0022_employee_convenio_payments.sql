ALTER TABLE public.order_payments
  ADD COLUMN convenio_employee_id uuid REFERENCES public.profiles(id),
  ADD COLUMN convenio_settlement_id uuid;

CREATE TABLE public.employee_convenio_settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES public.profiles(id),
  period_start date NOT NULL,
  period_end date NOT NULL,
  total_cents integer NOT NULL CHECK (total_cents > 0),
  created_by uuid NOT NULL REFERENCES public.profiles(id),
  created_at timestamp with time zone NOT NULL DEFAULT now(),
  CHECK (period_end >= period_start)
);
GRANT ALL ON public.employee_convenio_settlements TO service_role;
ALTER TABLE public.employee_convenio_settlements ENABLE ROW LEVEL SECURITY;

ALTER TABLE public.order_payments
  ADD CONSTRAINT order_payments_convenio_settlement_fkey
  FOREIGN KEY (convenio_settlement_id) REFERENCES public.employee_convenio_settlements(id) ON DELETE RESTRICT;
CREATE INDEX order_payments_convenio_employee_idx ON public.order_payments (convenio_employee_id);
CREATE INDEX order_payments_convenio_settlement_idx ON public.order_payments (convenio_settlement_id);
CREATE INDEX employee_convenio_settlements_employee_idx ON public.employee_convenio_settlements (employee_id, created_at);

ALTER TABLE public.order_payments DROP CONSTRAINT order_payments_payment_method_check;
ALTER TABLE public.order_payments
  ADD CONSTRAINT order_payments_payment_method_check
  CHECK (payment_method = ANY (ARRAY['pix'::text, 'cash'::text, 'debit_card'::text, 'credit_card'::text, 'digital_wallet'::text, 'convenio'::text]));
ALTER TABLE public.orders DROP CONSTRAINT orders_payment_method_check;
ALTER TABLE public.orders
  ADD CONSTRAINT orders_payment_method_check
  CHECK (payment_method = ANY (ARRAY['pix'::text, 'cash'::text, 'debit_card'::text, 'credit_card'::text, 'digital_wallet'::text, 'convenio'::text]));

ALTER TABLE public.order_payments
  ADD CONSTRAINT order_payments_convenio_employee_check
  CHECK (
    (payment_method = 'convenio' AND convenio_employee_id IS NOT NULL)
    OR (payment_method <> 'convenio' AND convenio_employee_id IS NULL)
  ),
  ADD CONSTRAINT order_payments_convenio_settlement_check
  CHECK (convenio_settlement_id IS NULL OR payment_method = 'convenio');

CREATE OR REPLACE FUNCTION public.close_employee_convenio_period(_employee_id uuid, _period_start date, _period_end date)
RETURNS uuid
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  _settlement_id uuid;
  _total_cents integer;
  _payment_ids uuid[];
BEGIN
  IF NOT (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')) THEN
    RAISE EXCEPTION 'Forbidden';
  END IF;
  IF _period_start IS NULL OR _period_end IS NULL OR _period_start > _period_end THEN
    RAISE EXCEPTION 'Invalid period';
  END IF;

  PERFORM pg_advisory_xact_lock(hashtextextended(_employee_id::text, 0));

  SELECT array_agg(op.id), COALESCE(sum(op.amount_cents), 0)
    INTO _payment_ids, _total_cents
  FROM public.order_payments op
  JOIN public.orders o ON o.id = op.order_id
  WHERE op.payment_method = 'convenio'
    AND op.convenio_employee_id = _employee_id
    AND op.convenio_settlement_id IS NULL
    AND o.status <> 'cancelled'
    AND o.created_at >= (_period_start::timestamp AT TIME ZONE 'America/Maceio')
    AND o.created_at < ((_period_end + 1)::timestamp AT TIME ZONE 'America/Maceio');

  IF _payment_ids IS NULL OR _total_cents <= 0 THEN
    RAISE EXCEPTION 'No pending consumption';
  END IF;

  INSERT INTO public.employee_convenio_settlements (employee_id, period_start, period_end, total_cents, created_by)
  VALUES (_employee_id, _period_start, _period_end, _total_cents, auth.uid())
  RETURNING id INTO _settlement_id;

  UPDATE public.order_payments
  SET convenio_settlement_id = _settlement_id
  WHERE id = ANY(_payment_ids);

  RETURN _settlement_id;
END;
$$;
REVOKE ALL ON FUNCTION public.close_employee_convenio_period(uuid, date, date) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.close_employee_convenio_period(uuid, date, date) TO authenticated;
