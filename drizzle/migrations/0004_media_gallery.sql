CREATE TABLE public.gallery_albums (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 title text NOT NULL CHECK(length(trim(title)) BETWEEN 1 AND 160),
 slug text NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9-]{1,80}$'),
 description text NOT NULL DEFAULT '' CHECK(length(description)<=2000),
 category text NOT NULL DEFAULT 'Community' CHECK(length(trim(category)) BETWEEN 1 AND 80),
 project_id uuid REFERENCES public.projects(id) ON DELETE SET NULL,
 event_id uuid REFERENCES public.events(id) ON DELETE SET NULL,
 sort_order integer NOT NULL DEFAULT 0,
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 updated_at timestamptz NOT NULL DEFAULT now(),
 CHECK(project_id IS NULL OR event_id IS NULL)
);
GRANT SELECT ON public.gallery_albums TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.gallery_albums TO authenticated;
GRANT ALL ON public.gallery_albums TO service_role;
ALTER TABLE public.gallery_albums ENABLE ROW LEVEL SECURITY;
CREATE FUNCTION public.gallery_album_visible(_id uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT EXISTS(SELECT 1 FROM public.gallery_albums a WHERE a.id=_id AND a.published AND
 (a.project_id IS NULL OR EXISTS(SELECT 1 FROM public.projects p WHERE p.id=a.project_id AND p.published AND NOT p.archived)) AND
 (a.event_id IS NULL OR EXISTS(SELECT 1 FROM public.events e WHERE e.id=a.event_id AND e.published AND NOT e.archived)));
$$;
CREATE POLICY "gallery albums public" ON public.gallery_albums FOR SELECT TO anon,authenticated USING(public.gallery_album_visible(id));
CREATE POLICY "gallery albums admin" ON public.gallery_albums FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE TRIGGER gallery_albums_updated BEFORE UPDATE ON public.gallery_albums FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();
CREATE TABLE public.gallery_items (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 album_id uuid NOT NULL REFERENCES public.gallery_albums(id),
 kind text NOT NULL CHECK(kind IN ('photo','video')),
 storage_path text NOT NULL UNIQUE CHECK(storage_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}\.(webp|mp4|webm)$'),
 thumbnail_path text NOT NULL CHECK(thumbnail_path ~ '^[0-9a-f-]{36}/[0-9a-f-]{36}-thumb\.webp$'),
 caption text NOT NULL DEFAULT '' CHECK(length(caption)<=1000),
 alt_text text NOT NULL DEFAULT '' CHECK(length(alt_text)<=300),
 category text NOT NULL DEFAULT 'Community' CHECK(length(trim(category)) BETWEEN 1 AND 80),
 sort_order integer NOT NULL DEFAULT 0,
 featured boolean NOT NULL DEFAULT false,
 consent_confirmed boolean NOT NULL DEFAULT false,
 safeguarding_confirmed boolean NOT NULL DEFAULT false,
 published boolean NOT NULL DEFAULT false,
 created_at timestamptz NOT NULL DEFAULT now(),
 CHECK(NOT published OR (consent_confirmed AND safeguarding_confirmed AND length(trim(alt_text))>0)),
 CHECK(NOT featured OR kind='photo')
);
GRANT SELECT ON public.gallery_items TO anon;
GRANT SELECT,INSERT,UPDATE,DELETE ON public.gallery_items TO authenticated;
GRANT ALL ON public.gallery_items TO service_role;
ALTER TABLE public.gallery_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "gallery media public" ON public.gallery_items FOR SELECT TO anon,authenticated USING(published AND consent_confirmed AND safeguarding_confirmed AND public.gallery_album_visible(album_id));
CREATE POLICY "gallery media admin" ON public.gallery_items FOR ALL TO authenticated USING(public.has_role(auth.uid(),'admin')) WITH CHECK(public.has_role(auth.uid(),'admin'));
CREATE INDEX gallery_items_album_order ON public.gallery_items(album_id,sort_order);
CREATE UNIQUE INDEX gallery_one_featured ON public.gallery_items(album_id) WHERE featured;
CREATE FUNCTION public.gallery_set_featured(_item_id uuid) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE a uuid;
BEGIN
 IF NOT public.has_role(auth.uid(),'admin') THEN RAISE EXCEPTION 'Administrator access required'; END IF;
 SELECT album_id INTO a FROM public.gallery_items WHERE id=_item_id AND kind='photo';
 IF a IS NULL THEN RAISE EXCEPTION 'Photograph not found'; END IF;
 PERFORM 1 FROM public.gallery_albums WHERE id=a FOR UPDATE;
 UPDATE public.gallery_items SET featured=false WHERE album_id=a AND featured;
 UPDATE public.gallery_items SET featured=true WHERE id=_item_id;
END $$;
CREATE POLICY "gallery files admin read" ON storage.objects FOR SELECT TO authenticated USING(bucket_id='gallery' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "gallery files admin insert" ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='gallery' AND public.has_role(auth.uid(),'admin'));
CREATE POLICY "gallery files admin delete" ON storage.objects FOR DELETE TO authenticated USING(bucket_id='gallery' AND public.has_role(auth.uid(),'admin'));
