ALTER TABLE public.menu_options
  ADD COLUMN description TEXT NOT NULL DEFAULT '',
  ADD COLUMN image_url TEXT;

COMMENT ON COLUMN public.menu_items.included_sides IS 'DEPRECATED: free-build regional plates use any quantity of priced menu_options.';
COMMENT ON COLUMN public.menu_items.protein_group IS 'DEPRECATED for free-build regional plates; retained for historical compatibility.';