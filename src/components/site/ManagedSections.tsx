import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { programsQuery, projectsQuery, postsQuery } from "@/lib/site";
import { campaignsQuery } from "@/lib/donations";
import { partnersQuery } from "@/lib/partnerships";
import { type Section, type SiteDocument } from "@/lib/cms";
import { safeNavigationUrl } from "@/lib/admin-permissions";
import heroImg from "@/assets/hero.jpg";
import { SiteImage } from "./SiteImage";
const backgrounds = {
  plain: "bg-background text-foreground",
  soft: "bg-soft text-foreground",
  brand: "bg-primary text-primary-foreground",
  accent: "bg-accent text-accent-foreground",
};
export function ManagedSections({ document }: { document: SiteDocument }) {
  return (
    <>
      {document.sections
        .filter((s) => !s.hidden)
        .map((s) => (
          <ManagedSection key={s.id} section={s} />
        ))}
    </>
  );
}
function ManagedSection({ section: s }: { section: Section }) {
  const projects = useQuery({ ...projectsQuery, enabled: s.type === "projects" });
  const campaigns = useQuery({ ...campaignsQuery, enabled: s.type === "campaigns" });
  const programs = useQuery({ ...programsQuery, enabled: s.type === "programs" });
  const posts = useQuery({ ...postsQuery, enabled: s.type === "news" });
  const partners = useQuery({ ...partnersQuery, enabled: s.type === "partners" });
  const [slide, setSlide] = useState(0);
  const active = s.type === "hero" ? s.items[slide] : undefined;
  const heading = active?.heading || s.heading;
  const desc = active?.description || s.description;
  const image = active?.image || s.image;
  const href = active?.href || s.href;
  const data =
    s.type === "projects"
      ? (projects.data ?? []).map((p) => ({
          id: p.id,
          title: p.title,
          summary: p.summary,
          image: p.image_url,
          href: `/projects/${p.slug}`,
        }))
      : s.type === "campaigns"
        ? (campaigns.data ?? []).map((p) => ({
            id: p.id,
            title: p.title,
            summary: p.summary,
            image: p.image_url,
            href: `/campaigns/${p.slug}`,
          }))
        : s.type === "programs"
          ? (programs.data ?? []).map((p) => ({
              id: p.id,
              title: p.title,
              summary: p.summary,
              image: p.image_url,
              href: `/programs/${p.slug}`,
            }))
          : s.type === "news"
            ? (posts.data ?? []).map((p) => ({
                id: p.id,
                title: p.title,
                summary: p.excerpt,
                image: p.cover_url,
                href: `/news/${p.slug}`,
              }))
            : s.type === "partners"
              ? (partners.data ?? []).map((p) => ({
                  id: p.id,
                  title: p.title,
                  summary: p.body,
                  image: p.image_url,
                  href: p.website,
                }))
              : [];
  const visible = s.selectedIds.length
    ? data.filter((p) => s.selectedIds.includes(p.id))
    : data.slice(0, 6);
  if (s.type === "hero")
    return (
      <section className="relative isolate flex min-h-[65svh] items-center text-primary-foreground">
        <SiteImage
          src={image || heroImg}
          alt={s.imageAlt}
          loading="eager"
          fetchPriority="high"
          className="absolute inset-0 -z-10 h-full w-full object-cover"
        />
        <div className="absolute inset-0 -z-10 bg-hero-overlay" />
        <div className="container-site py-12 sm:py-20">
          <h1 className="max-w-3xl break-words text-4xl font-extrabold md:text-6xl">{heading}</h1>
          <p className="mt-5 max-w-2xl whitespace-pre-line text-lg">{desc}</p>
          {s.button && safeNavigationUrl(href) && (
            <Button asChild variant="gold" className="mt-7">
              <a href={href}>{s.button}</a>
            </Button>
          )}
          {s.items.length > 1 && (
            <div className="mt-8 flex gap-2">
              <Button
                variant="heroOutline"
                size="icon"
                aria-label="Previous slide"
                onClick={() => setSlide((slide - 1 + s.items.length) % s.items.length)}
              >
                <ChevronLeft />
              </Button>
              <Button
                variant="heroOutline"
                size="icon"
                aria-label="Next slide"
                onClick={() => setSlide((slide + 1) % s.items.length)}
              >
                <ChevronRight />
              </Button>
            </div>
          )}
        </div>
      </section>
    );
  return (
    <section className={`${backgrounds[s.background]} py-14 md:py-20`}>
      <div className="container-site">
        <h2 className="break-words text-3xl font-bold">{heading}</h2>
        {desc && <p className="mt-4 max-w-3xl whitespace-pre-line leading-relaxed">{desc}</p>}
        {s.type === "text" && image && (
          <SiteImage
            src={image}
            alt={s.imageAlt}
            loading="lazy"
            className="mt-6 max-h-96 w-full rounded-lg object-cover"
          />
        )}
        {visible.length > 0 && (
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {visible.map((p) => (
              <article
                key={p.id}
                className="overflow-hidden rounded-lg border bg-card text-card-foreground"
              >
                {p.image && (
                  <SiteImage
                    src={p.image}
                    alt={p.title}
                    loading="lazy"
                    className={`w-full ${s.type === "partners" ? "h-32 object-contain p-4" : "aspect-[4/3] object-cover"}`}
                  />
                )}
                <div className="p-5">
                  <h3 className="text-xl font-bold">{p.title}</h3>
                  <p className="mt-2 line-clamp-3 text-sm text-muted-foreground">{p.summary}</p>
                  {p.href && safeNavigationUrl(p.href) && (
                    <a href={p.href} className="mt-4 inline-block font-semibold text-secondary">
                      View →
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
        {(s.type === "impact" || s.type === "testimonials") && (
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            {s.items
              .filter((i) => i.verified)
              .map((i, n) => (
                <div key={n} className="border-l-2 border-accent pl-5">
                  <p className="text-3xl font-bold">{i.heading}</p>
                  <p className="mt-2 whitespace-pre-line">{i.description}</p>
                </div>
              ))}
          </div>
        )}
        {s.type === "reports" && (
          <ul className="mt-6 divide-y">
            {s.items.map((item, i) => (
              <li key={i} className="py-5">
                <h3 className="text-xl font-bold">{item.heading}</h3>
                <p className="mt-2 whitespace-pre-line">{item.description}</p>
                {safeNavigationUrl(item.href) && (
                  <Button asChild variant="outline" className="mt-3">
                    <a href={item.href} target="_blank" rel="noopener noreferrer">
                      Open publication
                    </a>
                  </Button>
                )}
              </li>
            ))}
          </ul>
        )}
        {s.button && safeNavigationUrl(s.href) && (
          <Button asChild className="mt-7">
            <a href={s.href}>{s.button}</a>
          </Button>
        )}
      </div>
    </section>
  );
}
