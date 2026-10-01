CREATE TABLE public.ingredients (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('kg','g','l','ml','un')),
  current_stock NUMERIC(14,3) NOT NULL DEFAULT 0,
  average_cost_cents NUMERIC(14,4) NOT NULL DEFAULT 0 CHECK (average_cost_cents >= 0),
  minimum_stock NUMERIC(14,3) NOT NULL DEFAULT 0 CHECK (minimum_stock >= 0),
  active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.ingredients TO authenticated;
GRANT ALL ON public.ingredients TO service_role;
ALTER TABLE public.ingredients ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads ingredients" ON public.ingredients FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente') OR public.has_role(auth.uid(),'operador'));
CREATE POLICY "Managers create ingredients" ON public.ingredients FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente'));
CREATE POLICY "Managers update ingredients" ON public.ingredients FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente')) WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente'));
CREATE POLICY "Admins delete ingredients" ON public.ingredients FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin'));

CREATE TABLE public.recipe_components (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  target_type TEXT NOT NULL CHECK (target_type IN ('menu_item','menu_option','sandwich_extra')),
  target_id UUID NOT NULL,
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity > 0),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(target_type,target_id,ingredient_id)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.recipe_components TO authenticated;
GRANT ALL ON public.recipe_components TO service_role;
ALTER TABLE public.recipe_components ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads recipe components" ON public.recipe_components FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente') OR public.has_role(auth.uid(),'operador'));
CREATE POLICY "Managers create recipe components" ON public.recipe_components FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente'));
CREATE POLICY "Managers update recipe components" ON public.recipe_components FOR UPDATE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente')) WITH CHECK (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente'));
CREATE POLICY "Managers delete recipe components" ON public.recipe_components FOR DELETE TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente'));
CREATE INDEX recipe_components_target_idx ON public.recipe_components(target_type,target_id);

