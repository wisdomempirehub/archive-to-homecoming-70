import { pageQuery } from "@/lib/cms";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { ArrowRight, CalendarDays, MapPin } from "lucide-react";
import { eventsQuery, formatEventRange, EVENT_STATUS_LABELS, type EventStatus } from "@/lib/events";
import { PageHero } from "@/components/site/ui";
import { ListBody } from "@/components/site/ListPage";
import { Button } from "@/components/ui/button";
import heroImg from "@/assets/hero.jpg";

export const Route = createFileRoute("/_site/events/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("events")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Events — Servio Hope Foundation" },
      {
        name: "description",
        content:
          loaderData?.seo_description ||
          "Upcoming community events, outreaches and gatherings by Servio Hope Foundation in Uganda. Register online.",
      },
      { property: "og:title", content: loaderData?.seo_title || "Events — Servio Hope Foundation" },
      {
        property: "og:description",
        content:
          loaderData?.seo_description ||
          "Join upcoming Servio Hope Foundation events across Uganda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Events,
});

function Events() {
  const q = useQuery(eventsQuery);
  const [past, setPast] = useState(false);
  const now = Date.now();
  const filtered = {
    ...q,
    data: q.data
      ?.filter((e) => new Date(e.ends_at).getTime() < now === past)
      .sort((a, b) => (past ? b.starts_at.localeCompare(a.starts_at) : 0)),
  } as typeof q;
  return (
    <>
      <PageHero
        eyebrow="Events"
        title="Gather with us"
        intro="Community outreaches, trainings and celebrations. All times are East Africa Time (Kampala)."
        image={heroImg}
      />
      <section className="container-site py-16">
        <div className="mb-8 flex gap-2">
          <Button size="sm" variant={!past ? "default" : "outline"} onClick={() => setPast(false)}>
            Upcoming
          </Button>
          <Button size="sm" variant={past ? "default" : "outline"} onClick={() => setPast(true)}>
            Past events
          </Button>
        </div>
        <ListBody
          q={filtered}
          empty={[
            past ? "No past events" : "No upcoming events",
            "New events will appear here once published.",
          ]}
          render={(items) =>
            items.map((e) => (
              <Link
                key={e.id}
                to="/events/$slug"
                params={{ slug: e.slug }}
                className="group flex flex-col overflow-hidden rounded-2xl border bg-card shadow-soft transition-all hover:-translate-y-1 hover:shadow-lift"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-soft">
                  {e.image_url && (
                    <img
                      src={e.image_url}
                      alt=""
                      loading="lazy"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105"
                    />
                  )}
                  {e.status !== "scheduled" && (
                    <span className="absolute left-4 top-4 rounded-full bg-gold px-3 py-1 text-xs font-bold text-ink">
                      {EVENT_STATUS_LABELS[e.status as EventStatus]}
                    </span>
                  )}
                </div>
                <div className="flex flex-1 flex-col p-6">
                  <h2 className="text-xl font-bold text-navy">{e.title}</h2>
                  <p className="mt-2 flex items-start gap-2 text-sm text-muted-foreground">
                    <CalendarDays className="mt-0.5 h-4 w-4 shrink-0" />
                    {formatEventRange(e.starts_at, e.ends_at)}
                  </p>
                  <p className="mt-1 flex items-start gap-2 text-sm text-muted-foreground">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                    {[e.venue, e.district, e.country].filter(Boolean).join(", ")}
                  </p>
                  <span className="mt-auto inline-flex items-center gap-1.5 pt-5 text-sm font-semibold text-emerald">
                    View event <ArrowRight className="h-4 w-4" />
                  </span>
                </div>
              </Link>
            ))
          }
        />
      </section>
    </>
  );
}
