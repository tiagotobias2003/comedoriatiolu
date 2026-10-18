ALTER TABLE public.menu_items DROP CONSTRAINT menu_items_category_check;
ALTER TABLE public.menu_items ADD CONSTRAINT menu_items_category_check CHECK (category IN ('prato', 'sanduiche', 'salgado', 'bebida', 'sobremesa', 'combo'));
ALTER TABLE public.menu_items ADD COLUMN featured boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN public.menu_items.featured IS 'Destaque na vitrine de combos e destaques do cardápio público';