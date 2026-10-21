ALTER TABLE public.sandwich_extras ADD COLUMN applies_to text NOT NULL DEFAULT 'sanduiche';
ALTER TABLE public.sandwich_extras ADD CONSTRAINT sandwich_extras_applies_to_check CHECK (applies_to IN ('sanduiche', 'bebida'));
COMMENT ON COLUMN public.sandwich_extras.applies_to IS 'Categoria do cardápio que aceita este extra: sanduiche (lanches) ou bebida.';