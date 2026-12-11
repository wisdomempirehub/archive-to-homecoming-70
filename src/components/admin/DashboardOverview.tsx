import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  Download,
  ArrowUpRight,
  CalendarDays,
  HandHeart,
  FolderKanban,
  Users,
  LifeBuoy,
  Newspaper,
  Inbox,
  Megaphone,
} from "lucide-react";
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from "recharts";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/roles";
import { canManage } from "@/lib/admin-permissions";
import { downloadCsv } from "@/lib/cms";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ActivityPanel } from "./ActivityPanel";
import { NotificationsPanel } from "./NotificationsPanel";
export function DashboardOverview() {
  const me = useRoles();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [currency, setCurrency] = useState("UGX");
  const roles = me.data?.roles ?? [];
  const q = useQuery({
    queryKey: ["admin", "overview", roles, from, to, currency],
    enabled: !!me.data,
    queryFn: async () => {
      const start = from ? `${from}T00:00:00+03:00` : null;
      const end = to ? `${to}T23:59:59+03:00` : null;
      const permitted = (m: string) => canManage(roles, m);
      const donations = permitted("donations")
        ? await supabase
            .from("donations")
            .select("amount,currency,created_at,status")
            .eq("status", "verified")
            .eq("currency", currency)
        : null;
      const today = new Date().toISOString().slice(0, 10);
      let campaigns = supabase
        .from("campaigns")
        .select("id", { count: "exact", head: true })
        .eq("published", true)
        .or(`start_date.is.null,start_date.lte.${today}`)
        .or(`end_date.is.null,end_date.gte.${today}`);
      let projects = supabase
        .from("projects")
        .select("id", { count: "exact", head: true })
        .eq("archived", false)
        .eq("status", "ongoing");
      let volunteers = supabase
        .from("volunteer_applications")
        .select("id", { count: "exact", head: true });
      let cases = supabase
        .from("assistance_requests")
        .select("id", { count: "exact", head: true })
        .in("status", ["new", "under_review"])
        .eq("archived", false);
      let events = supabase
        .from("events")
        .select("id", { count: "exact", head: true })
        .eq("published", true)
        .eq("archived", false)
        .eq("status", "scheduled")
        .gte("starts_at", new Date().toISOString());
      let posts = supabase
        .from("posts")
        .select("id", { count: "exact", head: true })
        .eq("published", true)
        .in("status", ["published", "scheduled"])
        .lte("published_at", new Date().toISOString());
      let messages = supabase.from("messages").select("id", { count: "exact", head: true });
      if (start) {
        campaigns = campaigns.gte("created_at", start);
        projects = projects.gte("created_at", start);
        volunteers = volunteers.gte("created_at", start);
        cases = cases.gte("created_at", start);
        events = events.gte("created_at", start);
        posts = posts.gte("created_at", start);
        messages = messages.gte("created_at", start);
      }
      if (end) {
        campaigns = campaigns.lte("created_at", end);
        projects = projects.lte("created_at", end);
        volunteers = volunteers.lte("created_at", end);
        cases = cases.lte("created_at", end);
        events = events.lte("created_at", end);
        posts = posts.lte("created_at", end);
        messages = messages.lte("created_at", end);
      }
      const results = await Promise.all([
        permitted("campaigns") ? campaigns : null,
        permitted("projects") ? projects : null,
        permitted("volunteers") ? volunteers : null,
        permitted("assistance")
          ? supabase
              .rpc("assistance_pending_count", {
                ...(start ? { _from: start } : {}),
                ...(end ? { _to: end } : {}),
              })
              .then((r) => ({ count: Number(r.data), error: r.error }))
          : null,
        permitted("events") ? events : null,
        permitted("posts") ? posts : null,
        permitted("messages") ? messages : null,
      ]);
      for (const r of [donations, ...results]) if (r?.error) throw r.error;
      const ds = (donations?.data ?? []).filter(
        (d) =>
          (!start || d.created_at >= new Date(start).toISOString()) &&
          (!end || d.created_at <= new Date(end).toISOString()),
      );
      const months = new Map<string, number>();
      for (const d of ds) {
        const month = new Date(d.created_at).toLocaleDateString("en-CA", {
          timeZone: "Africa/Kampala",
          year: "numeric",
          month: "2-digit",
        });
        months.set(month, (months.get(month) ?? 0) + Number(d.amount));
      }
      return {
        values: [
          donations ? ds.reduce((t, d) => t + Number(d.amount), 0) : null,
          ...results.map((r) => (r ? (r.count ?? 0) : null)),
        ],
        chart: [...months.entries()]
          .sort(([a], [b]) => a.localeCompare(b))
          .map(([month, amount]) => ({ month, amount })),
        donationCount: ds.length,
      };
    },
  });
  const cards = [
    {
      label: `Verified donations (${currency})`,
      icon: HandHeart,
      to: "/admin/donations",
      module: "donations",
    },
    { label: "Active campaigns", icon: Megaphone, to: "/admin/campaigns", module: "campaigns" },
    { label: "Active projects", icon: FolderKanban, to: "/admin/projects", module: "projects" },
    { label: "Volunteer applications", icon: Users, to: "/admin/volunteers", module: "volunteers" },
    {
      label: "Pending assistance requests",
      icon: LifeBuoy,
      to: "/admin/assistance",
      module: "assistance",
    },
    { label: "Upcoming events", icon: CalendarDays, to: "/admin/events", module: "events" },
    { label: "Published articles", icon: Newspaper, to: "/admin/posts", module: "posts" },
    { label: "Contact inquiries", icon: Inbox, to: "/admin/messages", module: "messages" },
  ] as const;
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-secondary">
            Foundation administration
          </p>
          <h1 className="mt-1 text-3xl font-bold text-navy">Overview</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {new Date().toLocaleDateString("en-UG", {
              dateStyle: "long",
              timeZone: "Africa/Kampala",
            })}
          </p>
        </div>
        <Button
          variant="outline"
          disabled={!q.data}
          onClick={() =>
            downloadCsv("foundation-overview.csv", [
              ["Metric", "Value", "From", "To"],
              ...cards.map((c, i) => [c.label, q.data?.values[i] ?? "Restricted", from, to]),
            ])
          }
        >
          <Download />
          Export overview
        </Button>
      </div>
      <div className="mt-6 flex flex-wrap items-end gap-3 border-y py-4">
        <label className="text-xs text-muted-foreground">
          Records created from
          <input
            type="date"
            aria-label="Overview start date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="mt-1 block rounded-md border bg-background p-2 text-foreground"
          />
        </label>
        <label className="text-xs text-muted-foreground">
          Through
          <input
            type="date"
            aria-label="Overview end date"
            value={to}
            min={from}
            onChange={(e) => setTo(e.target.value)}
            className="mt-1 block rounded-md border bg-background p-2 text-foreground"
          />
        </label>
        <select
          aria-label="Donation currency"
          className="rounded-md border bg-background p-2"
          value={currency}
          onChange={(e) => setCurrency(e.target.value)}
        >
          {["UGX", "USD", "EUR", "GBP", "KES"].map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <Button
          variant="ghost"
          onClick={() => {
            setFrom("");
            setTo("");
          }}
        >
          All time
        </Button>
      </div>
      {q.isError && (
        <p role="alert" className="mt-4 text-destructive">
          Could not load stored dashboard records. Please try again.
        </p>
      )}
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {cards.map((c, i) => (
          <div key={c.label} className="rounded-lg border bg-card p-5">
            <div className="flex justify-between">
              <c.icon className="h-5 w-5 text-secondary" />
              {canManage(roles, c.module) && (
                <Link to={c.to} aria-label={`Open ${c.label}`}>
                  <ArrowUpRight className="h-4 w-4 text-muted-foreground" />
                </Link>
              )}
            </div>
            <p className="mt-4 text-sm text-muted-foreground">{c.label}</p>
            {q.isPending ? (
              <Skeleton className="mt-2 h-8 w-16" />
            ) : (
              <p className="mt-2 text-2xl font-bold text-navy">
                {q.isError
                  ? "—"
                  : q.data?.values[i] == null
                    ? "Restricted"
                    : Number(q.data.values[i]).toLocaleString("en-UG")}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="mt-8 grid gap-8 lg:grid-cols-[1.5fr_1fr]">
        <section>
          <h2 className="text-xl font-bold text-navy">Verified donations</h2>
          <p className="mt-1 text-xs text-muted-foreground">
            {currency} · {q.data?.donationCount ?? 0} verified records
          </p>
          {q.data?.chart.length ? (
            <div className="mt-4 h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={q.data.chart}>
                  <CartesianGrid stroke="var(--border)" vertical={false} />
                  <XAxis dataKey="month" />
                  <YAxis />
                  <Tooltip />
                  <Bar dataKey="amount" fill="var(--emerald)" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <p className="py-14 text-sm text-muted-foreground">
              {canManage(roles, "donations")
                ? "No verified donations in this period."
                : "Financial reporting is restricted to approved finance roles."}
            </p>
          )}
        </section>
        <section>
          <h2 className="text-xl font-bold text-navy">Notifications</h2>
          <NotificationsPanel />
        </section>
      </div>
      <section className="mt-6 border-t pt-6">
        <h2 className="text-xl font-bold text-navy">Quick actions</h2>
        <div className="mt-4 flex flex-wrap gap-2">
          {canManage(roles, "homepage") && (
            <Button asChild variant="outline">
              <Link to="/admin/homepage">Edit homepage</Link>
            </Button>
          )}
          {canManage(roles, "posts") && (
            <Button asChild variant="outline">
              <Link to="/admin/posts">Publish a story</Link>
            </Button>
          )}
          {canManage(roles, "events") && (
            <Button asChild variant="outline">
              <Link to="/admin/events">Manage events</Link>
            </Button>
          )}
          {canManage(roles, "staff") && (
            <Button asChild variant="outline">
              <Link to="/admin/staff">Invite staff</Link>
            </Button>
          )}
        </div>
      </section>
      <ActivityPanel />
    </div>
  );
}
