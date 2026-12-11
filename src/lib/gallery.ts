import { queryOptions } from "@tanstack/react-query";
import { getPublicGallery } from "./gallery-data.functions";
import type { Database } from "@/integrations/supabase/types";

export type GalleryAlbum = Database["public"]["Tables"]["gallery_albums"]["Row"];
export type GalleryItem = Database["public"]["Tables"]["gallery_items"]["Row"];
export type PublicGallery = Awaited<ReturnType<typeof getPublicGallery>>;
export type PublicMedia = PublicGallery["items"][number];

export const galleryQuery = (slug?: string) =>
  queryOptions({
    queryKey: ["gallery", "public", slug ?? "all"],
    queryFn: () => getPublicGallery({ data: slug ? { slug } : {} }),
    staleTime: 60_000,
    refetchInterval: 180_000,
  });
