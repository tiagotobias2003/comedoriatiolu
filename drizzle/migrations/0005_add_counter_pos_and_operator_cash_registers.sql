CREATE TABLE public.cash_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  operator_id uuid NOT NULL,
  opening_cents integer NOT NULL DEFAULT 0 CHECK (opening_cents >= 0),
  closing_counted_cents integer CHECK (closing_counted_cents IS NULL OR closing_counted_cents >= 0),
  status text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  opened_at timestamptz NOT NULL DEFAULT now(),
  closed_at timestamptz,
  closing_notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.cash_sessions TO authenticated;
GRANT ALL ON public.cash_sessions TO service_role;
ALTER TABLE public.cash_sessions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Operators read own cash sessions" ON public.cash_sessions FOR SELECT TO authenticated USING (operator_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Operators open own cash sessions" ON public.cash_sessions FOR INSERT TO authenticated WITH CHECK (operator_id = auth.uid());
CREATE POLICY "Operators update own open cash sessions" ON public.cash_sessions FOR UPDATE TO authenticated USING (operator_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')) WITH CHECK (operator_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE UNIQUE INDEX cash_sessions_one_open_per_operator_idx ON public.cash_sessions(operator_id) WHERE status = 'open';
CREATE INDEX cash_sessions_opened_idx ON public.cash_sessions(opened_at DESC);

CREATE TABLE public.cash_movements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  cash_session_id uuid NOT NULL REFERENCES public.cash_sessions(id) ON DELETE RESTRICT,
  operator_id uuid NOT NULL,
  movement_type text NOT NULL CHECK (movement_type IN ('supply', 'withdrawal')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  reason text NOT NULL CHECK (char_length(reason) BETWEEN 2 AND 200),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT ON public.cash_movements TO authenticated;
GRANT ALL ON public.cash_movements TO service_role;
ALTER TABLE public.cash_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads allowed cash movements" ON public.cash_movements FOR SELECT TO authenticated USING (operator_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Operators create own cash movements" ON public.cash_movements FOR INSERT TO authenticated WITH CHECK (operator_id = auth.uid() AND EXISTS (SELECT 1 FROM public.cash_sessions s WHERE s.id = cash_session_id AND s.operator_id = auth.uid() AND s.status = 'open'));
CREATE INDEX cash_movements_session_idx ON public.cash_movements(cash_session_id, created_at DESC);

ALTER TABLE public.orders
  ADD COLUMN order_source text NOT NULL DEFAULT 'online' CHECK (order_source IN ('online', 'counter')),
  ADD COLUMN operator_id uuid,
  ADD COLUMN cash_session_id uuid REFERENCES public.cash_sessions(id) ON DELETE RESTRICT;
CREATE INDEX orders_cash_session_idx ON public.orders(cash_session_id, created_at DESC);

CREATE TABLE public.order_payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  cash_session_id uuid REFERENCES public.cash_sessions(id) ON DELETE RESTRICT,
  payment_method text NOT NULL CHECK (payment_method IN ('pix', 'cash', 'debit_card', 'credit_card', 'digital_wallet')),
  amount_cents integer NOT NULL CHECK (amount_cents > 0),
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.order_payments TO authenticated;
GRANT ALL ON public.order_payments TO service_role;
ALTER TABLE public.order_payments ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads allowed order payments" ON public.order_payments FOR SELECT TO authenticated USING (EXISTS (SELECT 1 FROM public.cash_sessions s WHERE s.id = cash_session_id AND (s.operator_id = auth.uid() OR public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'))));
CREATE INDEX order_payments_order_idx ON public.order_payments(order_id);
CREATE INDEX order_payments_session_idx ON public.order_payments(cash_session_id, payment_method);