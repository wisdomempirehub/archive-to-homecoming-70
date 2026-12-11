import { pageQuery } from "@/lib/cms";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Facebook, Linkedin, Link2, Twitter } from "lucide-react";
import { bySlug, postsQuery } from "@/lib/site";
import { Detail } from "@/components/site/Detail";
import { ArticleContent } from "@/components/site/ArticleContent";
import { ContentCard } from "@/components/site/ui";
import { safeArticleUrl } from "@/lib/articles";
import heroImg from "@/assets/hero.jpg";

type GalleryItem = { url?: string; alt?: string; caption?: string };

function Share({ title }: { title: string }) {
  const [url, setUrl] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setUrl(window.location.href), []);
  const u = encodeURIComponent(url),
    t = encodeURIComponent(title);
  const cls =
    "inline-flex h-10 w-10 items-center justify-center rounded-full border text-navy hover:bg-soft";
  return (
    <div className="flex items-center gap-2">
      <span className="text-sm font-semibold text-navy">Share</span>
      <a
        className={cls}
        aria-label="Share on Facebook"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://www.facebook.com/sharer/sharer.php?u=${u}`}
      >
        <Facebook className="h-4 w-4" />
      </a>
      <a
        className={cls}
        aria-label="Share on X"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://twitter.com/intent/tweet?url=${u}&text=${t}`}
      >
        <Twitter className="h-4 w-4" />
      </a>
      <a
        className={cls}
        aria-label="Share on LinkedIn"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://www.linkedin.com/sharing/share-offsite/?url=${u}`}
      >
        <Linkedin className="h-4 w-4" />
      </a>
      <a
        className={cls}
        aria-label="Share on WhatsApp"
        target="_blank"
        rel="noopener noreferrer"
        href={`https://wa.me/?text=${t}%20${u}`}
      >
        W
      </a>
      <button
        type="button"
        className={cls}
        aria-label="Copy link"
        onClick={() => {
          void navigator.clipboard.writeText(url);
          setCopied(true);
        }}
      >
        <Link2 className="h-4 w-4" />
      </button>
      {copied && <span className="text-xs text-muted-foreground">Copied</span>}
    </div>
  );
}

export const Route = createFileRoute("/_site/news/$slug")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("news.$slug")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Article — Servio Hope Foundation" },
      {
        name: "description",
        content: loaderData?.seo_description || "A story from Servio Hope Foundation.",
      },
      {
        property: "og:title",
        content: loaderData?.seo_title || "Article — Servio Hope Foundation",
      },
      {
        property: "og:description",
        content: loaderData?.seo_description || "Read this story from Servio Hope Foundation.",
      },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: ArticlePage,
});

function ArticlePage() {
  const { slug } = Route.useParams();
  const q = useQuery(bySlug("posts", slug));
  const all = useQuery(postsQuery);
  const p = q.data;
  useEffect(() => {
    if (p) document.title = `${p.seo_title || p.title} — Servio Hope Foundation`;
  }, [p]);
  if (!p)
    return (
      <Detail
        loading={q.isLoading}
        error={q.isError}
        found={false}
        back="/news"
        backLabel="All news"
      />
    );
  const gallery = (Array.isArray(p.gallery) ? (p.gallery as GalleryItem[]) : []).filter((g) =>
    safeArticleUrl(g?.url, true),
  );
  const others = (all.data ?? []).filter((a) => a.id !== p.id);
  const picked = others.filter((a) => p.related_article_ids.includes(a.id));
  const related = (picked.length ? picked : others.filter((a) => a.category === p.category)).slice(
    0,
    3,
  );
  return (
    <>
      <Detail
        loading={false}
        error={false}
        found
        back="/news"
        backLabel="All news"
        eyebrow={p.category || "News"}
        title={p.title}
        image={p.cover_url}
        meta={
          <>
            {p.author && <span>By {p.author}</span>}
            {p.published_at && (
              <time dateTime={p.published_at}>
                {new Date(p.published_at).toLocaleDateString(undefined, { dateStyle: "long" })}
              </time>
            )}
          </>
        }
        aside={
          <aside className="space-y-6">
            <Share title={p.title} />
            {p.tags.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {p.tags.map((t) => (
                  <span
                    key={t}
                    className="rounded-full bg-soft px-3 py-1 text-xs font-semibold text-navy"
                  >
                    #{t}
                  </span>
                ))}
              </div>
            )}
          </aside>
        }
        body={undefined}
      />
      <div className="container-site -mt-16 max-w-3xl pb-16">
        <ArticleContent content={p.content} body={p.body || p.excerpt} />
      </div>
      {gallery.length > 0 && (
        <section className="container-site pb-16">
          <h2 className="text-2xl font-bold text-navy">Gallery</h2>
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {gallery.map((g, i) => (
              <figure key={i}>
                <img
                  src={g.url}
                  alt={g.alt ?? ""}
                  loading="lazy"
                  className="aspect-[4/3] w-full rounded-2xl object-cover"
                />
                {g.caption && (
                  <figcaption className="mt-2 text-sm text-muted-foreground">
                    {g.caption}
                  </figcaption>
                )}
              </figure>
            ))}
          </div>
        </section>
      )}
      {related.length > 0 && (
        <section className="bg-soft py-16">
          <div className="container-site">
            <h2 className="text-2xl font-bold text-navy">Related articles</h2>
            <div className="mt-6 grid gap-6 md:grid-cols-3">
              {related.map((a) => (
                <ContentCard
                  key={a.id}
                  to="/news/$slug"
                  params={{ slug: a.slug }}
                  title={a.title}
                  summary={a.excerpt}
                  image={a.cover_url}
                  fallback={heroImg}
                  meta={a.category}
                />
              ))}
            </div>
            <Link to="/news" className="mt-8 inline-block font-semibold text-emerald">
              All news →
            </Link>
          </div>
        </section>
      )}
    </>
  );
}
