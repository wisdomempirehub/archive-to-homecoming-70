import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import {
  Archive,
  ArchiveRestore,
  Download,
  Eye,
  EyeOff,
  Pencil,
  Plus,
  Trash2,
  Users,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ImageUpload } from "@/components/admin/ImageUpload";
import { downloadCsv } from "@/lib/volunteers";
import { useRoles } from "@/lib/roles";
import {
  attendeesCsv,
  formatEventRange,
  isoToKampala,
  kampalaToIso,
  EVENT_STATUSES,
  EVENT_STATUS_LABELS,
  type EventRow,
  type EventRegistration,
  type EventStatus,
} from "@/lib/events";

export const Route = createFileRoute("/_authenticated/admin/events")({
  head: () => ({
    meta: [
      { title: "Manage events — Servio Hope Foundation" },
      {
        name: "description",
        content: "Create events, manage registrations and record attendance.",
      },
      { property: "og:title", content: "Manage events — Servio Hope Foundation" },
      { property: "og:description", content: "Event management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: AdminEvents,
});

const slugify = (s: string) =>
  s
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80);

type Form = {
  id?: string;
  title: string;
  slug: string;
  description: string;
  date: string;
  start: string;
  end: string;
  venue: string;
  district: string;
  country: string;
  image_url: string | null;
  registration_enabled: boolean;
  deadline_date: string;
  deadline_time: string;
  capacity: string;
  organizer_name: string;
  organizer_email: string;
  organizer_phone: string;
  status: string;
  published: boolean;
};

const empty: Form = {
  title: "",
  slug: "",
  description: "",
  date: "",
  start: "09:00",
  end: "17:00",
  venue: "",
  district: "",
  country: "Uganda",
  image_url: null,
  registration_enabled: true,
  deadline_date: "",
  deadline_time: "17:00",
  capacity: "",
  organizer_name: "",
  organizer_email: "",
  organizer_phone: "",
  status: "scheduled",
  published: false,
};

function toForm(e: EventRow): Form {
  const s = isoToKampala(e.starts_at),
    en = isoToKampala(e.ends_at),
    d = e.registration_deadline ? isoToKampala(e.registration_deadline) : null;
  return {
    id: e.id,
    title: e.title,
    slug: e.slug,
    description: e.description,
    date: s.date,
    start: s.time,
    end: en.time,
    venue: e.venue,
    district: e.district ?? "",
    country: e.country,
    image_url: e.image_url,
    registration_enabled: e.registration_enabled,
    deadline_date: d?.date ?? "",
    deadline_time: d?.time ?? "17:00",
    capacity: e.capacity?.toString() ?? "",
    organizer_name: e.organizer_name,
    organizer_email: e.organizer_email ?? "",
    organizer_phone: e.organizer_phone ?? "",
    status: e.status,
    published: e.published,
  };
}

function AdminEvents() {
  const qc = useQueryClient();
  const isAdmin = useRoles().data?.roles.includes("admin");
  const [tab, setTab] = useState<"active" | "archived">("active");
  const [editing, setEditing] = useState<Form | null>(null);
  const [regsFor, setRegsFor] = useState<EventRow | null>(null);

  const q = useQuery({
    queryKey: ["admin", "events"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*, event_registrations(count)")
        .order("starts_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });
  const inv = () => {
    qc.invalidateQueries({ queryKey: ["admin", "events"] });
    qc.invalidateQueries({ queryKey: ["events"] });
  };
  const patch = useMutation({
    mutationFn: async ({ id, p }: { id: string; p: Partial<EventRow> }) => {
      const { error } = await supabase.from("events").update(p).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Saved");
      inv();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const del = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("events").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Event deleted");
      inv();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  const items = (q.data ?? []).filter((e) => e.archived === (tab === "archived"));

  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy">Events</h1>
          <p className="text-muted-foreground">All times are Kampala time (EAT, UTC+3).</p>
        </div>
        <Button onClick={() => setEditing({ ...empty })}>
          <Plus /> New event
        </Button>
      </div>
      <div className="mt-6 flex gap-2">
        <Button
          size="sm"
          variant={tab === "active" ? "default" : "outline"}
          onClick={() => setTab("active")}
        >
          Active
        </Button>
        <Button
          size="sm"
          variant={tab === "archived" ? "default" : "outline"}
          onClick={() => setTab("archived")}
        >
          Archived
        </Button>
      </div>
      <div className="mt-6 overflow-hidden rounded-2xl border bg-card">
        {q.isLoading ? (
          <div className="space-y-3 p-6">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="h-14" />
            ))}
          </div>
        ) : !items.length ? (
          <p className="p-10 text-center text-muted-foreground">No events here yet.</p>
        ) : (
          <ul className="divide-y">
            {items.map((e) => {
              const count =
                (e.event_registrations as unknown as { count: number }[])[0]?.count ?? 0;
              const ended = new Date(e.ends_at).getTime() < Date.now();
              return (
                <li key={e.id} className="flex flex-wrap items-center gap-3 p-4">
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-navy">{e.title}</p>
                    <p className="truncate text-sm text-muted-foreground">
                      {formatEventRange(e.starts_at, e.ends_at)} · {e.venue}
                    </p>
                  </div>
                  <Badge variant={e.published ? "default" : "outline"}>
                    {e.published ? "Published" : "Draft"}
                  </Badge>
                  <Badge variant="secondary">{EVENT_STATUS_LABELS[e.status as EventStatus]}</Badge>
                  <Button size="sm" variant="outline" onClick={() => setRegsFor(e)}>
                    <Users /> {count}
                    {e.capacity ? `/${e.capacity}` : ""}
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label="Edit"
                    onClick={() => setEditing(toForm(e))}
                  >
                    <Pencil />
                  </Button>
                  <Button
                    size="icon"
                    variant="ghost"
                    aria-label={e.published ? "Unpublish" : "Publish"}
                    onClick={() => patch.mutate({ id: e.id, p: { published: !e.published } })}
                  >
                    {e.published ? <EyeOff /> : <Eye />}
                  </Button>
                  {e.archived ? (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Restore"
                      onClick={() => patch.mutate({ id: e.id, p: { archived: false } })}
                    >
                      <ArchiveRestore />
                    </Button>
                  ) : (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Archive"
                      title={ended ? "Archive completed event" : "Archive"}
                      onClick={() =>
                        patch.mutate({
                          id: e.id,
                          p: {
                            archived: true,
                            ...(ended && e.status === "scheduled" ? { status: "completed" } : {}),
                          },
                        })
                      }
                    >
                      <Archive />
                    </Button>
                  )}
                  {isAdmin && (
                    <Button
                      size="icon"
                      variant="ghost"
                      aria-label="Delete"
                      onClick={() => {
                        if (confirm(`Delete "${e.title}" and all its registrations?`))
                          del.mutate(e.id);
                      }}
                    >
                      <Trash2 />
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      {editing && (
        <EventDialog
          form={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            inv();
          }}
        />
      )}
      {regsFor && (
        <RegistrationsDialog
          ev={regsFor}
          onClose={() => {
            setRegsFor(null);
            inv();
          }}
        />
      )}
    </div>
  );
}

function EventDialog({
  form,
  onClose,
  onSaved,
}: {
  form: Form;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [f, setF] = useState(form);
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((p) => ({ ...p, [k]: v }));
  const txt = (k: keyof Form) => (e: { target: { value: string } }) =>
    set(k, e.target.value as never);

  async function save() {
    if (!f.title.trim() || !f.date || !f.start || !f.end || !f.venue.trim()) {
      toast.error("Title, date, times and venue are required");
      return;
    }
    if (f.end < f.start) {
      toast.error("End time must be after start time");
      return;
    }
    const capacity = f.capacity ? Number(f.capacity) : null;
    if (capacity != null && (!Number.isInteger(capacity) || capacity < 1)) {
      toast.error("Capacity must be a whole number above zero");
      return;
    }
    if (f.organizer_email && !/^\S+@\S+\.\S+$/.test(f.organizer_email)) {
      toast.error("Organiser email is invalid");
      return;
    }
    const starts_at = kampalaToIso(f.date, f.start);
    const deadline = f.deadline_date
      ? kampalaToIso(f.deadline_date, f.deadline_time || "23:59")
      : null;
    if (deadline && deadline > starts_at) {
      toast.error("Registration deadline must be before the event starts");
      return;
    }
    const row = {
      title: f.title.trim(),
      slug: slugify(f.slug || f.title),
      description: f.description.trim(),
      starts_at,
      ends_at: kampalaToIso(f.date, f.end),
      venue: f.venue.trim(),
      district: f.district.trim() || null,
      country: f.country.trim() || "Uganda",
      image_url: f.image_url,
      registration_enabled: f.registration_enabled,
      registration_deadline: deadline,
      capacity,
      organizer_name: f.organizer_name.trim(),
      organizer_email: f.organizer_email.trim() || null,
      organizer_phone: f.organizer_phone.trim() || null,
      status: f.status,
      published: f.published,
    };
    setBusy(true);
    const { error } = f.id
      ? await supabase.from("events").update(row).eq("id", f.id)
      : await supabase.from("events").insert(row);
    setBusy(false);
    if (error) {
      toast.error(error.code === "23505" ? "Another event already uses this slug" : error.message);
      return;
    }
    toast.success("Event saved");
    onSaved();
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{f.id ? "Edit event" : "New event"}</DialogTitle>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label>Title *</Label>
            <Input value={f.title} onChange={txt("title")} maxLength={200} />
          </div>
          <div className="sm:col-span-2">
            <Label>Slug (web address)</Label>
            <Input value={f.slug} onChange={txt("slug")} placeholder={slugify(f.title)} />
          </div>
          <div className="sm:col-span-2">
            <Label>Description</Label>
            <Textarea rows={6} value={f.description} onChange={txt("description")} />
          </div>
          <div>
            <Label>Date *</Label>
            <Input type="date" value={f.date} onChange={txt("date")} />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Start (EAT) *</Label>
              <Input type="time" value={f.start} onChange={txt("start")} />
            </div>
            <div>
              <Label>End (EAT) *</Label>
              <Input type="time" value={f.end} onChange={txt("end")} />
            </div>
          </div>
          <div className="sm:col-span-2">
            <Label>Venue *</Label>
            <Input value={f.venue} onChange={txt("venue")} />
          </div>
          <div>
            <Label>District</Label>
            <Input value={f.district} onChange={txt("district")} />
          </div>
          <div>
            <Label>Country</Label>
            <Input value={f.country} onChange={txt("country")} />
          </div>
          <div className="sm:col-span-2">
            <ImageUpload
              label="Event image"
              value={f.image_url}
              onChange={(u) => set("image_url", u)}
            />
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={f.registration_enabled}
              onChange={(e) => set("registration_enabled", e.target.checked)}
            />{" "}
            Accept online registrations
          </label>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label>Registration deadline</Label>
              <Input type="date" value={f.deadline_date} onChange={txt("deadline_date")} />
            </div>
            <div>
              <Label>Time (EAT)</Label>
              <Input type="time" value={f.deadline_time} onChange={txt("deadline_time")} />
            </div>
          </div>
          <div>
            <Label>Capacity (blank = unlimited)</Label>
            <Input type="number" min={1} value={f.capacity} onChange={txt("capacity")} />
          </div>
          <div>
            <Label>Organiser name</Label>
            <Input value={f.organizer_name} onChange={txt("organizer_name")} />
          </div>
          <div>
            <Label>Organiser email</Label>
            <Input type="email" value={f.organizer_email} onChange={txt("organizer_email")} />
          </div>
          <div>
            <Label>Organiser phone</Label>
            <Input value={f.organizer_phone} onChange={txt("organizer_phone")} />
          </div>
          <div>
            <Label>Status</Label>
            <select
              className="h-10 w-full rounded-md border bg-background px-3 text-sm"
              value={f.status}
              onChange={txt("status")}
            >
              {EVENT_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {EVENT_STATUS_LABELS[s]}
                </option>
              ))}
            </select>
          </div>
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={f.published}
              onChange={(e) => set("published", e.target.checked)}
            />{" "}
            Published (visible on the website)
          </label>
        </div>
        <div className="flex justify-end gap-2">
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={busy}>
            {busy ? "Saving…" : "Save event"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function RegistrationsDialog({ ev, onClose }: { ev: EventRow; onClose: () => void }) {
  const qc = useQueryClient();
  const key = ["admin", "event-regs", ev.id];
  const q = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("event_registrations")
        .select("*")
        .eq("event_id", ev.id)
        .order("created_at");
      if (error) throw error;
      return data as EventRegistration[];
    },
  });
  const mark = useMutation({
    mutationFn: async ({ id, attended }: { id: string; attended: boolean }) => {
      const { error } = await supabase
        .from("event_registrations")
        .update({ attended, checked_in_at: attended ? new Date().toISOString() : null })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: key }),
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("event_registrations").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Registration removed");
      qc.invalidateQueries({ queryKey: key });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const regs = q.data ?? [];
  const attended = regs.filter((r) => r.attended).length;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-3xl overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Registrations — {ev.title}</DialogTitle>
        </DialogHeader>
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground">
          <span>
            {regs.length} registered{ev.capacity ? ` of ${ev.capacity}` : ""} · {attended} attended
          </span>
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              if (!regs.length) {
                toast.error("No attendees to export");
                return;
              }
              downloadCsv(`attendees-${ev.slug}.csv`, attendeesCsv(ev, regs));
            }}
          >
            <Download /> Export attendees (CSV)
          </Button>
        </div>
        {q.isLoading ? (
          <Skeleton className="h-32" />
        ) : !regs.length ? (
          <p className="py-8 text-center text-muted-foreground">No registrations yet.</p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {regs.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center gap-3 p-3">
                <label className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={r.attended}
                    onChange={(e) => mark.mutate({ id: r.id, attended: e.target.checked })}
                    aria-label={`Mark ${r.full_name} attended`}
                  />
                  <span className="text-xs">Attended</span>
                </label>
                <div className="min-w-0 flex-1">
                  <p className="font-semibold text-navy">{r.full_name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {[r.email, r.phone, r.organization].filter(Boolean).join(" · ")}
                  </p>
                  {r.notes && <p className="text-xs text-muted-foreground">Note: {r.notes}</p>}
                </div>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Remove registration"
                  onClick={() => {
                    if (confirm(`Remove ${r.full_name}?`)) remove.mutate(r.id);
                  }}
                >
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </DialogContent>
    </Dialog>
  );
}
