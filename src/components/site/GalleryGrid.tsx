import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Play, Images } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle, DialogDescription } from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { getGalleryAsset } from "@/lib/gallery-data.functions";
import { galleryQuery, type PublicMedia, type PublicGallery } from "@/lib/gallery";

export function GalleryGrid({ items }: { items: PublicMedia[] }) {
  const [selected, setSelected] = useState<string | null>(null);
  const index = items.findIndex((item) => item.id === selected);
  const item = items[index];
  const asset = useQuery({
    queryKey: ["gallery", "asset", selected],
    queryFn: () => (selected ? getGalleryAsset({ data: { id: selected } }) : Promise.resolve(null)),
    enabled: !!selected,
    staleTime: 60_000,
    refetchInterval: 180_000,
    retry: false,
  });
  function move(direction: number) {
    const next = items[(index + direction + items.length) % items.length];
    if (next) setSelected(next.id);
  }
  return (
    <>
      <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-3">
        {items.map((m) => (
          <figure key={m.id} className="min-w-0">
            <Button
              variant="ghost"
              className="group relative h-auto w-full overflow-hidden rounded-lg bg-soft p-0"
              aria-label={`Open ${m.kind === "video" ? "video" : "photograph"}: ${m.alt_text}`}
              onClick={() => setSelected(m.id)}
            >
              <img
                src={m.thumbnail_url}
                alt={m.alt_text}
                loading="lazy"
                decoding="async"
                width={640}
                height={480}
                className="aspect-[4/3] w-full object-cover transition-transform duration-300 group-hover:scale-105"
              />
              {m.kind === "video" && (
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="rounded-full bg-background/90 p-4 text-emerald">
                    <Play className="h-6 w-6" />
                  </span>
                </span>
              )}
            </Button>
            <figcaption className="mt-3">
              <p className="text-xs font-semibold uppercase text-emerald">
                {m.category}
                {m.kind === "video" ? " · Video" : ""}
              </p>
              <p className="mt-1 break-words text-sm leading-relaxed text-foreground">
                {m.caption || m.alt_text}
              </p>
            </figcaption>
          </figure>
        ))}
      </div>
      <Dialog open={!!item} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent
          className="max-h-[95dvh] max-w-5xl overflow-y-auto"
          onKeyDown={(e) => {
            if (e.target instanceof HTMLVideoElement) return;
            if (e.key === "ArrowLeft") move(-1);
            if (e.key === "ArrowRight") move(1);
          }}
        >
          <DialogTitle className="pr-8">{item?.alt_text || "Gallery media"}</DialogTitle>
          <DialogDescription>{item?.caption || item?.category}</DialogDescription>
          <div className="flex min-h-48 items-center justify-center bg-soft">
            {asset.isPending ? (
              <Skeleton className="aspect-video w-full" />
            ) : asset.isError ? (
              <p role="alert" className="p-8 text-muted-foreground">
                This media is no longer available.
              </p>
            ) : (
              asset.data?.url &&
              (item?.kind === "video" ? (
                <video
                  key={item.id}
                  controls
                  playsInline
                  preload="metadata"
                  poster={item.thumbnail_url}
                  src={asset.data.url}
                  className="max-h-[65dvh] w-full"
                />
              ) : (
                <img
                  src={asset.data.url}
                  alt={item?.alt_text}
                  className="max-h-[65dvh] max-w-full object-contain"
                />
              ))
            )}
          </div>
          <div className="flex items-center justify-between">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous media"
              title="Previous media"
              onClick={() => move(-1)}
              disabled={items.length < 2}
            >
              <ArrowLeft />
            </Button>
            <span className="text-sm text-muted-foreground">
              {index + 1} / {items.length}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next media"
              title="Next media"
              onClick={() => move(1)}
              disabled={items.length < 2}
            >
              <ArrowRight />
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function AlbumGrid({ albums, items }: PublicGallery) {
  return (
    <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {albums.map((album) => {
        const media = items.filter((m) => m.album_id === album.id);
        const cover =
          media.find((m) => m.featured && m.kind === "photo") ??
          media.find((m) => m.kind === "photo") ??
          media[0];
        return (
          <Link
            key={album.id}
            to="/gallery/$slug"
            params={{ slug: album.slug }}
            className="group min-w-0 overflow-hidden rounded-lg border bg-card"
          >
            <div className="aspect-[4/3] overflow-hidden bg-soft">
              {cover ? (
                <img
                  src={cover.thumbnail_url}
                  alt={album.title}
                  loading="lazy"
                  decoding="async"
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                />
              ) : (
                <div className="flex h-full items-center justify-center">
                  <Images className="h-10 w-10 text-emerald" />
                </div>
              )}
            </div>
            <div className="p-5">
              <p className="text-xs font-semibold uppercase text-emerald">
                {album.category} · {media.length} {media.length === 1 ? "item" : "items"}
              </p>
              <h3 className="mt-2 break-words text-xl font-bold text-navy">{album.title}</h3>
              {album.description && (
                <p className="mt-2 line-clamp-2 text-sm text-muted-foreground">
                  {album.description}
                </p>
              )}
            </div>
          </Link>
        );
      })}
    </div>
  );
}

export function LinkedGallery({ projectId, eventId }: { projectId?: string; eventId?: string }) {
  const { data } = useQuery(galleryQuery());
  const albums =
    data?.albums.filter((a) => (projectId ? a.project_id === projectId : a.event_id === eventId)) ??
    [];
  if (!data || !albums.length) return null;
  return (
    <section className="mt-12">
      <h2 className="mb-6 text-2xl font-bold text-navy">
        {projectId ? "Project albums" : "Event gallery"}
      </h2>
      <AlbumGrid
        albums={albums}
        items={data.items.filter((item) => albums.some((a) => a.id === item.album_id))}
      />
    </section>
  );
}
