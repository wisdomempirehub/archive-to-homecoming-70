CREATE TABLE public.partners (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK (length(trim(title)) BETWEEN 1 AND 200),
 slug text NOT NULL UNIQUE CHECK (length(slug) BETWEEN 1 AND 80),
 body text NOT NULL DEFAULT '' CHECK (length(body) <= 6000),
 image_url text CHECK (image_url IS NULL OR (length(image_url) <= 4000 AND image_url ~ '^https://')),
 website text NOT NULL DEFAULT '' CHECK (website = '' OR (length(website) <= 2000 AND website ~ '^https://[^[:space:]]+$')),
 category text NOT NULL DEFAULT 'Collaboration' CHECK (category IN ('Corporate social responsibility','Institutional partnerships','Sponsorships','Collaboration')),
 sort_order integer NOT NULL DEFAULT 0,
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.partners TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.partners TO authenticated;
GRANT ALL ON public.partners TO service_role;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
CREATE POLICY "approved partners public" ON public.partners FOR SELECT TO anon, authenticated USING (published = true);
CREATE POLICY "admins manage partners" ON public.partners FOR ALL TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER partners_updated_at BEFORE UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE FUNCTION public.validate_partnership_inquiry() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF NEW.kind = 'partner' THEN
  IF length(trim(NEW.name)) NOT BETWEEN 1 AND 120 OR length(NEW.email) > 255 OR NEW.email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' OR length(coalesce(NEW.phone,'')) > 40 OR length(coalesce(NEW.subject,'')) > 200 OR length(trim(NEW.message)) NOT BETWEEN 1 AND 4000 THEN
   RAISE EXCEPTION 'Please provide valid partnership inquiry details.';
  END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER partnership_inquiry_validation BEFORE INSERT OR UPDATE ON public.messages FOR EACH ROW EXECUTE FUNCTION public.validate_partnership_inquiry();