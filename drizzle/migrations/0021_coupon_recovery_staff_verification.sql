CREATE TABLE public.promotion_coupon_recoveries (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 customer_id uuid NOT NULL REFERENCES public.promotion_customers(id) ON DELETE CASCADE,
 requested_name text NOT NULL,
 requested_phone text NOT NULL,
 fingerprint text NOT NULL CHECK (char_length(fingerprint) = 64),
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','verified')),
 created_at timestamptz NOT NULL DEFAULT now(),
 verified_at timestamptz,
 verified_by uuid
);
GRANT ALL ON public.promotion_coupon_recoveries TO service_role;
ALTER TABLE public.promotion_coupon_recoveries ENABLE ROW LEVEL SECURITY;
CREATE INDEX promotion_coupon_recoveries_customer_idx ON public.promotion_coupon_recoveries(customer_id);
CREATE INDEX promotion_coupon_recoveries_pending_idx ON public.promotion_coupon_recoveries(status, created_at);
CREATE INDEX promotion_coupon_recoveries_fingerprint_idx ON public.promotion_coupon_recoveries(fingerprint, created_at DESC);
CREATE UNIQUE INDEX promotion_coupon_recoveries_one_pending_idx ON public.promotion_coupon_recoveries(customer_id) WHERE status = 'pending';

CREATE FUNCTION public.request_promotion_coupon_recovery(_name text, _phone text, _fingerprint text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE c uuid;
BEGIN
 IF char_length(_fingerprint) <> 64 THEN RAISE EXCEPTION 'Solicitação inválida.'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_fingerprint, 0));
 IF (SELECT count(*) FROM public.promotion_coupon_recoveries WHERE fingerprint = _fingerprint AND created_at > now() - interval '1 hour') >= 5 THEN
  RAISE EXCEPTION 'Muitas solicitações. Tente novamente mais tarde.';
 END IF;
 SELECT id INTO c FROM public.promotion_customers
 WHERE phone = _phone AND public.promotion_contact_name(name) = public.promotion_contact_name(_name);
 IF c IS NOT NULL THEN
  INSERT INTO public.promotion_coupon_recoveries(customer_id, requested_name, requested_phone, fingerprint)
  VALUES (c, btrim(_name), _phone, _fingerprint)
  ON CONFLICT (customer_id) WHERE status = 'pending' DO NOTHING;
 END IF;
END $$;
REVOKE ALL ON FUNCTION public.request_promotion_coupon_recovery(text,text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.request_promotion_coupon_recovery(text,text,text) TO service_role;

CREATE FUNCTION public.verify_promotion_coupon_recovery(_id uuid, _operator uuid)
RETURNS TABLE(code text, promotion_name text, redeemed_at timestamptz, active boolean, expires_at timestamptz)
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE r public.promotion_coupon_recoveries;
BEGIN
 SELECT * INTO r FROM public.promotion_coupon_recoveries WHERE id = _id AND status = 'pending' FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Esta solicitação já foi conferida.'; END IF;
 UPDATE public.promotion_coupon_recoveries SET status = 'verified', verified_at = now(), verified_by = _operator WHERE id = r.id;
 RETURN QUERY
 SELECT c.code, p.name, c.redeemed_at, p.active, p.expires_at
 FROM public.promotion_coupons c JOIN public.promotions p ON p.id = c.promotion_id
 WHERE c.customer_id = r.customer_id ORDER BY c.created_at DESC, c.code;
END $$;
REVOKE ALL ON FUNCTION public.verify_promotion_coupon_recovery(uuid,uuid) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.verify_promotion_coupon_recovery(uuid,uuid) TO service_role;