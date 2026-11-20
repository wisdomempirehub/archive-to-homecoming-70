CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  venue text NOT NULL DEFAULT '',
  district text,
  country text NOT NULL DEFAULT 'Uganda',
  image_url text,
  registration_enabled boolean NOT NULL DEFAULT true,
  registration_deadline timestamptz,
  capacity integer CHECK (capacity IS NULL OR capacity > 0),
  organizer_name text NOT NULL DEFAULT '',
  organizer_email text,
  organizer_phone text,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled','postponed','cancelled','completed')),
  published boolean NOT NULL DEFAULT false,
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at >= starts_at)
);
GRANT SELECT ON public.events TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.events TO authenticated;
GRANT ALL ON public.events TO service_role;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public reads published events" ON public.events FOR SELECT TO anon, authenticated USING (published AND NOT archived);
CREATE POLICY "Staff read events" ON public.events FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff insert events" ON public.events FOR INSERT TO authenticated WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff update events" ON public.events FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Admins delete events" ON public.events FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER events_touch BEFORE UPDATE ON public.events FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.event_registrations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  full_name text NOT NULL CHECK (char_length(full_name) BETWEEN 1 AND 120),
  email text NOT NULL CHECK (char_length(email) BETWEEN 3 AND 255),
  phone text CHECK (phone IS NULL OR char_length(phone) <= 40),
  organization text CHECK (organization IS NULL OR char_length(organization) <= 160),
  notes text CHECK (notes IS NULL OR char_length(notes) <= 1000),
  consent boolean NOT NULL,
  attended boolean NOT NULL DEFAULT false,
  checked_in_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, email)
);
CREATE INDEX event_registrations_event_idx ON public.event_registrations(event_id);
GRANT INSERT ON public.event_registrations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.event_registrations TO authenticated;
GRANT ALL ON public.event_registrations TO service_role;
ALTER TABLE public.event_registrations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public registers" ON public.event_registrations FOR INSERT TO anon, authenticated
  WITH CHECK (consent AND NOT attended AND checked_in_at IS NULL);
CREATE POLICY "Staff read registrations" ON public.event_registrations FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff update registrations" ON public.event_registrations FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Staff delete registrations" ON public.event_registrations FOR DELETE TO authenticated USING (public.is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.event_registration_count(_event_id uuid)
RETURNS integer LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT count(*)::int FROM public.event_registrations r
  JOIN public.events e ON e.id = r.event_id
  WHERE r.event_id = _event_id AND e.published AND NOT e.archived
$$;
GRANT EXECUTE ON FUNCTION public.event_registration_count(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.validate_event_registration()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE e public.events%ROWTYPE; n integer;
BEGIN
  IF public.is_staff(auth.uid()) THEN RETURN NEW; END IF;
  SELECT * INTO e FROM public.events WHERE id = NEW.event_id FOR UPDATE;
  IF NOT FOUND OR NOT e.published OR e.archived OR NOT e.registration_enabled OR e.status <> 'scheduled' THEN
    RAISE EXCEPTION 'Registration is not open for this event';
  END IF;
  IF now() > coalesce(e.registration_deadline, e.starts_at) THEN
    RAISE EXCEPTION 'The registration deadline has passed';
  END IF;
  IF e.capacity IS NOT NULL THEN
    SELECT count(*) INTO n FROM public.event_registrations WHERE event_id = NEW.event_id;
    IF n >= e.capacity THEN RAISE EXCEPTION 'This event is fully booked'; END IF;
  END IF;
  NEW.attended := false; NEW.checked_in_at := NULL;
  RETURN NEW;
END $$;
CREATE TRIGGER event_registrations_validate BEFORE INSERT ON public.event_registrations FOR EACH ROW EXECUTE FUNCTION public.validate_event_registration();