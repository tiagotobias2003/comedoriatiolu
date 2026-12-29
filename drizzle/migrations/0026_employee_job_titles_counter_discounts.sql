ALTER TABLE public.employee_access
  ADD COLUMN job_title text;

ALTER TABLE public.employee_access
  ADD CONSTRAINT employee_access_job_title_check
  CHECK (job_title IS NULL OR job_title IN ('cozinheira','servicos_gerais','auxiliar_cozinha','assistente_escritorio','parceiros'));

COMMENT ON COLUMN public.employee_access.job_title IS 'Categoria de trabalho do colaborador; não altera suas permissões de acesso.';

CREATE OR REPLACE FUNCTION public.manage_employee_access(_user_id uuid,_role text,_status text,_unit_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Forbidden'; END IF;
IF _role NOT IN ('admin','gerente','caixa','entregador') OR _status NOT IN ('pending','approved','blocked') THEN RAISE EXCEPTION 'Invalid access'; END IF;
IF _user_id=auth.uid() THEN RAISE EXCEPTION 'Cannot change own access'; END IF;
IF _status='approved' AND _role<>'admin' AND _unit_id IS NULL AND EXISTS(SELECT 1 FROM public.restaurant_units WHERE active) THEN RAISE EXCEPTION 'Select unit'; END IF;
IF EXISTS(SELECT 1 FROM public.cash_sessions WHERE operator_id=_user_id AND status='open')
  AND EXISTS(SELECT 1 FROM public.employee_access WHERE user_id=_user_id AND role='caixa' AND status='approved') THEN RAISE EXCEPTION 'Close cash session first'; END IF;
IF _unit_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.restaurant_units WHERE id=_unit_id AND active) THEN RAISE EXCEPTION 'Inactive unit'; END IF;
IF NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=_user_id) THEN RAISE EXCEPTION 'Profile not found'; END IF;
IF EXISTS(SELECT 1 FROM public.employee_access WHERE user_id=_user_id AND role='admin' AND status='approved') AND (_role<>'admin' OR _status<>'approved') AND (SELECT count(*) FROM public.employee_access WHERE role='admin' AND status='approved')<=1 THEN RAISE EXCEPTION 'Last administrator'; END IF;
INSERT INTO public.employee_access(user_id,role,status,unit_id,approved_by) VALUES(_user_id,_role,_status,_unit_id,auth.uid()) ON CONFLICT(user_id) DO UPDATE SET role=excluded.role,status=excluded.status,unit_id=excluded.unit_id,approved_by=auth.uid(),updated_at=now(); END $$;

CREATE OR REPLACE FUNCTION public.apply_order_coupon() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE q record; BEGIN
 IF NEW.coupon_code IS NULL OR btrim(NEW.coupon_code)='' THEN
   NEW.coupon_code:=NULL;
   IF NEW.order_source='counter' THEN
     NEW.discount_cents:=least(NEW.subtotal_cents,greatest(0,coalesce(NEW.discount_cents,0)));
   ELSE
     NEW.discount_cents:=0;
   END IF;
   NEW.total_cents:=NEW.subtotal_cents+NEW.delivery_fee_cents-NEW.discount_cents;
   RETURN NEW;
 END IF;
 NEW.coupon_code:=upper(btrim(NEW.coupon_code));
 PERFORM id FROM public.promotion_coupons WHERE code=NEW.coupon_code FOR UPDATE;
 SELECT * INTO q FROM public.quote_promotion_coupon(NEW.coupon_code,NEW.customer_name,NEW.customer_phone,NEW.subtotal_cents);
 NEW.discount_cents:=q.discount_cents; NEW.promotion_name:=q.promotion_name; NEW.total_cents:=NEW.subtotal_cents+NEW.delivery_fee_cents-NEW.discount_cents;
 IF NEW.payment_method='cash' AND NEW.change_for_cents IS NOT NULL AND NEW.change_for_cents<NEW.total_cents THEN RAISE EXCEPTION 'O valor para troco deve cobrir o total.'; END IF;
 RETURN NEW;
END $$;