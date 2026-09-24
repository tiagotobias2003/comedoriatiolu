ALTER TABLE public.menu_items
  ADD COLUMN image_url TEXT;

CREATE POLICY "Public reads menu item images"
ON storage.objects
FOR SELECT
TO anon, authenticated
USING (bucket_id = 'menu-items');

CREATE POLICY "Managers upload menu item images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'menu-items'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'gerente')
  )
);

CREATE POLICY "Managers update menu item images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'menu-items'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'gerente')
  )
)
WITH CHECK (
  bucket_id = 'menu-items'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'gerente')
  )
);

CREATE POLICY "Managers delete menu item images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'menu-items'
  AND (
    public.has_role(auth.uid(), 'admin')
    OR public.has_role(auth.uid(), 'gerente')
  )
);