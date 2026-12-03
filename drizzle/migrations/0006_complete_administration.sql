ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'content_manager';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'programme_manager';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'finance_officer';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'volunteer_coordinator';
ALTER TYPE public.app_role ADD VALUE IF NOT EXISTS 'case_officer';
CREATE OR REPLACE FUNCTION public.can_manage(_user_id uuid, _module text) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND (role::text='admin' OR
 (role::text='content_manager' AND _module=ANY(ARRAY['content','homepage','posts','gallery','about','team','partners','navigation','footer','seo','reports','messages','newsletter'])) OR
 (role::text='programme_manager' AND _module=ANY(ARRAY['programs','projects','events','impact'])) OR
 (role::text='finance_officer' AND _module=ANY(ARRAY['donations','campaigns','finances'])) OR
 (role::text='volunteer_coordinator' AND _module='volunteers') OR (role::text='case_officer' AND _module='assistance')))
 AND (NOT EXISTS(SELECT 1 FROM auth.mfa_factors WHERE user_id=_user_id AND status='verified') OR coalesce(auth.jwt()->>'aal','aal1')='aal2')
$$;
REVOKE ALL ON FUNCTION public.can_manage(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_manage(uuid,text) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.is_staff(_user_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT EXISTS(SELECT 1 FROM public.user_roles WHERE user_id=_user_id AND role::text=ANY(ARRAY['admin','content_manager','programme_manager','finance_officer','volunteer_coordinator','case_officer'])) $$;
DO $$ DECLARE p record; mod text; q text; c text; BEGIN
 FOR p IN SELECT * FROM pg_policies WHERE schemaname='public' AND tablename=ANY(ARRAY['programs','projects','posts','campaigns','donations','volunteer_applications','volunteer_hours','assistance_requests','events','event_registrations','messages','about_sections','team_members','partners','gallery_albums','gallery_items','project_finances','site_settings','user_roles']) LOOP
 mod:=CASE p.tablename WHEN 'volunteer_applications' THEN 'volunteers' WHEN 'volunteer_hours' THEN 'volunteers' WHEN 'assistance_requests' THEN 'assistance' WHEN 'event_registrations' THEN 'events' WHEN 'about_sections' THEN 'about' WHEN 'team_members' THEN 'team' WHEN 'gallery_albums' THEN 'gallery' WHEN 'gallery_items' THEN 'gallery' WHEN 'project_finances' THEN 'finances' WHEN 'site_settings' THEN 'settings' WHEN 'user_roles' THEN 'staff' ELSE p.tablename END;
 q:=p.qual; c:=p.with_check;
 q:=replace(q,'is_staff(auth.uid())',format('public.can_manage(auth.uid(),%L)',mod)); c:=replace(c,'is_staff(auth.uid())',format('public.can_manage(auth.uid(),%L)',mod));
 IF NOT (p.cmd='DELETE' AND p.tablename=ANY(ARRAY['assistance_requests','events'])) THEN
 q:=replace(q,'has_role(auth.uid(), ''admin''::app_role)',format('public.can_manage(auth.uid(),%L)',mod)); c:=replace(c,'has_role(auth.uid(), ''admin''::app_role)',format('public.can_manage(auth.uid(),%L)',mod));
 END IF;
 IF q IS DISTINCT FROM p.qual OR c IS DISTINCT FROM p.with_check THEN
 EXECUTE format('ALTER POLICY %I ON public.%I %s %s',p.policyname,p.tablename,CASE WHEN q IS NOT NULL THEN 'USING ('||q||')' ELSE '' END,CASE WHEN c IS NOT NULL THEN 'WITH CHECK ('||c||')' ELSE '' END);
 END IF;
 END LOOP;
END $$;
DROP POLICY IF EXISTS "admins manage roles" ON public.user_roles;
REVOKE INSERT,UPDATE,DELETE ON public.user_roles FROM authenticated;
ALTER POLICY "staff read media" ON storage.objects USING(bucket_id='media' AND (public.can_manage(auth.uid(),'content') OR public.can_manage(auth.uid(),'projects') OR public.can_manage(auth.uid(),'campaigns') OR public.can_manage(auth.uid(),'settings')));
ALTER POLICY "staff upload media" ON storage.objects WITH CHECK(bucket_id='media' AND (public.can_manage(auth.uid(),'content') OR public.can_manage(auth.uid(),'projects') OR public.can_manage(auth.uid(),'campaigns') OR public.can_manage(auth.uid(),'settings')));
ALTER POLICY "staff update media" ON storage.objects USING(bucket_id='media' AND public.can_manage(auth.uid(),'settings')) WITH CHECK(bucket_id='media' AND public.can_manage(auth.uid(),'settings'));
ALTER POLICY "staff delete media" ON storage.objects USING(bucket_id='media' AND public.can_manage(auth.uid(),'settings'));
ALTER POLICY "gallery files admin read" ON storage.objects USING(bucket_id='gallery' AND public.can_manage(auth.uid(),'gallery'));
ALTER POLICY "gallery files admin insert" ON storage.objects WITH CHECK(bucket_id='gallery' AND public.can_manage(auth.uid(),'gallery'));
ALTER POLICY "gallery files admin delete" ON storage.objects USING(bucket_id='gallery' AND public.can_manage(auth.uid(),'gallery'));
CREATE OR REPLACE FUNCTION public.gallery_set_featured(_item_id uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$ DECLARE aid uuid; BEGIN IF NOT public.can_manage(auth.uid(),'gallery') THEN RAISE EXCEPTION 'Access denied'; END IF; SELECT album_id INTO aid FROM public.gallery_items WHERE id=_item_id AND kind='photo'; IF aid IS NULL THEN RAISE EXCEPTION 'Photo not found'; END IF; UPDATE public.gallery_items SET featured=false WHERE album_id=aid; UPDATE public.gallery_items SET featured=true WHERE id=_item_id; END $$;
ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS footer_text text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS copyright_text text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS seo_title text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS seo_description text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS brand_palette text NOT NULL DEFAULT 'foundation', ADD COLUMN IF NOT EXISTS newsletter_enabled boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS newsletter_intro text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS maintenance_mode boolean NOT NULL DEFAULT false, ADD COLUMN IF NOT EXISTS maintenance_message text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS donation_enabled boolean NOT NULL DEFAULT true;
CREATE TABLE public.cms_pages(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), page_key text UNIQUE NOT NULL CHECK(page_key ~ '^[a-z][a-z0-9-]{0,79}$'), title text NOT NULL, module text NOT NULL DEFAULT 'content' CHECK(module=ANY(ARRAY['content','homepage','navigation','footer','seo','impact','reports'])), draft jsonb NOT NULL DEFAULT '{}'::jsonb, live jsonb, published boolean NOT NULL DEFAULT false, seo_title text NOT NULL DEFAULT '', seo_description text NOT NULL DEFAULT '', updated_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.cms_pages TO authenticated; GRANT ALL ON public.cms_pages TO service_role;
ALTER TABLE public.cms_pages ENABLE ROW LEVEL SECURITY;
CREATE POLICY "module page management" ON public.cms_pages FOR ALL TO authenticated USING(public.can_manage(auth.uid(),module)) WITH CHECK(public.can_manage(auth.uid(),module));
CREATE VIEW public.public_site_pages AS SELECT page_key,title,live,seo_title,seo_description FROM public.cms_pages WHERE published AND live IS NOT NULL;
GRANT SELECT ON public.public_site_pages TO anon,authenticated;
CREATE TABLE public.content_revisions(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), table_name text NOT NULL, record_id text NOT NULL, module text NOT NULL, snapshot jsonb NOT NULL, actor_id uuid, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.content_revisions TO authenticated; GRANT ALL ON public.content_revisions TO service_role;
ALTER TABLE public.content_revisions ENABLE ROW LEVEL SECURITY;
CREATE POLICY "authorized revisions read" ON public.content_revisions FOR SELECT TO authenticated USING(public.can_manage(auth.uid(),module));
CREATE TABLE public.audit_logs(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), actor_id uuid, action text NOT NULL, module text NOT NULL, record_id text, details jsonb NOT NULL DEFAULT '{}'::jsonb, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.audit_logs TO authenticated; GRANT ALL ON public.audit_logs TO service_role;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY "administrative audit read" ON public.audit_logs FOR SELECT TO authenticated USING(public.can_manage(auth.uid(),'audit'));
CREATE INDEX audit_logs_created ON public.audit_logs(created_at DESC);
CREATE OR REPLACE FUNCTION public.capture_admin_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE oldrow jsonb; newrow jsonb; rid text; act text; BEGIN
 oldrow:=CASE WHEN TG_OP='INSERT' THEN NULL ELSE to_jsonb(OLD) END; newrow:=CASE WHEN TG_OP='DELETE' THEN NULL ELSE to_jsonb(NEW) END;
 rid:=coalesce(newrow->>'id',oldrow->>'id',newrow->>'project_id',oldrow->>'project_id'); act:=lower(TG_OP);
 IF TG_OP='UPDATE' AND oldrow->>'published' IS DISTINCT FROM newrow->>'published' THEN act:=CASE WHEN newrow->>'published'='true' THEN 'publish' ELSE 'unpublish' END; END IF;
 IF auth.uid() IS NOT NULL AND public.is_staff(auth.uid()) THEN
 INSERT INTO public.audit_logs(actor_id,action,module,record_id,details) VALUES(auth.uid(),act,TG_ARGV[0],rid,jsonb_build_object('table',TG_TABLE_NAME,'status',newrow->>'status'));
 END IF;
 IF oldrow IS NOT NULL AND TG_ARGV[0]=ANY(ARRAY['content','homepage','navigation','footer','seo','impact','reports','programs','projects','posts','about','team','partners','campaigns','events','settings']) THEN INSERT INTO public.content_revisions(table_name,record_id,module,snapshot,actor_id) VALUES(TG_TABLE_NAME,rid,coalesce(oldrow->>'module',TG_ARGV[0]),oldrow,auth.uid()); END IF;
 IF TG_OP='DELETE' THEN RETURN OLD; ELSE RETURN NEW; END IF;
 END $$;
DO $$ DECLARE t text; m text; BEGIN FOREACH t IN ARRAY ARRAY['cms_pages','site_settings','programs','projects','posts','about_sections','team_members','partners','campaigns','events','gallery_items','gallery_albums','donations','project_finances','assistance_requests','user_roles'] LOOP m:=CASE t WHEN 'cms_pages' THEN 'content' WHEN 'site_settings' THEN 'settings' WHEN 'about_sections' THEN 'about' WHEN 'team_members' THEN 'team' WHEN 'gallery_items' THEN 'gallery' WHEN 'gallery_albums' THEN 'gallery' WHEN 'project_finances' THEN 'finances' WHEN 'assistance_requests' THEN 'assistance' WHEN 'user_roles' THEN 'staff' ELSE t END; EXECUTE format('CREATE TRIGGER audit_changes AFTER INSERT OR UPDATE OR DELETE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.capture_admin_change(%L)',t,m); END LOOP; END $$;
CREATE TABLE public.admin_invitations(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text NOT NULL, token_hash text UNIQUE NOT NULL, roles text[] NOT NULL, invited_by uuid NOT NULL, expires_at timestamptz NOT NULL DEFAULT (now()+interval '48 hours'), accepted_at timestamptz, revoked boolean NOT NULL DEFAULT false, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.admin_invitations TO authenticated; GRANT ALL ON public.admin_invitations TO service_role;
ALTER TABLE public.admin_invitations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Super Admin invitations read" ON public.admin_invitations FOR SELECT TO authenticated USING(public.can_manage(auth.uid(),'staff'));
CREATE OR REPLACE FUNCTION public.create_admin_invitation(_email text,_hash text,_roles text[]) RETURNS uuid LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE rid uuid; BEGIN
 IF NOT public.can_manage(auth.uid(),'staff') THEN RAISE EXCEPTION 'Super Admin required'; END IF;
 IF _email !~ '^[^\s@]+@[^\s@]+\.[^\s@]+$' OR length(_hash)<>64 OR cardinality(_roles)<1 OR NOT _roles <@ ARRAY['admin','content_manager','programme_manager','finance_officer','volunteer_coordinator','case_officer']::text[] THEN RAISE EXCEPTION 'Invalid invitation'; END IF;
 INSERT INTO public.admin_invitations(email,token_hash,roles,invited_by) VALUES(lower(trim(_email)),_hash,_roles,auth.uid()) RETURNING id INTO rid;
 INSERT INTO public.audit_logs(actor_id,action,module,record_id) VALUES(auth.uid(),'invite','staff',rid::text); RETURN rid; END $$;
CREATE OR REPLACE FUNCTION public.accept_admin_invitation(_hash text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ DECLARE inv public.admin_invitations; mail text; confirmed timestamptz; r text; BEGIN
 IF auth.uid() IS NULL THEN RAISE EXCEPTION 'Sign in required'; END IF;
 SELECT email,email_confirmed_at INTO mail,confirmed FROM auth.users WHERE id=auth.uid();
 SELECT * INTO inv FROM public.admin_invitations WHERE token_hash=_hash FOR UPDATE;
 IF inv.id IS NULL OR inv.revoked OR inv.accepted_at IS NOT NULL OR inv.expires_at<=now() OR lower(mail)<>inv.email OR confirmed IS NULL THEN RAISE EXCEPTION 'Invitation is invalid, expired, already used, or belongs to another verified email'; END IF;
 UPDATE public.admin_invitations SET accepted_at=now() WHERE id=inv.id;
 FOREACH r IN ARRAY inv.roles LOOP INSERT INTO public.user_roles(user_id,role) VALUES(auth.uid(),r::public.app_role) ON CONFLICT(user_id,role) DO NOTHING; END LOOP;
 INSERT INTO public.audit_logs(actor_id,action,module,record_id) VALUES(auth.uid(),'accept_invitation','staff',inv.id::text); END $$;
CREATE OR REPLACE FUNCTION public.change_admin_role(_user_id uuid,_role text,_grant boolean) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN
 PERFORM pg_advisory_xact_lock(714140);
 IF NOT public.can_manage(auth.uid(),'staff') THEN RAISE EXCEPTION 'Super Admin required'; END IF;
 IF _role<>ALL(ARRAY['admin','content_manager','programme_manager','finance_officer','volunteer_coordinator','case_officer','editor']) THEN RAISE EXCEPTION 'Unknown role'; END IF;
 IF _grant AND NOT public.is_staff(_user_id) THEN RAISE EXCEPTION 'Invite new administrators before assigning access'; END IF;
 IF NOT _grant AND _role='admin' AND (SELECT count(*) FROM public.user_roles WHERE role::text='admin')<=1 THEN RAISE EXCEPTION 'The last Super Admin cannot be removed'; END IF;
 IF _grant THEN INSERT INTO public.user_roles(user_id,role) VALUES(_user_id,_role::public.app_role) ON CONFLICT(user_id,role) DO NOTHING; ELSE DELETE FROM public.user_roles WHERE user_id=_user_id AND role::text=_role; END IF; END $$;
CREATE OR REPLACE FUNCTION public.revoke_admin_invitation(_id uuid) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT public.can_manage(auth.uid(),'staff') THEN RAISE EXCEPTION 'Super Admin required'; END IF; UPDATE public.admin_invitations SET revoked=true WHERE id=_id; INSERT INTO public.audit_logs(actor_id,action,module,record_id) VALUES(auth.uid(),'revoke_invitation','staff',_id::text); END $$;
CREATE OR REPLACE FUNCTION public.record_admin_access(_module text,_record_id text DEFAULT NULL) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$ BEGIN IF NOT public.can_manage(auth.uid(),CASE WHEN _module='login' THEN 'overview' ELSE _module END) AND NOT (_module='login' AND public.is_staff(auth.uid())) THEN RAISE EXCEPTION 'Access denied'; END IF; INSERT INTO public.audit_logs(actor_id,action,module,record_id) VALUES(auth.uid(),CASE WHEN _module='login' THEN 'login' ELSE 'access' END,_module,_record_id); END $$;
REVOKE ALL ON FUNCTION public.create_admin_invitation(text,text,text[]),public.accept_admin_invitation(text),public.change_admin_role(uuid,text,boolean),public.revoke_admin_invitation(uuid),public.record_admin_access(text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.create_admin_invitation(text,text,text[]),public.accept_admin_invitation(text),public.change_admin_role(uuid,text,boolean),public.revoke_admin_invitation(uuid),public.record_admin_access(text,text) TO authenticated;
CREATE TABLE public.newsletter_subscribers(id uuid PRIMARY KEY DEFAULT gen_random_uuid(), email text UNIQUE NOT NULL CHECK(email ~ '^[^\s@]+@[^\s@]+\.[^\s@]+$'), consent boolean NOT NULL DEFAULT true CHECK(consent), active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT,INSERT,UPDATE,DELETE ON public.newsletter_subscribers TO authenticated; GRANT INSERT ON public.newsletter_subscribers TO anon; GRANT ALL ON public.newsletter_subscribers TO service_role;
ALTER TABLE public.newsletter_subscribers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public newsletter subscribe" ON public.newsletter_subscribers FOR INSERT TO anon,authenticated WITH CHECK(consent AND active AND EXISTS(SELECT 1 FROM public.site_settings WHERE id=1 AND newsletter_enabled));
CREATE POLICY "newsletter management" ON public.newsletter_subscribers FOR ALL TO authenticated USING(public.can_manage(auth.uid(),'newsletter')) WITH CHECK(public.can_manage(auth.uid(),'newsletter'));