ALTER TABLE public.menu_options
  ADD COLUMN price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0);

CREATE TABLE public.sandwich_extras (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  image_url text,
  price_cents integer NOT NULL DEFAULT 0 CHECK (price_cents >= 0),
  available boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.sandwich_extras TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.sandwich_extras TO authenticated;
GRANT ALL ON public.sandwich_extras TO service_role;
ALTER TABLE public.sandwich_extras ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads available sandwich extras" ON public.sandwich_extras FOR SELECT TO anon USING (available = true);
CREATE POLICY "Staff reads sandwich extras" ON public.sandwich_extras FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers create sandwich extras" ON public.sandwich_extras FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Managers update sandwich extras" ON public.sandwich_extras FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Admins delete sandwich extras" ON public.sandwich_extras FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE INDEX sandwich_extras_order_idx ON public.sandwich_extras(display_order);

CREATE POLICY "Managers upload sandwich extra images" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'menu-items' AND name LIKE 'extras/%' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')));
CREATE POLICY "Managers update sandwich extra images" ON storage.objects FOR UPDATE TO authenticated USING (bucket_id = 'menu-items' AND name LIKE 'extras/%' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'))) WITH CHECK (bucket_id = 'menu-items' AND name LIKE 'extras/%' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')));
CREATE POLICY "Managers delete sandwich extra images" ON storage.objects FOR DELETE TO authenticated USING (bucket_id = 'menu-items' AND name LIKE 'extras/%' AND (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')));

INSERT INTO public.sandwich_extras (slug, name, description, price_cents, display_order) VALUES
  ('batata-frita', 'Batata frita', 'Porção individual crocante.', 890, 10),
  ('macaxeira-frita', 'Macaxeira frita', 'Porção individual de macaxeira dourada.', 790, 20),
  ('queijo-coalho', 'Queijo coalho', 'Fatia extra de queijo coalho.', 450, 30),
  ('ovo', 'Ovo', 'Ovo extra no lanche.', 300, 40),
  ('bacon', 'Bacon', 'Porção extra de bacon crocante.', 550, 50);