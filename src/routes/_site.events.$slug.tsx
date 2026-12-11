import { pageQuery } from "@/lib/cms";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { ArrowLeft, CalendarDays, Clock, Mail, MapPin, Phone, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import {
  eventQuery,
  eventRegistrationSchema,
  formatEventDate,
  formatEventRange,
  formatEventTime,
  registrationState,
  EVENT_STATUS_LABELS,
  type EventStatus,
} from "@/lib/events";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { EmptyState } from "@/components/site/ui";
import { LinkedGallery } from "@/components/site/GalleryGrid";

export const Route = createFileRoute("/_site/events/$slug")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("events.$slug")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Event — Servio Hope Foundation" },
      {
        name: "description",
        content:
          loaderData?.seo_description ||
          "Event details and registration for a Servio Hope Foundation event.",
      },
      { property: "og:title", content: loaderData?.seo_title || "Event — Servio Hope Foundation" },
      {
        property: "og:description",
        content: loaderData?.seo_description || "See the details and register for this event.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: EventPage,
});

function EventPage() {
  const { slug } = Route.useParams();
  const q = useQuery(eventQuery(slug));
  if (q.isLoading)
    return (
      <div className="container-site py-20">
        <Skeleton className="h-96" />
      </div>
    );
  const e = q.data;
  if (!e)
    return (
      <div className="container-site py-20">
        <EmptyState title="Event not found" text="This event may have ended or been removed." />
      </div>
    );
  const state = registrationState(e, e.registered);
  const left = e.capacity != null ? Math.max(0, e.capacity - e.registered) : null;
  return (
    <article className="container-site py-12 md:py-16">
      <Link
        to="/events"
        className="inline-flex items-center gap-1.5 text-sm font-semibold text-emerald"
      >
        <ArrowLeft className="h-4 w-4" /> All events
      </Link>
      <div className="mt-6 grid gap-10 lg:grid-cols-[1fr_380px]">
        <div>
          {e.image_url && (
            <img
              src={e.image_url}
              alt=""
              className="aspect-[16/9] w-full rounded-3xl object-cover"
            />
          )}
          <h1 className="mt-8 text-3xl font-extrabold text-navy md:text-5xl">{e.title}</h1>
          {e.status !== "scheduled" && (
            <p className="mt-3 inline-block rounded-full bg-gold px-3 py-1 text-sm font-bold text-ink">
              {EVENT_STATUS_LABELS[e.status as EventStatus]}
            </p>
          )}
          <div className="mt-6 space-y-2 text-muted-foreground">
            <p className="flex gap-2">
              <CalendarDays className="h-5 w-5 text-emerald" />
              {formatEventDate(e.starts_at)}
            </p>
            <p className="flex gap-2">
              <Clock className="h-5 w-5 text-emerald" />
              {formatEventTime(e.starts_at)}–{formatEventTime(e.ends_at)} East Africa Time
            </p>
            <p className="flex gap-2">
              <MapPin className="h-5 w-5 text-emerald" />
              {[e.venue, e.district, e.country].filter(Boolean).join(", ")}
            </p>
          </div>
          <div className="mt-8 whitespace-pre-line leading-relaxed text-foreground">
            {e.description}
          </div>
          <LinkedGallery eventId={e.id} />
          {(e.organizer_name || e.organizer_email || e.organizer_phone) && (
            <div className="mt-10 rounded-2xl bg-soft p-6">
              <h2 className="font-bold text-navy">Organiser contact</h2>
              {e.organizer_name && <p className="mt-2">{e.organizer_name}</p>}
              {e.organizer_email && (
                <a
                  className="mt-1 flex items-center gap-2 text-emerald"
                  href={`mailto:${e.organizer_email}`}
                >
                  <Mail className="h-4 w-4" />
                  {e.organizer_email}
                </a>
              )}
              {e.organizer_phone && (
                <a
                  className="mt-1 flex items-center gap-2 text-emerald"
                  href={`tel:${e.organizer_phone}`}
                >
                  <Phone className="h-4 w-4" />
                  {e.organizer_phone}
                </a>
              )}
            </div>
          )}
        </div>
        <aside className="h-fit rounded-3xl border bg-card p-6 shadow-soft lg:sticky lg:top-24">
          <h2 className="text-xl font-bold text-navy">Register</h2>
          {e.registration_deadline && (
            <p className="mt-1 text-sm text-muted-foreground">
              Deadline:{" "}
              {formatEventRange(e.registration_deadline, e.registration_deadline).split(" · ")[0]},{" "}
              {formatEventTime(e.registration_deadline)} EAT
            </p>
          )}
          {left != null && (
            <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
              <Users className="h-4 w-4" />
              {left} of {e.capacity} places left
            </p>
          )}
          {state === "open" ? (
            <RegisterForm eventId={e.id} slug={slug} />
          ) : (
            <p className="mt-4 rounded-xl bg-soft p-4 text-sm">
              {
                {
                  closed: "Registration isn't open for this event.",
                  deadline_passed: "Registration has closed.",
                  full: "This event is fully booked.",
                  not_scheduled:
                    "Registration is unavailable while the event is " +
                    EVENT_STATUS_LABELS[e.status as EventStatus].toLowerCase() +
                    ".",
                  open: "",
                }[state]
              }
            </p>
          )}
        </aside>
      </div>
    </article>
  );
}

