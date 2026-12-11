import { Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import {
  ArrowLeft,
  CalendarDays,
  Copy,
  Download,
  ExternalLink,
  MapPin,
  Share2,
  User,
} from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ProjectDocumentLink } from "./ProjectDocumentLink";
import { LinkedGallery } from "./GalleryGrid";
import { projectDetailQuery, safeProjectLinks } from "@/lib/projects";
import { collectionItems, lines } from "@/lib/programmes";
import { statusLabel } from "@/lib/site";
import community from "@/assets/community.jpg";

function date(value: string) {
  return new Date(`${value}T12:00:00`).toLocaleDateString("en-GB", { dateStyle: "medium" });
}
export function ProjectPage({ slug }: { slug: string }) {
  const { data } = useSuspenseQuery(projectDetailQuery(slug));
  if (!data)
    return (
      <section className="container-site py-20">
        <h1 className="text-3xl font-bold text-navy">Project unavailable</h1>
        <Button asChild variant="link">
          <Link to="/projects">All projects</Link>
        </Button>
      </section>
    );
  const { project: p, finance: f, programme } = data;
  const gallery = collectionItems(p.gallery).filter((item) => item["url"]?.startsWith("https://"));
  const updates = collectionItems(p.progress_updates)
    .filter((item) => item["title"] || item["body"])
    .sort((a, b) => (b["date"] ?? "").localeCompare(a["date"] ?? ""));
  const documents = safeProjectLinks(p.supporting_documents);
  const campaigns = safeProjectLinks(p.related_campaigns);
  const place = [p.location, p.district, p.country].filter(Boolean).join(", ");
  const money = (amount: number) =>
    `${f?.currency ?? "UGX"} ${Number(amount).toLocaleString("en-GB", { maximumFractionDigits: 2 })}`;
  async function copy() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast.success("Project link copied");
    } catch {
      toast.error("Could not copy the link.");
    }
  }
  async function share() {
    try {
      if (navigator.share)
        await navigator.share({ title: p.title, text: p.summary, url: window.location.href });
      else await copy();
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError"))
        toast.error("Could not share this project.");
    }
  }
  return (
    <>
      <section className="bg-soft">
        <div className="container-site py-10 md:py-14">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 text-sm font-semibold text-emerald"
          >
            <ArrowLeft className="h-4 w-4" />
            All projects
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <span className="rounded-full bg-gold px-3 py-1 text-xs font-bold text-ink">
              {statusLabel[p.status] ?? p.status}
            </span>
            {programme && (
              <Link
                to="/programs/$slug"
                params={{ slug: programme.slug }}
                className="text-sm font-semibold text-emerald"
              >
                {programme.title}
              </Link>
            )}
          </div>
          <h1 className="mt-5 max-w-4xl break-words text-4xl font-extrabold text-navy md:text-5xl">
            {p.title}
          </h1>
          {p.summary && <p className="mt-5 max-w-3xl text-lg text-muted-foreground">{p.summary}</p>}
          <div className="mt-6 flex flex-wrap gap-5 text-sm text-muted-foreground">
            {place && (
              <span className="inline-flex items-center gap-2">
                <MapPin className="h-4 w-4 shrink-0" />
                {place}
              </span>
            )}
            {p.start_date && (
              <span className="inline-flex items-center gap-2">
                <CalendarDays className="h-4 w-4" />
                {date(p.start_date)}
                {p.end_date ? ` — ${date(p.end_date)}` : ""}
              </span>
            )}
            {!p.start_date && p.end_date && <span>End date: {date(p.end_date)}</span>}
            {p.project_manager && (
              <span className="inline-flex items-center gap-2">
                <User className="h-4 w-4" />
                {p.project_manager}
              </span>
            )}
          </div>
        </div>
      </section>
      <div className="container-site py-10">
        <img
          src={p.image_url || community}
          alt={p.title}
          className="aspect-[16/9] max-h-[600px] w-full rounded-lg object-cover"
        />
        <div className="mt-12 grid gap-12 lg:grid-cols-[minmax(0,1fr)_300px]">
          <div className="min-w-0 space-y-12">
            {p.body && (
              <section>
                <h2 className="text-2xl font-bold text-navy">About this project</h2>
                <p className="prose-body mt-5 whitespace-pre-line break-words">{p.body}</p>
              </section>
            )}
            {!!lines(p.objectives).length && (
              <section>
                <h2 className="text-2xl font-bold text-navy">Objectives</h2>
                <ul className="mt-5 list-disc space-y-3 pl-5 text-muted-foreground">
                  {lines(p.objectives).map((line, i) => (
                    <li key={i}>{line}</li>
                  ))}
                </ul>
              </section>
            )}
            {!!updates.length && (
              <section>
                <h2 className="text-2xl font-bold text-navy">Progress updates</h2>
                <ol className="mt-6 space-y-8 border-l-2 border-emerald pl-6">
                  {updates.map((u, i) => (
                    <li key={i}>
                      {u["date"] && (
                        <time className="text-sm font-semibold text-emerald" dateTime={u["date"]}>
                          {/^\d{4}-\d{2}-\d{2}$/.test(u["date"]) ? date(u["date"]) : u["date"]}
                        </time>
                      )}
                      <h3 className="mt-2 text-lg font-bold text-navy">{u["title"]}</h3>
                      <p className="mt-2 whitespace-pre-line break-words text-muted-foreground">
                        {u["body"]}
                      </p>
                    </li>
                  ))}
                </ol>
              </section>
            )}
            {!!gallery.length && (
              <section>
                <h2 className="text-2xl font-bold text-navy">Project gallery</h2>
                <div className="mt-6 grid gap-5 sm:grid-cols-2">
                  {gallery.map((item, i) => (
                    <figure key={i}>
                      <a href={item["url"]} target="_blank" rel="noopener noreferrer">
                        <img
                          src={item["url"]}
                          alt={item["caption"] || p.title}
                          loading="lazy"
                          className="aspect-[4/3] w-full rounded-lg object-cover"
                        />
                      </a>
                      {item["caption"] && (
                        <figcaption className="mt-2 text-sm text-muted-foreground">
                          {item["caption"]}
                        </figcaption>
                      )}
                    </figure>
                  ))}
                </div>
              </section>
            )}
            <LinkedGallery projectId={p.id} />
            {!!documents.length && (
              <section>
                <h2 className="text-2xl font-bold text-navy">Supporting documents</h2>
                <ul className="mt-5 divide-y">
                  {documents.map((d, i) => (
                    <li className="py-4" key={i}>
                      <ProjectDocumentLink
                        slug={p.slug}
                        url={d["url"] ?? ""}
                        label={d["label"] ?? ""}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            )}
            {!!campaigns.length && (
              <section>
                <h2 className="text-2xl font-bold text-navy">Related campaigns</h2>
                <ul className="mt-5 space-y-4">
                  {campaigns.map((c, i) => (
                    <li key={i}>
                      <a
                        href={c["url"]}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-2 font-semibold text-emerald"
                      >
                        {c["label"]}
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>
          <aside className="space-y-8 lg:sticky lg:top-28 lg:h-fit">
            {f &&
              (f.budget != null ||
                f.funding_target != null ||
                f.funding_received != null ||
                f.beneficiaries_reached != null) && (
                <section className="border-y py-6">
                  <h2 className="text-xl font-bold text-navy">Funding & impact</h2>
                  <dl className="mt-5 space-y-5">
                    {f.budget != null && (
                      <div>
                        <dt className="text-sm text-muted-foreground">Approved public budget</dt>
                        <dd className="mt-1 text-xl font-bold text-navy">{money(f.budget)}</dd>
                      </div>
                    )}
                    {f.funding_target != null && (
                      <div>
                        <dt className="text-sm text-muted-foreground">Funding target</dt>
                        <dd className="mt-1 text-xl font-bold text-navy">
                          {money(f.funding_target)}
                        </dd>
                      </div>
                    )}
                    {f.funding_received != null && (
                      <div>
                        <dt className="text-sm text-muted-foreground">Verified funding received</dt>
                        <dd className="mt-1 text-xl font-bold text-emerald">
                          {money(f.funding_received)}
                        </dd>
                      </div>
                    )}
                    {f.beneficiaries_reached != null && (
                      <div>
                        <dt className="text-sm text-muted-foreground">
                          Verified beneficiaries reached
                        </dt>
                        <dd className="mt-1 text-xl font-bold text-emerald">
                          {f.beneficiaries_reached.toLocaleString()}
                        </dd>
                      </div>
                    )}
                  </dl>
                </section>
              )}
            <section>
              <h2 className="text-xl font-bold text-navy">Support this project</h2>
              <div className="mt-5 flex flex-col gap-3">
                <Button asChild variant="gold">
                  <Link to="/donate">Donate</Link>
                </Button>
                <Button asChild variant="outline">
                  <Link to="/contact">Contact SHF</Link>
                </Button>
              </div>
            </section>
            <section className="border-t pt-6">
              <h2 className="font-bold text-navy">Share this project</h2>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="outline" size="sm" onClick={share}>
                  <Share2 />
                  Share
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Copy project link"
                  title="Copy project link"
                  onClick={copy}
                >
                  <Copy />
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(`https://servio-hope.lovable.app/projects/${p.slug}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Facebook
                  </a>
                </Button>
                <Button asChild variant="outline" size="sm">
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`${p.title} https://servio-hope.lovable.app/projects/${p.slug}`)}`}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                </Button>
              </div>
            </section>
          </aside>
        </div>
      </div>
    </>
  );
}