CREATE TABLE public.stock_movements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  ingredient_id UUID NOT NULL REFERENCES public.ingredients(id) ON DELETE RESTRICT,
  movement_type TEXT NOT NULL CHECK (movement_type IN ('purchase','adjustment_in','adjustment_out','sale')),
  quantity NUMERIC(14,3) NOT NULL CHECK (quantity <> 0),
  unit_cost_cents NUMERIC(14,4) CHECK (unit_cost_cents IS NULL OR unit_cost_cents >= 0),
  reason TEXT NOT NULL DEFAULT '',
  source_order_item_id UUID REFERENCES public.order_items(id) ON DELETE RESTRICT,
  operator_id UUID,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE(source_order_item_id,ingredient_id)
);
GRANT SELECT, INSERT ON public.stock_movements TO authenticated;
GRANT ALL ON public.stock_movements TO service_role;
ALTER TABLE public.stock_movements ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff reads stock movements" ON public.stock_movements FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente') OR public.has_role(auth.uid(),'operador'));
CREATE POLICY "Managers create stock movements" ON public.stock_movements FOR INSERT TO authenticated WITH CHECK ((public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente')) AND operator_id = auth.uid());
CREATE INDEX stock_movements_ingredient_created_idx ON public.stock_movements(ingredient_id,created_at DESC);

CREATE OR REPLACE FUNCTION public.record_stock_movement(_ingredient_id UUID,_movement_type TEXT,_quantity NUMERIC,_unit_cost_cents NUMERIC,_reason TEXT)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_current NUMERIC(14,3); v_average NUMERIC(14,4); v_delta NUMERIC(14,3);
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente')) THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _quantity <= 0 OR _movement_type NOT IN ('purchase','adjustment_in','adjustment_out') THEN RAISE EXCEPTION 'Movimentação inválida'; END IF;
  SELECT current_stock,average_cost_cents INTO v_current,v_average FROM public.ingredients WHERE id=_ingredient_id FOR UPDATE;
  IF NOT FOUND THEN RAISE EXCEPTION 'Ingrediente não encontrado'; END IF;
  v_delta:=CASE WHEN _movement_type='adjustment_out' THEN -_quantity ELSE _quantity END;
  IF _movement_type='purchase' THEN
    IF _unit_cost_cents IS NULL OR _unit_cost_cents < 0 THEN RAISE EXCEPTION 'Informe o custo da compra'; END IF;
    v_average:=CASE WHEN v_current+_quantity>0 THEN ((v_current*v_average)+(_quantity*_unit_cost_cents))/(v_current+_quantity) ELSE _unit_cost_cents END;
  END IF;
  UPDATE public.ingredients SET current_stock=current_stock+v_delta,average_cost_cents=v_average,updated_at=now() WHERE id=_ingredient_id;
  INSERT INTO public.stock_movements(ingredient_id,movement_type,quantity,unit_cost_cents,reason,operator_id) VALUES(_ingredient_id,_movement_type,v_delta,CASE WHEN _movement_type='purchase' THEN _unit_cost_cents ELSE NULL END,_reason,auth.uid());
END $$;
REVOKE ALL ON FUNCTION public.record_stock_movement(UUID,TEXT,NUMERIC,NUMERIC,TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.record_stock_movement(UUID,TEXT,NUMERIC,NUMERIC,TEXT) TO authenticated;

CREATE OR REPLACE FUNCTION public.replace_recipe_components(_target_type TEXT,_target_id UUID,_components JSONB)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente')) THEN RAISE EXCEPTION 'Acesso negado'; END IF;
  IF _target_type NOT IN ('menu_item','menu_option','sandwich_extra') THEN RAISE EXCEPTION 'Tipo inválido'; END IF;
  DELETE FROM public.recipe_components WHERE target_type=_target_type AND target_id=_target_id;
  INSERT INTO public.recipe_components(target_type,target_id,ingredient_id,quantity)
  SELECT _target_type,_target_id,(x->>'ingredientId')::UUID,(x->>'quantity')::NUMERIC FROM jsonb_array_elements(_components) x WHERE (x->>'quantity')::NUMERIC>0;
END $$;
REVOKE ALL ON FUNCTION public.replace_recipe_components(TEXT,UUID,JSONB) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.replace_recipe_components(TEXT,UUID,JSONB) TO authenticated;

CREATE OR REPLACE FUNCTION public.deduct_stock_for_order_item(_order_item_id UUID)
RETURNS VOID LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r RECORD;
BEGIN
  FOR r IN
    WITH line AS (SELECT oi.*,mi.category FROM public.order_items oi LEFT JOIN public.menu_items mi ON mi.id=oi.menu_item_id WHERE oi.id=_order_item_id),
    targets AS (
      SELECT 'menu_item'::TEXT AS target_type,line.menu_item_id AS target_id,line.quantity AS multiplier FROM line WHERE line.menu_item_id IS NOT NULL
      UNION ALL SELECT CASE WHEN x->>'type'='extra' THEN 'sandwich_extra' ELSE 'menu_option' END,(x->>'id')::UUID,line.quantity*COALESCE((x->>'quantity')::NUMERIC,1) FROM line CROSS JOIN LATERAL jsonb_array_elements(line.selections) x
    )
    SELECT rc.ingredient_id,SUM(rc.quantity*t.multiplier) AS used FROM targets t JOIN public.recipe_components rc ON rc.target_type=t.target_type AND rc.target_id=t.target_id GROUP BY rc.ingredient_id
  LOOP
    INSERT INTO public.stock_movements(ingredient_id,movement_type,quantity,reason,source_order_item_id,operator_id) VALUES(r.ingredient_id,'sale',-r.used,'Baixa automática por venda',_order_item_id,NULL) ON CONFLICT(source_order_item_id,ingredient_id) DO NOTHING;
    IF FOUND THEN UPDATE public.ingredients SET current_stock=current_stock-r.used,updated_at=now() WHERE id=r.ingredient_id; END IF;
  END LOOP;
END $$;
REVOKE ALL ON FUNCTION public.deduct_stock_for_order_item(UUID) FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.process_completed_order_item()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF EXISTS(SELECT 1 FROM public.orders WHERE id=NEW.order_id AND status='completed') THEN PERFORM public.deduct_stock_for_order_item(NEW.id); END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER order_item_stock_deduction AFTER INSERT ON public.order_items FOR EACH ROW EXECUTE FUNCTION public.process_completed_order_item();

CREATE OR REPLACE FUNCTION public.process_completed_order()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE v_item RECORD;
BEGIN
  IF NEW.status='completed' AND OLD.status IS DISTINCT FROM 'completed' THEN FOR v_item IN SELECT id FROM public.order_items WHERE order_id=NEW.id LOOP PERFORM public.deduct_stock_for_order_item(v_item.id); END LOOP; END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER completed_order_stock_deduction AFTER UPDATE OF status ON public.orders FOR EACH ROW EXECUTE FUNCTION public.process_completed_order();