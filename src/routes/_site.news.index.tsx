import { pageQuery } from "@/lib/cms";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { postsQuery } from "@/lib/site";
import { ContentCard, PageHero } from "@/components/site/ui";
import { ListBody } from "@/components/site/ListPage";
import { ARTICLE_CATEGORIES } from "@/lib/articles";
import heroImg from "@/assets/hero.jpg";

export const Route = createFileRoute("/_site/news/")({
  validateSearch: (s: Record<string, unknown>): { category?: string } =>
    typeof s["category"] === "string" ? { category: s["category"] } : {},
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("news")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "News & Stories — Servio Hope Foundation" },
      {
        name: "description",
        content:
          loaderData?.seo_description ||
          "Foundation news, humanitarian stories, events and announcements from Servio Hope Foundation.",
      },
      {
        property: "og:title",
        content: loaderData?.seo_title || "News & Stories — Servio Hope Foundation",
      },
      {
        property: "og:description",
        content: loaderData?.seo_description || "Stories and updates from our work.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: NewsPage,
});

const date = (d: string | null) =>
  d ? new Date(d).toLocaleDateString(undefined, { dateStyle: "medium" }) : "";

function NewsPage() {
  const { category } = Route.useSearch();
  const q = useQuery(postsQuery);
  const featured = !category ? (q.data ?? []).filter((p) => p.featured).slice(0, 2) : [];
  const filtered = {
    ...q,
    data: (q.data ?? []).filter(
      (p) => (!category || p.category === category) && !featured.includes(p),
    ),
  } as typeof q;
  const chip = (active: boolean) =>
    `rounded-full border px-4 py-2 text-sm font-semibold ${active ? "bg-navy text-primary-foreground" : "text-navy hover:bg-soft"}`;
  return (
    <>
      <PageHero eyebrow="Updates" title="News & stories" image={heroImg} />
      <section className="container-site py-16">
        <nav aria-label="Categories" className="flex flex-wrap gap-2">
          <Link to="/news" search={{}} className={chip(!category)}>
            All
          </Link>
          {ARTICLE_CATEGORIES.map((c) => (
            <Link key={c} to="/news" search={{ category: c }} className={chip(category === c)}>
              {c}
            </Link>
          ))}
        </nav>
        {featured.length > 0 && (
          <div className="mt-10 grid gap-6 md:grid-cols-2">
            {featured.map((p) => (
              <Link
                key={p.id}
                to="/news/$slug"
                params={{ slug: p.slug }}
                className="group relative overflow-hidden rounded-3xl shadow-lift"
              >
                <img
                  src={p.cover_url || heroImg}
                  alt=""
                  className="aspect-[16/10] w-full object-cover transition-transform duration-500 group-hover:scale-105"
                />
                <div className="absolute inset-0 flex flex-col justify-end bg-gradient-to-t from-ink/85 to-transparent p-6 text-primary-foreground">
                  <span className="w-fit rounded-full bg-gold px-3 py-1 text-xs font-bold text-ink">
                    Featured · {p.category}
                  </span>
                  <h2 className="mt-3 text-2xl font-bold">{p.title}</h2>
                  <p className="mt-1 text-sm opacity-90">{date(p.published_at)}</p>
                </div>
              </Link>
            ))}
          </div>
        )}
        <div className="mt-12">
          <ListBody
            q={filtered}
            empty={["No articles yet", "Stories in this category will appear here."]}
            render={(items) =>
              items.map((p) => (
                <ContentCard
                  key={p.id}
                  to="/news/$slug"
                  params={{ slug: p.slug }}
                  title={p.title}
                  summary={p.excerpt}
                  image={p.cover_url}
                  fallback={heroImg}
                  meta={[p.category, date(p.published_at)].filter(Boolean).join(" · ")}
                />
              ))
            }
          />
        </div>
      </section>
    </>
  );
}
