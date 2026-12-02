ALTER TABLE public.site_settings
  ADD COLUMN IF NOT EXISTS district text,
  ADD COLUMN IF NOT EXISTS whatsapp text,
  ADD COLUMN IF NOT EXISTS map_latitude double precision CHECK (map_latitude IS NULL OR map_latitude BETWEEN -90 AND 90),
  ADD COLUMN IF NOT EXISTS map_longitude double precision CHECK (map_longitude IS NULL OR map_longitude BETWEEN -180 AND 180),
  ADD COLUMN IF NOT EXISTS address_verified boolean NOT NULL DEFAULT false;

CREATE INDEX IF NOT EXISTS messages_email_created_idx ON public.messages (lower(email), created_at);

CREATE OR REPLACE FUNCTION public.limit_message_rate()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND public.is_staff(auth.uid()) THEN RETURN NEW; END IF;
  IF (SELECT count(*) FROM public.messages WHERE lower(email) = lower(NEW.email) AND created_at > now() - interval '1 hour') >= 3 THEN
    RAISE EXCEPTION 'rate_limited' USING ERRCODE = 'P0001';
  END IF;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS messages_rate_limit ON public.messages;
CREATE TRIGGER messages_rate_limit BEFORE INSERT ON public.messages FOR EACH ROW EXECUTE FUNCTION public.limit_message_rate();