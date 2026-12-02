CREATE TABLE public.promotions (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), token uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
 description text NOT NULL DEFAULT '' CHECK (char_length(description) <= 1000),
 active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE ON public.promotions TO authenticated;
GRANT ALL ON public.promotions TO service_role;
ALTER TABLE public.promotions ENABLE ROW LEVEL SECURITY;
CREATE POLICY promotions_admin_read ON public.promotions FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY promotions_admin_insert ON public.promotions FOR INSERT TO authenticated WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY promotions_admin_update ON public.promotions FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TABLE public.promotion_customers (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK (char_length(btrim(name)) BETWEEN 2 AND 100),
 phone text NOT NULL UNIQUE CHECK (phone ~ '^55[1-9][0-9]9[0-9]{8}$'),
 email text NOT NULL DEFAULT '' CHECK (char_length(email) <= 255 AND (email = '' OR email ~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$')),
 address text NOT NULL CHECK (char_length(btrim(address)) BETWEEN 2 AND 240), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, UPDATE ON public.promotion_customers TO authenticated;
GRANT ALL ON public.promotion_customers TO service_role;
ALTER TABLE public.promotion_customers ENABLE ROW LEVEL SECURITY;
CREATE POLICY promotion_customers_admin_read ON public.promotion_customers FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY promotion_customers_admin_update ON public.promotion_customers FOR UPDATE TO authenticated USING ((select public.has_role((select auth.uid()), 'admin'))) WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE TABLE public.promotion_visits (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), promotion_id uuid NOT NULL REFERENCES public.promotions(id),
 customer_id uuid REFERENCES public.promotion_customers(id), active_at_access boolean NOT NULL,
 accessed_at timestamptz NOT NULL DEFAULT now(), registered_at timestamptz, fingerprint text NOT NULL CHECK (char_length(fingerprint) = 64)
);
GRANT SELECT ON public.promotion_visits TO authenticated;
GRANT ALL ON public.promotion_visits TO service_role;
ALTER TABLE public.promotion_visits ENABLE ROW LEVEL SECURITY;
CREATE POLICY promotion_visits_admin_read ON public.promotion_visits FOR SELECT TO authenticated USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE INDEX promotion_visits_promotion_time_idx ON public.promotion_visits(promotion_id, accessed_at DESC, id);
CREATE INDEX promotion_visits_customer_idx ON public.promotion_visits(customer_id, accessed_at DESC);
CREATE INDEX promotion_visits_fingerprint_time_idx ON public.promotion_visits(fingerprint, accessed_at DESC);
CREATE FUNCTION public.read_public_promotion(_token uuid) RETURNS TABLE(name text, description text, active boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
 SELECT p.name, p.description, p.active FROM public.promotions p WHERE p.token = _token;
$$;
REVOKE ALL ON FUNCTION public.read_public_promotion(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.read_public_promotion(uuid) TO anon, authenticated, service_role;
CREATE FUNCTION public.begin_promotion_visit(_token uuid, _fingerprint text) RETURNS uuid
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.promotions; v uuid;
BEGIN
 IF char_length(_fingerprint) <> 64 THEN RAISE EXCEPTION 'Invalid access'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_fingerprint, 0));
 SELECT * INTO p FROM public.promotions WHERE token = _token;
 IF NOT FOUND THEN RAISE EXCEPTION 'Promotion not found'; END IF;
 IF (SELECT count(*) FROM public.promotion_visits WHERE fingerprint = _fingerprint AND accessed_at > now() - interval '1 hour') >= 60 THEN RAISE EXCEPTION 'Too many accesses'; END IF;
 INSERT INTO public.promotion_visits(promotion_id, active_at_access, fingerprint) VALUES (p.id, p.active, _fingerprint) RETURNING id INTO v;
 RETURN v;
END $$;
REVOKE ALL ON FUNCTION public.begin_promotion_visit(uuid,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.begin_promotion_visit(uuid,text) TO service_role;
CREATE FUNCTION public.register_promotion_customer(_token uuid, _visit_id uuid, _name text, _phone text, _email text, _address text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE p public.promotions; v public.promotion_visits; c uuid;
BEGIN
 SELECT * INTO p FROM public.promotions WHERE token = _token FOR SHARE;
 IF NOT FOUND OR NOT p.active THEN RAISE EXCEPTION 'Promotion ended'; END IF;
 SELECT * INTO v FROM public.promotion_visits WHERE id = _visit_id AND promotion_id = p.id FOR UPDATE;
 IF NOT FOUND OR v.accessed_at < now() - interval '24 hours' THEN RAISE EXCEPTION 'Invalid access'; END IF;
 IF v.customer_id IS NOT NULL THEN RETURN; END IF;
 INSERT INTO public.promotion_customers(name, phone, email, address) VALUES(btrim(_name), _phone, lower(btrim(_email)), btrim(_address)) ON CONFLICT(phone) DO NOTHING RETURNING id INTO c;
 IF c IS NULL THEN SELECT id INTO c FROM public.promotion_customers WHERE phone = _phone; END IF;
 UPDATE public.promotion_visits SET customer_id = c, registered_at = now() WHERE id = v.id;
END $$;
REVOKE ALL ON FUNCTION public.register_promotion_customer(uuid,uuid,text,text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.register_promotion_customer(uuid,uuid,text,text,text,text) TO service_role;