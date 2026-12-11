import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type EventRow = Tables<"events">;
export type EventRegistration = Tables<"event_registrations">;

export const EVENT_TZ = "Africa/Kampala";
/** Kampala is UTC+3 all year (no daylight saving). */
const KAMPALA_OFFSET = "+03:00";

export const EVENT_STATUSES = ["scheduled", "postponed", "cancelled", "completed"] as const;
export type EventStatus = (typeof EVENT_STATUSES)[number];
export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  scheduled: "Scheduled",
  postponed: "Postponed",
  cancelled: "Cancelled",
  completed: "Completed",
};

/** Turn a Kampala wall-clock date + time (YYYY-MM-DD, HH:mm) into an ISO instant. */
export function kampalaToIso(date: string, time: string): string {
  return new Date(`${date}T${time}:00${KAMPALA_OFFSET}`).toISOString();
}

/** Split an ISO instant into Kampala wall-clock date and time. */
export function isoToKampala(iso: string): { date: string; time: string } {
  const d = new Date(new Date(iso).getTime() + 3 * 3600_000);
  const s = d.toISOString();
  return { date: s.slice(0, 10), time: s.slice(11, 16) };
}

export function formatEventDate(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TZ,
    weekday: "short",
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(iso));
}
export function formatEventTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: EVENT_TZ,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(new Date(iso));
}
export function formatEventRange(start: string, end: string): string {
  return `${formatEventDate(start)} · ${formatEventTime(start)}–${formatEventTime(end)} EAT`;
}

export type RegistrationState = "open" | "closed" | "deadline_passed" | "full" | "not_scheduled";

export function registrationState(
  e: Pick<
    EventRow,
    "registration_enabled" | "status" | "registration_deadline" | "starts_at" | "capacity"
  >,
  count: number,
  now = new Date(),
): RegistrationState {
  if (e.status !== "scheduled") return "not_scheduled";
  if (!e.registration_enabled) return "closed";
  if (now.getTime() > new Date(e.registration_deadline ?? e.starts_at).getTime())
    return "deadline_passed";
  if (e.capacity != null && count >= e.capacity) return "full";
  return "open";
}

export const eventRegistrationSchema = z.object({
  full_name: z.string().trim().min(1, "Please enter your full name").max(120),
  email: z.string().trim().email("Please enter a valid email").max(255),
  phone: z.string().trim().max(40).optional(),
  organization: z.string().trim().max(160).optional(),
  notes: z.string().trim().max(1000).optional(),
  consent: z.literal(true, { message: "Please agree so we can contact you about this event" }),
});

export const eventsQuery = queryOptions({
  queryKey: ["events"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("events")
      .select("*")
      .eq("published", true)
      .eq("archived", false)
      .order("starts_at");
    if (error) throw error;
    return data;
  },
});

export const eventQuery = (slug: string) =>
  queryOptions({
    queryKey: ["events", slug],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("events")
        .select("*")
        .eq("slug", slug)
        .eq("published", true)
        .eq("archived", false)
        .maybeSingle();
      if (error) throw error;
      if (!data) return null;
      const { data: count } = await supabase.rpc("event_registration_count", {
        _event_id: data.id,
      });
      return { ...data, registered: count ?? 0 };
    },
  });

function cell(v: string | number | boolean | null | undefined) {
  const s = v == null ? "" : String(v);
  return csvSafe(s);
}
export function attendeesCsv(ev: EventRow, regs: EventRegistration[]): string {
  const rows = [
    [
      "Event",
      "Full name",
      "Email",
      "Phone",
      "Organisation",
      "Notes",
      "Registered (EAT)",
      "Attended",
    ],
  ];
  for (const r of regs)
    rows.push([
      ev.title,
      r.full_name,
      r.email,
      r.phone ?? "",
      r.organization ?? "",
      r.notes ?? "",
      `${formatEventDate(r.created_at)} ${formatEventTime(r.created_at)}`,
      r.attended ? "Yes" : "No",
    ]);
  return rows.map((r) => r.map(cell).join(",")).join("\n");
}

function csvSafe(raw: string): string {
  const s = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}
