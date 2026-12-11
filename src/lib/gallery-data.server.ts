import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { GALLERY_LINK_SECONDS } from "./gallery-rules";

function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
  const url = process.env["SUPABASE_URL"];
  if (!key || !url) throw new Error("Gallery is unavailable");
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const headers = new Headers(init?.headers);
        if (key.startsWith("sb_") && headers.get("Authorization") === `Bearer ${key}`)
          headers.delete("Authorization");
        headers.set("apikey", key);
        return fetch(input, { ...init, headers });
      },
    },
  });
}

function browserUrl(url: string) {
  const serverOrigin = process.env["SUPABASE_URL"];
  const browserOrigin = import.meta.env["VITE_SUPABASE_URL"] as string | undefined;
  return serverOrigin && browserOrigin && url.startsWith(serverOrigin)
    ? url.replace(serverOrigin, browserOrigin)
    : url;
}

export async function readPublicGallery(slug?: string) {
  const client = publicClient();
  let query = client
    .from("gallery_albums")
    .select("*")
    .eq("published", true)
    .order("sort_order")
    .order("title");
  if (slug) query = query.eq("slug", slug);
  const { data: albums, error } = await query;
  if (error) throw new Error("Could not load albums");
  if (!albums?.length) return { albums: [], items: [] };
  const { data: media, error: mediaError } = await client
    .from("gallery_items")
    .select("id,album_id,kind,caption,alt_text,category,sort_order,featured,thumbnail_path")
    .in(
      "album_id",
      albums.map((a) => a.id),
    )
    .eq("published", true)
    .eq("consent_confirmed", true)
    .eq("safeguarding_confirmed", true)
    .order("sort_order")
    .order("created_at");
  if (mediaError) throw new Error("Could not load media");
  if (!media?.length) return { albums, items: [] };
  // Only paths returned by the anonymous publication/consent policies are signed.
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: links, error: linkError } = await supabaseAdmin.storage
    .from("gallery")
    .createSignedUrls(
      media.map((m) => m.thumbnail_path),
      GALLERY_LINK_SECONDS,
    );
  if (linkError) throw new Error("Could not load gallery previews");
  const urls = new Map(
    (links ?? []).map((link) => [link.path, link.signedUrl ? browserUrl(link.signedUrl) : ""]),
  );
  return {
    albums,
    items: media.map(({ thumbnail_path, ...m }) => ({
      ...m,
      thumbnail_url: urls.get(thumbnail_path) ?? "",
    })),
  };
}

export async function readPublicGalleryAsset(id: string) {
  const { data: item, error } = await publicClient()
    .from("gallery_items")
    .select("storage_path")
    .eq("id", id)
    .eq("published", true)
    .eq("consent_confirmed", true)
    .eq("safeguarding_confirmed", true)
    .maybeSingle();
  if (error || !item) throw new Error("This media is no longer available");
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
  const { data: link, error: linkError } = await supabaseAdmin.storage
    .from("gallery")
    .createSignedUrl(item.storage_path, GALLERY_LINK_SECONDS);
  if (linkError || !link) throw new Error("Could not open this media");
  return { url: browserUrl(link.signedUrl) };
}
