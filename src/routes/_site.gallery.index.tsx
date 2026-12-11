import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { Camera, Clapperboard, Images, FolderKanban, CalendarDays } from "lucide-react";
import { galleryQuery } from "@/lib/gallery";
import { GalleryGrid, AlbumGrid } from "@/components/site/GalleryGrid";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/_site/gallery/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(galleryQuery()),
  head: () => ({
    meta: [
      { title: "Media Gallery — Servio Hope Foundation" },
      {
        name: "description",
        content:
          "Photographs, videos and albums from approved Servio Hope Foundation projects and events in Uganda.",
      },
      { property: "og:title", content: "Media Gallery — Servio Hope Foundation" },
      {
        property: "og:description",
        content: "Community moments from foundation projects and events.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: GalleryPage,
});

const modes = [
  { value: "photos", label: "Photographs", icon: Camera },
  { value: "videos", label: "Videos", icon: Clapperboard },
  { value: "albums", label: "Albums", icon: Images },
  { value: "projects", label: "Projects", icon: FolderKanban },
  { value: "events", label: "Events", icon: CalendarDays },
] as const;

function GalleryPage() {
  const { data } = useSuspenseQuery(galleryQuery());
  const [mode, setMode] = useState<(typeof modes)[number]["value"]>("photos");
  const [category, setCategory] = useState("All categories");
  const categories = Array.from(
    new Set([...data.albums.map((a) => a.category), ...data.items.map((m) => m.category)]),
  ).sort();
  const items = data.items.filter(
    (m) =>
      (mode === "videos" ? m.kind === "video" : m.kind === "photo") &&
      (category === "All categories" || m.category === category),
  );
  const albums = data.albums.filter(
    (a) =>
      (mode === "projects" ? !!a.project_id : mode === "events" ? !!a.event_id : true) &&
      (category === "All categories" || a.category === category),
  );
  const showAlbums = mode !== "photos" && mode !== "videos";
  const count = showAlbums ? albums.length : items.length;
  return (
    <div className="container-site pb-20">
      <header className="border-b pb-10 pt-12 md:pt-16">
        <p className="eyebrow">Servio Hope Foundation</p>
        <h1 className="mt-3 text-4xl font-extrabold text-navy md:text-5xl">Media gallery</h1>
        <p className="mt-4 max-w-xl text-lg text-muted-foreground">
          Community moments. Shared with care.
        </p>
      </header>
      <div className="flex flex-wrap items-center justify-between gap-5 py-7">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Gallery view">
          {modes.map((m) => (
            <Button
              key={m.value}
              variant={mode === m.value ? "emerald" : "ghost"}
              aria-pressed={mode === m.value}
              onClick={() => setMode(m.value)}
            >
              <m.icon />
              {m.label}
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Label className="sr-only" htmlFor="gallery-category">
            Category
          </Label>
          <select
            id="gallery-category"
            className="h-10 max-w-full rounded-md border bg-background px-3 text-sm"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            <option>All categories</option>
            {categories.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </div>
      </div>
      {!count ? (
        <div className="border-y py-20 text-center">
          <Images className="mx-auto h-10 w-10 text-emerald" />
          <h2 className="mt-5 text-xl font-bold text-navy">
            {data.items.length || data.albums.length
              ? "No matching media"
              : "New moments coming soon"}
          </h2>
          <p className="mt-2 text-muted-foreground">
            {data.items.length || data.albums.length
              ? "Choose another view or category."
              : "Approved photographs, films and albums will be shared here."}
          </p>
        </div>
      ) : showAlbums ? (
        <AlbumGrid albums={albums} items={data.items} />
      ) : (
        <GalleryGrid key={`${mode}-${category}`} items={items} />
      )}
    </div>
  );
}
