ALTER TABLE public.cms_pages ADD COLUMN live_seo_title text NOT NULL DEFAULT '', ADD COLUMN live_seo_description text NOT NULL DEFAULT '';
UPDATE public.cms_pages SET live_seo_title=seo_title,live_seo_description=seo_description WHERE published;
CREATE OR REPLACE VIEW public.public_site_pages AS SELECT page_key,title,live,live_seo_title AS seo_title,live_seo_description AS seo_description FROM public.cms_pages WHERE published AND live IS NOT NULL;
CREATE OR REPLACE FUNCTION public.guard_cms_page() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$ DECLARE expected text; s jsonb; item jsonb; BEGIN
 expected:=CASE NEW.page_key WHEN 'home' THEN 'homepage' WHEN 'navigation' THEN 'navigation' WHEN 'footer' THEN 'footer' WHEN 'seo' THEN 'seo' WHEN 'impact' THEN 'impact' WHEN 'publications' THEN 'reports' ELSE 'content' END;
 IF NEW.module<>expected THEN RAISE EXCEPTION 'Page belongs to another module'; END IF;
 IF TG_OP='UPDATE' AND NEW.module<>OLD.module THEN RAISE EXCEPTION 'Module cannot be changed'; END IF;
 IF NEW.published AND NEW.live IS NOT NULL THEN
 IF NEW.page_key='navigation' THEN FOR item IN SELECT value FROM jsonb_array_elements(coalesce(NEW.live->'items','[]')) LOOP IF NOT ((item->>'href') ~ '^/[^/\\\s]*$' OR (item->>'href') ~ '^https://[^\s]+$') THEN RAISE EXCEPTION 'Unsafe navigation link'; END IF; END LOOP; END IF;
 FOR s IN SELECT value FROM jsonb_array_elements(coalesce(NEW.live->'sections','[]')) LOOP
 IF s->>'type'=ANY(ARRAY['impact','testimonials']) THEN FOR item IN SELECT value FROM jsonb_array_elements(coalesce(s->'items','[]')) LOOP IF coalesce((item->>'verified')::boolean,false)=false THEN RAISE EXCEPTION 'Impact and testimonials require verification'; END IF; END LOOP; END IF;
 END LOOP;
 END IF;
 NEW.updated_at:=now(); RETURN NEW; END $$;
CREATE TRIGGER guard_cms BEFORE INSERT OR UPDATE ON public.cms_pages FOR EACH ROW EXECUTE FUNCTION public.guard_cms_page();
CREATE OR REPLACE FUNCTION public.update_page_seo(_key text,_title text,_description text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE m text; BEGIN
 IF NOT public.can_manage(auth.uid(),'seo') THEN RAISE EXCEPTION 'SEO authorization required'; END IF;
 IF length(_title)>120 OR length(_description)>300 THEN RAISE EXCEPTION 'Search metadata too long'; END IF;
 m:=CASE _key WHEN 'home' THEN 'homepage' ELSE 'content' END;
 INSERT INTO public.cms_pages(page_key,title,module,draft,seo_title,seo_description,live_seo_title,live_seo_description,live,published) VALUES(_key,_key,m,'{"sections":[]}',_title,_description,_title,_description,'{"sections":[]}',true) ON CONFLICT(page_key) DO UPDATE SET seo_title=_title,seo_description=_description,live_seo_title=_title,live_seo_description=_description;
 INSERT INTO public.audit_logs(actor_id,action,module,record_id) VALUES(auth.uid(),'seo_update','seo',_key); END $$;
REVOKE ALL ON FUNCTION public.update_page_seo(text,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.update_page_seo(text,text,text) TO authenticated;
CREATE OR REPLACE FUNCTION public.validate_event_registration() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE e public.events%ROWTYPE; n integer; BEGIN
 IF public.can_manage(auth.uid(),'events') THEN RETURN NEW; END IF;
 SELECT * INTO e FROM public.events WHERE id=NEW.event_id FOR UPDATE;
 IF NOT FOUND OR NOT e.published OR e.archived OR NOT e.registration_enabled OR e.status<>'scheduled' THEN RAISE EXCEPTION 'Registration is not open for this event'; END IF;
 IF now()>coalesce(e.registration_deadline,e.starts_at) THEN RAISE EXCEPTION 'The registration deadline has passed'; END IF;
 IF e.capacity IS NOT NULL THEN SELECT count(*) INTO n FROM public.event_registrations WHERE event_id=NEW.event_id; IF n>=e.capacity THEN RAISE EXCEPTION 'This event is fully booked'; END IF; END IF;
 NEW.attended:=false;NEW.checked_in_at:=NULL;RETURN NEW;END $$;