create type public.app_role as enum ('admin','editor');
create table public.user_roles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users(id) on delete cascade not null,
  role app_role not null,
  unique (user_id, role)
);
grant select on public.user_roles to authenticated;
grant all on public.user_roles to service_role;
alter table public.user_roles enable row level security;

create or replace function public.has_role(_user_id uuid, _role app_role)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role = _role)
$$;
create or replace function public.is_staff(_user_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.user_roles where user_id = _user_id and role in ('admin','editor'))
$$;

create policy "own roles readable" on public.user_roles for select to authenticated using (user_id = auth.uid() or public.has_role(auth.uid(),'admin'));
create policy "admins manage roles" on public.user_roles for all to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));

create or replace function public.handle_first_admin()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.user_roles where role = 'admin') then
    insert into public.user_roles(user_id, role) values (new.id, 'admin');
  end if;
  return new;
end $$;
create trigger on_auth_user_created_admin after insert on auth.users for each row execute function public.handle_first_admin();

create or replace function public.touch_updated_at() returns trigger language plpgsql set search_path = public as $$
begin new.updated_at = now(); return new; end $$;

create table public.site_settings (
  id int primary key default 1 check (id = 1),
  org_name text not null default 'Servio Hope Foundation',
  abbreviation text not null default 'SHF',
  motto text not null default 'Serving Humanity. Inspiring Hope.',
  country text not null default 'Uganda',
  legal_status text not null default 'Registration in progress',
  registration_number text,
  domain text default 'serviohopefoundation.org',
  email text, phone text, address text,
  hero_title text not null default 'Serving humanity. Inspiring hope.',
  hero_subtitle text not null default 'A Ugandan humanitarian foundation working in education, healthcare, youth empowerment and community development.',
  hero_image_url text,
  about_intro text, mission text, vision text, values text,
  donate_intro text, donate_instructions text,
  volunteer_intro text,
  logo_url text, header_logo_url text, footer_logo_url text, favicon_url text, og_image_url text,
  facebook_url text, x_url text, instagram_url text, linkedin_url text, youtube_url text,
  updated_at timestamptz not null default now()
);
grant select on public.site_settings to anon, authenticated;
grant update on public.site_settings to authenticated;
grant all on public.site_settings to service_role;
alter table public.site_settings enable row level security;
create policy "settings public read" on public.site_settings for select to anon, authenticated using (true);
create policy "settings admin update" on public.site_settings for update to authenticated using (public.has_role(auth.uid(),'admin')) with check (public.has_role(auth.uid(),'admin'));
create trigger t_settings before update on public.site_settings for each row execute function public.touch_updated_at();

