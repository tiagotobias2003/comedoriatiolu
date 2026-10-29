CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.employee_access WHERE user_id=_user_id AND status='approved')
$$;

CREATE OR REPLACE FUNCTION public.is_public_menu_image(_name text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM public.menu_items WHERE available AND image_url=_name)
      OR EXISTS (SELECT 1 FROM public.menu_options WHERE available AND image_url=_name)
      OR EXISTS (SELECT 1 FROM public.sandwich_extras WHERE available AND image_url=_name)
$$;

DROP POLICY IF EXISTS "Staff reads menu items" ON public.menu_items;
CREATE POLICY "Signed-in reads available or staff reads all menu items" ON public.menu_items FOR SELECT TO authenticated USING (available OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff reads sandwich extras" ON public.sandwich_extras;
CREATE POLICY "Signed-in reads available or staff reads all extras" ON public.sandwich_extras FOR SELECT TO authenticated USING (available OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff reads menu options" ON public.menu_options;
CREATE POLICY "Signed-in reads available or staff reads all options" ON public.menu_options FOR SELECT TO authenticated USING (available OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Staff reads neighborhoods" ON public.delivery_neighborhoods;
CREATE POLICY "Signed-in reads available or staff reads all neighborhoods" ON public.delivery_neighborhoods FOR SELECT TO authenticated USING (available OR public.is_staff(auth.uid()));

DROP POLICY IF EXISTS "Public reads menu item images" ON storage.objects;
CREATE POLICY "Public reads images of available menu entries" ON storage.objects FOR SELECT TO anon, authenticated
  USING (bucket_id = 'menu-items' AND (public.is_public_menu_image(name) OR public.is_staff(auth.uid())));