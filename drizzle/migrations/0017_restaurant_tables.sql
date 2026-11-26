CREATE TABLE public.restaurant_tables (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  number integer NOT NULL UNIQUE CHECK (number > 0),
  label text NOT NULL DEFAULT '',
  unit_id uuid REFERENCES public.restaurant_units(id),
  active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.restaurant_tables TO anon, authenticated;
GRANT ALL ON public.restaurant_tables TO service_role;
ALTER TABLE public.restaurant_tables ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Active tables are public" ON public.restaurant_tables FOR SELECT TO anon, authenticated USING (active);
CREATE POLICY "Staff read all tables" ON public.restaurant_tables FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
INSERT INTO public.restaurant_tables (number, label) SELECT n, 'Mesa ' || n FROM generate_series(1,8) n;
ALTER TABLE public.orders ADD COLUMN table_id uuid REFERENCES public.restaurant_tables(id), ADD COLUMN table_label text;