create table public.programs (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null default '',
  body text not null default '',
  image_url text,
  sort_order int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.projects (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  summary text not null default '',
  body text not null default '',
  location text,
  status text not null default 'planned' check (status in ('planned','ongoing','completed')),
  program_id uuid references public.programs(id) on delete set null,
  image_url text,
  sort_order int not null default 0,
  published boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.posts (
  id uuid primary key default gen_random_uuid(),
  slug text not null unique,
  title text not null,
  excerpt text not null default '',
  body text not null default '',
  cover_url text,
  published boolean not null default false,
  published_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
grant select on public.programs, public.projects, public.posts to anon, authenticated;
grant insert, update, delete on public.programs, public.projects, public.posts to authenticated;
grant all on public.programs, public.projects, public.posts to service_role;
do $$ declare t text; begin
  foreach t in array array['programs','projects','posts'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy "public read published" on public.%I for select to anon, authenticated using (published or public.is_staff(auth.uid()))', t);
    execute format('create policy "staff insert" on public.%I for insert to authenticated with check (public.is_staff(auth.uid()))', t);
    execute format('create policy "staff update" on public.%I for update to authenticated using (public.is_staff(auth.uid())) with check (public.is_staff(auth.uid()))', t);
    execute format('create policy "staff delete" on public.%I for delete to authenticated using (public.is_staff(auth.uid()))', t);
    execute format('create trigger t_upd before update on public.%I for each row execute function public.touch_updated_at()', t);
  end loop;
end $$;

create table public.messages (
  id uuid primary key default gen_random_uuid(),
  kind text not null default 'contact' check (kind in ('contact','volunteer','partner')),
  name text not null check (char_length(name) between 1 and 120),
  email text not null check (char_length(email) between 3 and 255),
  phone text check (phone is null or char_length(phone) <= 40),
  subject text check (subject is null or char_length(subject) <= 200),
  message text not null check (char_length(message) between 1 and 4000),
  is_read boolean not null default false,
  created_at timestamptz not null default now()
);
grant insert on public.messages to anon, authenticated;
grant select, update, delete on public.messages to authenticated;
grant all on public.messages to service_role;
alter table public.messages enable row level security;
create policy "anyone can submit" on public.messages for insert to anon, authenticated with check (is_read = false);
create policy "staff read" on public.messages for select to authenticated using (public.is_staff(auth.uid()));
create policy "staff update" on public.messages for update to authenticated using (public.is_staff(auth.uid()));
create policy "staff delete" on public.messages for delete to authenticated using (public.is_staff(auth.uid()));

insert into public.site_settings (id, about_intro, mission, vision, values, donate_intro, donate_instructions, volunteer_intro)
values (1,
 'Servio Hope Foundation (SHF) is a humanitarian and charitable foundation based in Uganda. We exist to serve vulnerable people and communities, beginning in Uganda, with the long-term ambition of extending our work across Africa and beyond.',
 'To serve vulnerable individuals and communities by improving access to education, healthcare, youth empowerment opportunities and sustainable community development.',
 'Communities across Africa where every person has the opportunity to live with dignity, health and hope.',
 'Compassion · Integrity · Accountability · Inclusion · Community ownership',
 'Your support helps us begin and sustain our work. Online giving is being set up — in the meantime, please contact us to arrange a contribution.',
 'Please contact the foundation directly for current giving options. We will only publish payment details once they have been verified.',
 'We welcome people who want to give their time and skills. Tell us a little about yourself and how you would like to help.');

insert into public.programs (slug, title, summary, body, sort_order, published) values
('education','Education','Helping children and young people access learning and stay in school.','Our education programme will focus on improving access to quality learning for children and young people in underserved communities. Programme details will be published here as activities are confirmed.',1,true),
('healthcare','Healthcare','Improving access to basic health services and health awareness.','Our healthcare programme aims to improve access to basic health services, health education and preventive care in communities with limited support.',2,true),
('youth-empowerment','Youth Empowerment','Equipping young people with skills, mentorship and opportunity.','Through mentorship, skills development and leadership opportunities, this programme seeks to help young people build productive, independent futures.',3,true),
('community-development','Community Development','Supporting community-led solutions for lasting change.','We work alongside communities to support locally led initiatives that strengthen livelihoods, wellbeing and resilience.',4,true);
create policy "staff read media" on storage.objects for select to authenticated using (bucket_id = 'media' and public.is_staff(auth.uid()));
create policy "staff upload media" on storage.objects for insert to authenticated with check (bucket_id = 'media' and public.is_staff(auth.uid()));
create policy "staff update media" on storage.objects for update to authenticated using (bucket_id = 'media' and public.is_staff(auth.uid()));
create policy "staff delete media" on storage.objects for delete to authenticated using (bucket_id = 'media' and public.is_staff(auth.uid()));
CREATE TABLE public.about_sections (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL UNIQUE,
 title text NOT NULL,
 body text NOT NULL DEFAULT '',
 image_url text,
 sort_order integer NOT NULL DEFAULT 0,
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.about_sections TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.about_sections TO authenticated;
GRANT ALL ON public.about_sections TO service_role;
ALTER TABLE public.about_sections ENABLE ROW LEVEL SECURITY;
CREATE POLICY "published or admin read" ON public.about_sections FOR SELECT TO anon, authenticated USING (published OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin insert" ON public.about_sections FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update" ON public.about_sections FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete" ON public.about_sections FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER about_sections_updated BEFORE UPDATE ON public.about_sections FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TABLE public.team_members (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 slug text NOT NULL UNIQUE,
 title text NOT NULL,
 position text NOT NULL DEFAULT '',
 body text NOT NULL DEFAULT '',
 image_url text,
 sort_order integer NOT NULL DEFAULT 0,
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.team_members TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.team_members TO authenticated;
GRANT ALL ON public.team_members TO service_role;
ALTER TABLE public.team_members ENABLE ROW LEVEL SECURITY;
CREATE POLICY "published or admin read" ON public.team_members FOR SELECT TO anon, authenticated USING (published OR public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin insert" ON public.team_members FOR INSERT TO authenticated WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin update" ON public.team_members FOR UPDATE TO authenticated USING (public.has_role(auth.uid(), 'admin')) WITH CHECK (public.has_role(auth.uid(), 'admin'));
CREATE POLICY "admin delete" ON public.team_members FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER team_members_updated BEFORE UPDATE ON public.team_members FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
ALTER TABLE public.programs ADD COLUMN IF NOT EXISTS objectives text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS activities text NOT NULL DEFAULT '', ADD COLUMN IF NOT EXISTS impact_metrics jsonb NOT NULL DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS gallery jsonb NOT NULL DEFAULT '[]'::jsonb, ADD COLUMN IF NOT EXISTS related_story_ids uuid[] NOT NULL DEFAULT '{}', ADD COLUMN IF NOT EXISTS calls_to_action jsonb NOT NULL DEFAULT '[{"label":"Donate","target":"/donate"},{"label":"Volunteer","target":"/get-involved"}]'::jsonb;
ALTER TABLE public.projects ADD COLUMN objectives text NOT NULL DEFAULT '', ADD COLUMN district text, ADD COLUMN country text, ADD COLUMN start_date date, ADD COLUMN end_date date, ADD COLUMN project_manager text, ADD COLUMN archived boolean NOT NULL DEFAULT false, ADD COLUMN gallery jsonb NOT NULL DEFAULT '[]', ADD COLUMN progress_updates jsonb NOT NULL DEFAULT '[]', ADD COLUMN related_campaigns jsonb NOT NULL DEFAULT '[]', ADD COLUMN supporting_documents jsonb NOT NULL DEFAULT '[]';
ALTER TABLE public.projects DROP CONSTRAINT projects_status_check;
UPDATE public.projects SET status = 'active' WHERE status = 'ongoing';
ALTER TABLE public.projects ADD CONSTRAINT projects_status_valid CHECK (status IN ('planned','upcoming','active','on_hold','completed','cancelled'));
ALTER TABLE public.projects ADD CONSTRAINT project_dates_valid CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date);
DROP POLICY "public read published" ON public.projects;
CREATE POLICY "public read published" ON public.projects FOR SELECT TO anon, authenticated USING ((published AND NOT archived) OR public.is_staff(auth.uid()));
CREATE TABLE public.project_finances (project_id uuid PRIMARY KEY REFERENCES public.projects(id) ON DELETE CASCADE, currency text NOT NULL DEFAULT 'UGX', budget numeric, budget_approved boolean NOT NULL DEFAULT false, funding_target numeric, funding_received numeric, funding_verified boolean NOT NULL DEFAULT false, beneficiaries_reached integer, beneficiaries_verified boolean NOT NULL DEFAULT false, CONSTRAINT project_amounts_nonnegative CHECK ((budget IS NULL OR budget >= 0) AND (funding_target IS NULL OR funding_target >= 0) AND (funding_received IS NULL OR funding_received >= 0) AND (beneficiaries_reached IS NULL OR beneficiaries_reached >= 0)), CONSTRAINT project_currency_valid CHECK (currency ~ '^[A-Z]{3}$'));
GRANT SELECT, INSERT, UPDATE, DELETE ON public.project_finances TO authenticated;
GRANT ALL ON public.project_finances TO service_role;
ALTER TABLE public.project_finances ENABLE ROW LEVEL SECURITY;
CREATE POLICY "staff manage project finances" ON public.project_finances FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE VIEW public.public_project_finances WITH (security_barrier = true) AS SELECT f.project_id, f.currency, CASE WHEN f.budget_approved THEN f.budget ELSE NULL END AS budget, f.funding_target, CASE WHEN f.funding_verified THEN f.funding_received ELSE NULL END AS funding_received, CASE WHEN f.beneficiaries_verified THEN f.beneficiaries_reached ELSE NULL END AS beneficiaries_reached FROM public.project_finances f JOIN public.projects p ON p.id=f.project_id WHERE p.published AND NOT p.archived;
GRANT SELECT ON public.public_project_finances TO anon, authenticated;
GRANT ALL ON public.public_project_finances TO service_role;
COMMENT ON VIEW public.public_project_finances IS 'Intentional owner-rights projection: only published, unarchived projects; budget and achieved figures are masked unless approved or verified. Private source remains staff-only.';
CREATE TABLE public.campaigns (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  summary TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL DEFAULT '',
  image_url TEXT,
  funding_target NUMERIC(14,2),
  currency TEXT NOT NULL DEFAULT 'UGX',
  start_date DATE,
  end_date DATE,
  program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL,
  project_id UUID REFERENCES public.projects(id) ON DELETE SET NULL,
  updates JSONB NOT NULL DEFAULT '[]'::jsonb,
  published BOOLEAN NOT NULL DEFAULT false,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
GRANT SELECT ON public.campaigns TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.campaigns TO authenticated;
GRANT ALL ON public.campaigns TO service_role;
ALTER TABLE public.campaigns ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Public can read published campaigns" ON public.campaigns FOR SELECT TO anon, authenticated USING (published = true);
CREATE POLICY "Staff can manage campaigns" ON public.campaigns FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TABLE public.donations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  donor_name TEXT NOT NULL,
  donor_email TEXT NOT NULL,
  donor_phone TEXT,
  amount NUMERIC(14,2) NOT NULL,
  currency TEXT NOT NULL DEFAULT 'UGX',
  frequency TEXT NOT NULL DEFAULT 'one_time',
  designation TEXT NOT NULL DEFAULT 'general',
  program_id UUID REFERENCES public.programs(id) ON DELETE SET NULL,
  campaign_id UUID REFERENCES public.campaigns(id) ON DELETE SET NULL,
  method TEXT NOT NULL DEFAULT 'pledge',
  status TEXT NOT NULL DEFAULT 'pledged',
  reference TEXT,
  notes TEXT,
  is_anonymous BOOLEAN NOT NULL DEFAULT false
);
GRANT INSERT ON public.donations TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.donations TO authenticated;
GRANT ALL ON public.donations TO service_role;
ALTER TABLE public.donations ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can submit donation pledges" ON public.donations FOR INSERT TO anon WITH CHECK (status = 'pledged' AND method = 'pledge');
CREATE POLICY "Staff can manage donations" ON public.donations FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE VIEW public.public_campaign_progress WITH (security_invoker = false) AS
  SELECT campaign_id, currency, SUM(amount) AS verified_total, COUNT(*) AS verified_count
  FROM public.donations WHERE status = 'verified' AND campaign_id IS NOT NULL GROUP BY campaign_id, currency;
GRANT SELECT ON public.public_campaign_progress TO anon, authenticated, service_role;
CREATE TABLE public.volunteer_applications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  full_name text NOT NULL,
  email text NOT NULL,
  phone text,
  district text,
  country text NOT NULL DEFAULT 'Uganda',
  interests text NOT NULL DEFAULT '',
  skills text NOT NULL DEFAULT '',
  availability text NOT NULL DEFAULT '',
  experience text NOT NULL DEFAULT '',
  motivation text NOT NULL DEFAULT '',
  consent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'under_review', 'approved', 'rejected', 'inactive')),
  admin_notes text NOT NULL DEFAULT '',
  assigned_activities text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteer_applications TO authenticated;
GRANT INSERT ON public.volunteer_applications TO anon;
GRANT ALL ON public.volunteer_applications TO service_role;
ALTER TABLE public.volunteer_applications ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Visitors can apply as volunteers" ON public.volunteer_applications FOR INSERT TO anon WITH CHECK (consent = true AND status = 'pending');
CREATE POLICY "Staff can manage volunteer applications" ON public.volunteer_applications FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TRIGGER touch_volunteer_applications BEFORE UPDATE ON public.volunteer_applications FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TABLE public.volunteer_hours (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  application_id uuid NOT NULL REFERENCES public.volunteer_applications(id) ON DELETE CASCADE,
  activity text NOT NULL,
  hours numeric NOT NULL CHECK (hours > 0),
  date date NOT NULL DEFAULT current_date,
  notes text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.volunteer_hours TO authenticated;
GRANT ALL ON public.volunteer_hours TO service_role;
ALTER TABLE public.volunteer_hours ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff can manage volunteer hours" ON public.volunteer_hours FOR ALL TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE TABLE public.assistance_requests (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  requester_type text NOT NULL DEFAULT 'individual' CHECK (requester_type IN ('individual','community_representative')),
  full_name text NOT NULL,
  community_name text,
  email text,
  phone text,
  district text,
  country text NOT NULL DEFAULT 'Uganda',
  preferred_contact text NOT NULL DEFAULT 'phone' CHECK (preferred_contact IN ('phone','email')),
  category text NOT NULL CHECK (category IN ('education','healthcare','youth','community','other')),
  description text NOT NULL,
  consent boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','under_review','info_requested','approved','declined','closed')),
  assigned_to text NOT NULL DEFAULT '',
  internal_notes text NOT NULL DEFAULT '',
  outcome text NOT NULL DEFAULT '',
  archived boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT assistance_contact_required CHECK (coalesce(email,'') <> '' OR coalesce(phone,'') <> '')
);
GRANT INSERT ON public.assistance_requests TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.assistance_requests TO authenticated;
GRANT ALL ON public.assistance_requests TO service_role;
ALTER TABLE public.assistance_requests ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Anyone can submit assistance requests" ON public.assistance_requests FOR INSERT TO anon, authenticated
  WITH CHECK (consent = true AND status = 'new' AND archived = false AND assigned_to = '' AND internal_notes = '' AND outcome = '');
CREATE POLICY "Staff read assistance requests" ON public.assistance_requests FOR SELECT TO authenticated USING (public.is_staff(auth.uid()));
CREATE POLICY "Staff update assistance requests" ON public.assistance_requests FOR UPDATE TO authenticated USING (public.is_staff(auth.uid())) WITH CHECK (public.is_staff(auth.uid()));
CREATE POLICY "Admins delete assistance requests" ON public.assistance_requests FOR DELETE TO authenticated USING (public.has_role(auth.uid(), 'admin'));
CREATE TRIGGER assistance_requests_touch BEFORE UPDATE ON public.assistance_requests FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
ALTER TABLE public.posts
 ADD COLUMN category text NOT NULL DEFAULT 'Foundation News',
 ADD COLUMN author text NOT NULL DEFAULT '',
 ADD COLUMN tags text[] NOT NULL DEFAULT '{}',
 ADD COLUMN seo_title text NOT NULL DEFAULT '',
 ADD COLUMN seo_description text NOT NULL DEFAULT '',
 ADD COLUMN status text NOT NULL DEFAULT 'draft',
 ADD COLUMN featured boolean NOT NULL DEFAULT false,
 ADD COLUMN content jsonb,
 ADD COLUMN gallery jsonb NOT NULL DEFAULT '[]',
 ADD COLUMN related_article_ids uuid[] NOT NULL DEFAULT '{}';
ALTER TABLE public.posts ADD CONSTRAINT posts_status_valid CHECK (status IN ('draft','published','scheduled'));
CREATE OR REPLACE FUNCTION public.validate_article_publication() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
 IF TG_OP = 'UPDATE' THEN
  IF NEW.status IS NOT DISTINCT FROM OLD.status AND NEW.published IS DISTINCT FROM OLD.published THEN
   NEW.status := CASE WHEN NEW.published THEN 'published' ELSE 'draft' END;
  END IF;
 END IF;
 IF NEW.status = 'scheduled' AND NEW.published_at IS NULL THEN
  RAISE EXCEPTION 'Scheduled articles require a publication date';
 END IF;
 NEW.published := NEW.status IN ('published','scheduled');
 IF NEW.status = 'published' AND NEW.published_at IS NULL THEN NEW.published_at := now(); END IF;
 RETURN NEW;
END; $$;
CREATE TRIGGER article_publication BEFORE INSERT OR UPDATE ON public.posts FOR EACH ROW EXECUTE FUNCTION public.validate_article_publication();
ALTER POLICY "public read published" ON public.posts USING (public.is_staff(auth.uid()) OR (published AND status IN ('published','scheduled') AND published_at IS NOT NULL AND published_at <= now()));
CREATE INDEX posts_publication_idx ON public.posts (published_at DESC) WHERE published;
CREATE INDEX posts_category_idx ON public.posts (category);