function RegisterForm({ eventId, slug }: { eventId: string; slug: string }) {
  const qc = useQueryClient();
  const [f, setF] = useState({
    full_name: "",
    email: "",
    phone: "",
    organization: "",
    notes: "",
    consent: false,
  });
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const set = (k: keyof typeof f) => (ev: { target: { value: string } }) =>
    setF({ ...f, [k]: ev.target.value });
  async function submit(ev: React.FormEvent) {
    ev.preventDefault();
    const r = eventRegistrationSchema.safeParse(f);
    if (!r.success) {
      toast.error(r.error.issues[0]?.message ?? "Please check the form");
      return;
    }
    setBusy(true);
    const { error } = await supabase.from("event_registrations").insert({
      event_id: eventId,
      full_name: r.data.full_name,
      email: r.data.email.toLowerCase(),
      phone: r.data.phone || null,
      organization: r.data.organization || null,
      notes: r.data.notes || null,
      consent: true,
    });
    setBusy(false);
    if (error) {
      toast.error(
        error.code === "23505" ? "This email is already registered for this event." : error.message,
      );
      return;
    }
    setDone(true);
    qc.invalidateQueries({ queryKey: ["events", slug] });
  }
  if (done)
    return (
      <p className="mt-4 rounded-xl bg-soft p-4 text-sm font-semibold text-navy">
        You're registered! We look forward to seeing you.
      </p>
    );
  return (
    <form onSubmit={submit} className="mt-4 space-y-3">
      <div>
        <Label htmlFor="r-name">Full name *</Label>
        <Input
          id="r-name"
          value={f.full_name}
          onChange={set("full_name")}
          maxLength={120}
          required
        />
      </div>
      <div>
        <Label htmlFor="r-email">Email *</Label>
        <Input
          id="r-email"
          type="email"
          value={f.email}
          onChange={set("email")}
          maxLength={255}
          required
        />
      </div>
      <div>
        <Label htmlFor="r-phone">Phone</Label>
        <Input id="r-phone" value={f.phone} onChange={set("phone")} maxLength={40} />
      </div>
      <div>
        <Label htmlFor="r-org">Organisation</Label>
        <Input id="r-org" value={f.organization} onChange={set("organization")} maxLength={160} />
      </div>
      <div>
        <Label htmlFor="r-notes">Notes (e.g. accessibility needs)</Label>
        <Textarea id="r-notes" value={f.notes} onChange={set("notes")} maxLength={1000} />
      </div>
      <label className="flex items-start gap-2 text-sm">
        <input
          type="checkbox"
          className="mt-1"
          checked={f.consent}
          onChange={(ev) => setF({ ...f, consent: ev.target.checked })}
        />
        I agree that the foundation may contact me about this event.
      </label>
      <Button type="submit" className="w-full" disabled={busy}>
        {busy ? "Registering…" : "Register"}
      </Button>
    </form>
  );
}
