ALTER TABLE public.promotions ADD COLUMN custom_code text, ADD COLUMN participant_limit integer, ADD COLUMN expires_at timestamptz, ADD COLUMN discount_type text NOT NULL DEFAULT 'fixed', ADD COLUMN discount_value integer NOT NULL DEFAULT 0;
ALTER TABLE public.promotions ADD CONSTRAINT promotion_custom_code_format CHECK (custom_code IS NULL OR custom_code ~ '^[A-Z0-9-]{2,16}$'), ADD CONSTRAINT promotion_limit_positive CHECK (participant_limit IS NULL OR participant_limit > 0), ADD CONSTRAINT promotion_discount_valid CHECK (discount_value >= 0 AND ((discount_type='fixed' AND discount_value <= 1000000) OR (discount_type='percent' AND discount_value <=100)));
CREATE UNIQUE INDEX promotions_custom_code_idx ON public.promotions(custom_code) WHERE custom_code IS NOT NULL;
CREATE TABLE public.promotion_coupons (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), promotion_id uuid NOT NULL REFERENCES public.promotions(id), customer_id uuid NOT NULL REFERENCES public.promotion_customers(id), code text NOT NULL UNIQUE, created_at timestamptz NOT NULL DEFAULT now(), redeemed_at timestamptz, redeemed_by uuid, order_id uuid REFERENCES public.orders(id) ON DELETE SET NULL, UNIQUE(promotion_id,customer_id));
GRANT SELECT ON public.promotion_coupons TO authenticated; GRANT ALL ON public.promotion_coupons TO service_role;
ALTER TABLE public.promotion_coupons ENABLE ROW LEVEL SECURITY;
CREATE POLICY promotion_coupons_admin_read ON public.promotion_coupons FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()),'admin')));
CREATE INDEX promotion_coupons_customer_idx ON public.promotion_coupons(customer_id); CREATE INDEX promotion_coupons_order_idx ON public.promotion_coupons(order_id);
INSERT INTO public.promotion_coupons(promotion_id,customer_id,code,created_at) SELECT promotion_id,customer_id,'TL-'||upper(translate(replace(gen_random_uuid()::text,'-',''),'01','GH')),min(registered_at) FROM public.promotion_visits WHERE customer_id IS NOT NULL AND registered_at IS NOT NULL GROUP BY promotion_id,customer_id;
ALTER TABLE public.orders ADD COLUMN coupon_code text, ADD COLUMN promotion_name text, ADD COLUMN discount_cents integer NOT NULL DEFAULT 0;
CREATE FUNCTION public.promotion_contact_name(_name text) RETURNS text LANGUAGE sql IMMUTABLE SET search_path=public AS $$ SELECT regexp_replace(lower(translate(btrim(_name),'áàâãäéèêëíìîïóòôõöúùûüçÁÀÂÃÄÉÈÊËÍÌÎÏÓÒÔÕÖÚÙÛÜÇ','aaaaaeeeeiiiiooooouuuucAAAAAEEEEIIIIOOOOOUUUUC')),'\s+',' ','g'); $$;
CREATE FUNCTION public.issue_promotion_coupon(_token uuid,_visit_id uuid,_name text,_phone text,_email text,_address text) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE p public.promotions; v public.promotion_visits; c uuid; result_code text;
BEGIN
 SELECT * INTO p FROM public.promotions WHERE token=_token FOR UPDATE;
 IF NOT FOUND OR NOT p.active OR (p.expires_at IS NOT NULL AND p.expires_at<=now()) THEN RAISE EXCEPTION 'Promoção encerrada ou expirada.'; END IF;
 SELECT * INTO v FROM public.promotion_visits WHERE id=_visit_id AND promotion_id=p.id FOR UPDATE;
 IF NOT FOUND OR v.accessed_at < now()-interval '24 hours' THEN RAISE EXCEPTION 'Atualize a página para cadastrar.'; END IF;
 SELECT id INTO c FROM public.promotion_customers WHERE phone=_phone;
 IF c IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.promotion_customers WHERE id=c AND public.promotion_contact_name(name)=public.promotion_contact_name(_name)) THEN RAISE EXCEPTION 'Confira o nome e WhatsApp cadastrados.'; END IF;
 IF v.customer_id IS NOT NULL AND v.customer_id IS DISTINCT FROM c THEN RAISE EXCEPTION 'Este acesso já foi cadastrado.'; END IF;
 SELECT code INTO result_code FROM public.promotion_coupons WHERE promotion_id=p.id AND customer_id=c;
 IF result_code IS NULL THEN
  IF p.participant_limit IS NOT NULL AND (SELECT count(*) FROM public.promotion_coupons WHERE promotion_id=p.id)>=p.participant_limit THEN RAISE EXCEPTION 'Limite de participantes atingido.'; END IF;
  INSERT INTO public.promotion_customers(name,phone,email,address) VALUES(btrim(_name),_phone,lower(btrim(_email)),btrim(_address)) ON CONFLICT(phone) DO NOTHING RETURNING id INTO c;
  IF c IS NULL THEN SELECT id INTO c FROM public.promotion_customers WHERE phone=_phone AND public.promotion_contact_name(name)=public.promotion_contact_name(_name); END IF;
  IF c IS NULL THEN RAISE EXCEPTION 'Confira o nome e WhatsApp cadastrados.'; END IF;
  LOOP
   result_code:='TL-'||upper(translate(substr(replace(gen_random_uuid()::text,'-',''),1,8),'01','GH'));
   BEGIN INSERT INTO public.promotion_coupons(promotion_id,customer_id,code) VALUES(p.id,c,result_code); EXIT; EXCEPTION WHEN unique_violation THEN IF EXISTS(SELECT 1 FROM public.promotion_coupons WHERE promotion_id=p.id AND customer_id=c) THEN SELECT code INTO result_code FROM public.promotion_coupons WHERE promotion_id=p.id AND customer_id=c; EXIT; END IF; END;
  END LOOP;
 END IF;
 UPDATE public.promotion_visits SET customer_id=c,registered_at=coalesce(registered_at,now()) WHERE id=v.id;
 RETURN result_code;
