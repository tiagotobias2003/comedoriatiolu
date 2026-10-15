CREATE POLICY "Managers read unit employee access" ON public.employee_access FOR SELECT TO authenticated USING (public.has_role(auth.uid(),'gerente') AND public.can_access_unit(unit_id));
ALTER POLICY "Staff reads allowed cash movements" ON public.cash_movements USING (EXISTS(SELECT 1 FROM public.cash_sessions s WHERE s.id=cash_session_id));
ALTER POLICY "Operators create own cash movements" ON public.cash_movements WITH CHECK (operator_id=auth.uid() AND EXISTS(SELECT 1 FROM public.cash_sessions s WHERE s.id=cash_session_id AND s.operator_id=auth.uid() AND s.status='open') AND (public.has_role(auth.uid(),'admin') OR public.has_role(auth.uid(),'gerente') OR public.has_role(auth.uid(),'operador')));
CREATE OR REPLACE FUNCTION public.manage_employee_access(_user_id uuid,_role text,_status text,_unit_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
IF _role NOT IN ('admin','gerente','caixa','entregador') OR _status NOT IN ('pending','approved','blocked') THEN RAISE EXCEPTION 'Invalid access'; END IF;
IF _user_id=auth.uid() THEN RAISE EXCEPTION 'Cannot change own access'; END IF;
IF _status='approved' AND _role<>'admin' AND _unit_id IS NULL AND EXISTS(SELECT 1 FROM public.restaurant_units WHERE active) THEN RAISE EXCEPTION 'Select unit'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_sessions WHERE operator_id=_user_id AND status='open') THEN RAISE EXCEPTION 'Close cash session first'; END IF;
IF _unit_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.restaurant_units WHERE id=_unit_id AND active) THEN RAISE EXCEPTION 'Inactive unit'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_user_id) THEN RAISE EXCEPTION 'Profile not found'; END IF;
IF EXISTS(SELECT 1 FROM public.employee_access WHERE user_id=_user_id AND role='admin' AND status='approved') AND (_role<>'admin' OR _status<>'approved') AND (SELECT count(*) FROM public.employee_access WHERE role='admin' AND status='approved')<=1 THEN RAISE EXCEPTION 'Last administrator'; END IF;
INSERT INTO public.employee_access(user_id,role,status,unit_id,approved_by) VALUES(_user_id,_role,_status,_unit_id,auth.uid()) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,status=excluded.status,unit_id=excluded.unit_id,approved_by=auth.uid(),updated_at=now(); END $$;