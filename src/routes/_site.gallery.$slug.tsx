import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { ArrowLeft, Images } from "lucide-react";
import { galleryQuery } from "@/lib/gallery";
import { GalleryGrid } from "@/components/site/GalleryGrid";

export const Route = createFileRoute("/_site/gallery/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(galleryQuery(params.slug)),
  head: ({ loaderData }) => {
    const album = loaderData?.albums[0];
    const title = `${album?.title ?? "Album unavailable"} — SHF Gallery`;
    const description =
      album?.description || "Approved photographs and videos from Servio Hope Foundation.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(!album ? [{ name: "robots", content: "noindex" }] : []),
      ],
    };
  },
  component: AlbumPage,
});

function AlbumPage() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(galleryQuery(slug));
  const album = data.albums[0];
  return (
    <div className="container-site py-12 md:py-16">
      <Link to="/gallery" className="inline-flex items-center gap-2 font-semibold text-emerald">
        <ArrowLeft className="h-4 w-4" />
        All albums
      </Link>
      {!album ? (
        <h1 className="mt-10 text-3xl font-bold text-navy">Album unavailable</h1>
      ) : (
        <>
          <header className="mb-10 mt-8 border-b pb-8">
            <p className="eyebrow">{album.category}</p>
            <h1 className="mt-3 break-words text-4xl font-extrabold text-navy">{album.title}</h1>
            {album.description && (
              <p className="mt-4 max-w-2xl whitespace-pre-line text-lg text-muted-foreground">
                {album.description}
              </p>
            )}
            <p className="mt-4 text-sm text-muted-foreground">
              {data.items.length} {data.items.length === 1 ? "moment" : "moments"}
            </p>
          </header>
          {data.items.length ? (
            <GalleryGrid items={data.items} />
          ) : (
            <div className="py-16 text-center">
              <Images className="mx-auto h-10 w-10 text-emerald" />
              <p className="mt-4 text-muted-foreground">
                Photographs and videos will be shared once approved.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
}