END $$;
REVOKE ALL ON FUNCTION public.issue_promotion_coupon(uuid,uuid,text,text,text,text) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.issue_promotion_coupon(uuid,uuid,text,text,text,text) TO service_role;
CREATE OR REPLACE FUNCTION public.register_promotion_customer(_token uuid,_visit_id uuid,_name text,_phone text,_email text,_address text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN PERFORM public.issue_promotion_coupon(_token,_visit_id,_name,_phone,_email,_address); END $$;
CREATE FUNCTION public.public_promotion_details(_token uuid) RETURNS TABLE(name text,description text,active boolean,custom_code text,expires_at timestamptz,participant_limit integer,participant_count bigint,discount_type text,discount_value integer) LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT p.name,p.description,p.active AND (p.expires_at IS NULL OR p.expires_at>now()),p.custom_code,p.expires_at,p.participant_limit,(SELECT count(*) FROM public.promotion_coupons c WHERE c.promotion_id=p.id),p.discount_type,p.discount_value FROM public.promotions p WHERE p.token=_token; $$;
REVOKE ALL ON FUNCTION public.public_promotion_details(uuid) FROM PUBLIC; GRANT EXECUTE ON FUNCTION public.public_promotion_details(uuid) TO anon,authenticated,service_role;
CREATE FUNCTION public.quote_promotion_coupon(_code text,_name text,_phone text,_subtotal integer) RETURNS TABLE(promotion_name text,discount_cents integer) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c public.promotion_coupons; p public.promotions; normalized_phone text;
BEGIN
 normalized_phone:=regexp_replace(_phone,'[^0-9]','','g'); IF length(normalized_phone)=11 THEN normalized_phone:='55'||normalized_phone; END IF;
 SELECT * INTO c FROM public.promotion_coupons WHERE code=upper(btrim(_code));
 IF NOT FOUND OR NOT EXISTS(SELECT 1 FROM public.promotion_customers WHERE id=c.customer_id AND phone=normalized_phone AND public.promotion_contact_name(name)=public.promotion_contact_name(_name)) THEN RAISE EXCEPTION 'Código ou dados do cliente não conferem.'; END IF;
 IF c.redeemed_at IS NOT NULL THEN RAISE EXCEPTION 'Este código já foi resgatado.'; END IF;
 SELECT * INTO p FROM public.promotions WHERE id=c.promotion_id;
 IF NOT p.active OR (p.expires_at IS NOT NULL AND p.expires_at<=now()) THEN RAISE EXCEPTION 'Promoção encerrada ou expirada.'; END IF;
 IF _subtotal<0 THEN RAISE EXCEPTION 'Valor inválido.'; END IF;
 RETURN QUERY SELECT p.name,least(_subtotal,CASE WHEN p.discount_type='percent' THEN round(_subtotal::numeric*p.discount_value/100)::integer ELSE p.discount_value END);
END $$;
REVOKE ALL ON FUNCTION public.quote_promotion_coupon(text,text,text,integer) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.quote_promotion_coupon(text,text,text,integer) TO service_role;
CREATE FUNCTION public.apply_order_coupon() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE q record; BEGIN
 IF NEW.coupon_code IS NULL OR btrim(NEW.coupon_code)='' THEN NEW.coupon_code:=NULL; NEW.discount_cents:=0; RETURN NEW; END IF;
 NEW.coupon_code:=upper(btrim(NEW.coupon_code));
 PERFORM id FROM public.promotion_coupons WHERE code=NEW.coupon_code FOR UPDATE;
 SELECT * INTO q FROM public.quote_promotion_coupon(NEW.coupon_code,NEW.customer_name,NEW.customer_phone,NEW.subtotal_cents);
 NEW.discount_cents:=q.discount_cents; NEW.promotion_name:=q.promotion_name; NEW.total_cents:=NEW.subtotal_cents+NEW.delivery_fee_cents-NEW.discount_cents;
 IF NEW.payment_method='cash' AND NEW.change_for_cents IS NOT NULL AND NEW.change_for_cents<NEW.total_cents THEN RAISE EXCEPTION 'O valor para troco deve cobrir o total.'; END IF;
 RETURN NEW; END $$;
CREATE TRIGGER apply_order_coupon BEFORE INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.apply_order_coupon();
CREATE FUNCTION public.redeem_order_coupon() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NEW.coupon_code IS NOT NULL THEN UPDATE public.promotion_coupons SET redeemed_at=now(),order_id=NEW.id WHERE code=NEW.coupon_code AND redeemed_at IS NULL; IF NOT FOUND THEN RAISE EXCEPTION 'Este código já foi resgatado.'; END IF; END IF; RETURN NEW; END $$;
CREATE TRIGGER redeem_order_coupon AFTER INSERT ON public.orders FOR EACH ROW EXECUTE FUNCTION public.redeem_order_coupon();
CREATE FUNCTION public.place_online_order(_order jsonb,_items jsonb) RETURNS TABLE(order_number bigint,total_cents integer,tracking_token uuid) LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE o public.orders; BEGIN
 INSERT INTO public.orders(unit_id,customer_id,table_id,table_label,customer_name,customer_phone,fulfillment_type,neighborhood_id,address,address_number,address_complement,payment_method,change_for_cents,notes,subtotal_cents,delivery_fee_cents,total_cents,coupon_code) SELECT unit_id,customer_id,table_id,table_label,customer_name,customer_phone,fulfillment_type,neighborhood_id,address,address_number,address_complement,payment_method,change_for_cents,notes,subtotal_cents,delivery_fee_cents,total_cents,coupon_code FROM jsonb_populate_record(NULL::public.orders,_order) RETURNING * INTO o;
 INSERT INTO public.order_items(order_id,menu_item_id,item_name,quantity,unit_price_cents,selections,notes) SELECT o.id,menu_item_id,item_name,quantity,unit_price_cents,selections,notes FROM jsonb_populate_recordset(NULL::public.order_items,_items);
 IF NOT FOUND THEN RAISE EXCEPTION 'Pedido sem itens.'; END IF;
 RETURN QUERY SELECT o.order_number,o.total_cents,o.tracking_token;
END $$;
REVOKE ALL ON FUNCTION public.place_online_order(jsonb,jsonb) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.place_online_order(jsonb,jsonb) TO service_role;
CREATE FUNCTION public.redeem_counter_coupon(_id uuid,_operator uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM 1 FROM public.promotion_coupons c JOIN public.promotions p ON p.id=c.promotion_id WHERE c.id=_id AND p.active AND (p.expires_at IS NULL OR p.expires_at>now()); IF NOT FOUND THEN RAISE EXCEPTION 'Promoção encerrada ou expirada.'; END IF;
 UPDATE public.promotion_coupons SET redeemed_at=now(),redeemed_by=_operator WHERE id=_id AND redeemed_at IS NULL; IF NOT FOUND THEN RAISE EXCEPTION 'Este código já foi resgatado.'; END IF;
END $$;
REVOKE ALL ON FUNCTION public.redeem_counter_coupon(uuid,uuid) FROM PUBLIC,anon,authenticated; GRANT EXECUTE ON FUNCTION public.redeem_counter_coupon(uuid,uuid) TO service_role;
REVOKE ALL ON FUNCTION public.apply_order_coupon(),public.redeem_order_coupon(),public.promotion_contact_name(text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.promotion_contact_name(text) TO service_role;