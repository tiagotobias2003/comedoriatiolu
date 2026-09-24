CREATE TABLE public.menu_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL CHECK (category IN ('prato', 'sanduiche')),
  price_cents integer NOT NULL CHECK (price_cents >= 0),
  included_sides smallint NOT NULL DEFAULT 0 CHECK (included_sides BETWEEN 0 AND 3),
  protein_group text NOT NULL DEFAULT 'none' CHECK (protein_group IN ('regular', 'special', 'none')),
  available boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.menu_items TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.menu_items TO authenticated;
GRANT ALL ON public.menu_items TO service_role;
ALTER TABLE public.menu_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads available menu items" ON public.menu_items FOR SELECT TO anon USING (available = true);
CREATE POLICY "Staff reads menu items" ON public.menu_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers create menu items" ON public.menu_items FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Managers update menu items" ON public.menu_items FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Admins delete menu items" ON public.menu_items FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.menu_options (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  name text NOT NULL,
  option_group text NOT NULL CHECK (option_group IN ('side', 'regular_protein', 'special_protein')),
  available boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.menu_options TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.menu_options TO authenticated;
GRANT ALL ON public.menu_options TO service_role;
ALTER TABLE public.menu_options ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads available menu options" ON public.menu_options FOR SELECT TO anon USING (available = true);
CREATE POLICY "Staff reads menu options" ON public.menu_options FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers create menu options" ON public.menu_options FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Managers update menu options" ON public.menu_options FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Admins delete menu options" ON public.menu_options FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.delivery_neighborhoods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  fee_cents integer NOT NULL DEFAULT 0 CHECK (fee_cents >= 0),
  available boolean NOT NULL DEFAULT true,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.delivery_neighborhoods TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.delivery_neighborhoods TO authenticated;
GRANT ALL ON public.delivery_neighborhoods TO service_role;
ALTER TABLE public.delivery_neighborhoods ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads available neighborhoods" ON public.delivery_neighborhoods FOR SELECT TO anon USING (available = true);
CREATE POLICY "Staff reads neighborhoods" ON public.delivery_neighborhoods FOR SELECT TO authenticated USING (true);
CREATE POLICY "Managers create neighborhoods" ON public.delivery_neighborhoods FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Managers update neighborhoods" ON public.delivery_neighborhoods FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente'));
CREATE POLICY "Admins delete neighborhoods" ON public.delivery_neighborhoods FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));

CREATE TABLE public.orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_number bigint GENERATED ALWAYS AS IDENTITY UNIQUE,
  customer_name text NOT NULL,
  customer_phone text NOT NULL,
  fulfillment_type text NOT NULL CHECK (fulfillment_type IN ('pickup', 'delivery')),
  neighborhood_id uuid REFERENCES public.delivery_neighborhoods(id),
  address text,
  address_number text,
  address_complement text,
  payment_method text NOT NULL CHECK (payment_method IN ('pix', 'cash', 'debit_card', 'credit_card', 'digital_wallet')),
  change_for_cents integer CHECK (change_for_cents IS NULL OR change_for_cents >= 0),
  notes text NOT NULL DEFAULT '',
  subtotal_cents integer NOT NULL CHECK (subtotal_cents >= 0),
  delivery_fee_cents integer NOT NULL DEFAULT 0 CHECK (delivery_fee_cents >= 0),
  total_cents integer NOT NULL CHECK (total_cents >= 0),
  status text NOT NULL DEFAULT 'received' CHECK (status IN ('received', 'confirmed', 'preparing', 'ready', 'out_for_delivery', 'completed', 'cancelled')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((fulfillment_type = 'pickup' AND neighborhood_id IS NULL) OR (fulfillment_type = 'delivery' AND neighborhood_id IS NOT NULL AND address IS NOT NULL AND address_number IS NOT NULL))
);
GRANT SELECT, UPDATE ON public.orders TO authenticated;
GRANT ALL ON public.orders TO service_role;
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads orders" ON public.orders FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente') OR public.has_role(auth.uid(), 'operador'));
CREATE POLICY "Staff updates orders" ON public.orders FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente') OR public.has_role(auth.uid(), 'operador')) WITH CHECK (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente') OR public.has_role(auth.uid(), 'operador'));

CREATE TABLE public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
  menu_item_id uuid REFERENCES public.menu_items(id),
  item_name text NOT NULL,
  quantity integer NOT NULL CHECK (quantity > 0 AND quantity <= 50),
  unit_price_cents integer NOT NULL CHECK (unit_price_cents >= 0),
  selections jsonb NOT NULL DEFAULT '[]'::jsonb,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.order_items TO authenticated;
GRANT ALL ON public.order_items TO service_role;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads order items" ON public.order_items FOR SELECT TO authenticated USING (public.has_role(auth.uid(), 'admin') OR public.has_role(auth.uid(), 'gerente') OR public.has_role(auth.uid(), 'operador'));

CREATE INDEX orders_status_created_idx ON public.orders(status, created_at DESC);
CREATE INDEX order_items_order_idx ON public.order_items(order_id);
CREATE INDEX menu_items_category_order_idx ON public.menu_items(category, display_order);
CREATE INDEX menu_options_group_order_idx ON public.menu_options(option_group, display_order);
CREATE INDEX neighborhoods_order_idx ON public.delivery_neighborhoods(display_order);