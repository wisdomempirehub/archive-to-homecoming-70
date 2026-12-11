import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { downloadCsv } from "@/lib/cms";
import { Button } from "@/components/ui/button";
import { useRoles } from "@/lib/roles";
import { useState } from "react";
import { Download } from "lucide-react";
export function ActivityPanel({ full = false }: { full?: boolean }) {
  const me = useRoles();
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const q = useQuery({
    queryKey: ["admin", "activity", from, to],
    enabled: me.data?.roles.includes("admin") === true,
    queryFn: async () => {
      let req = supabase
        .from("audit_logs")
        .select("*")
        .order("created_at", { ascending: false })
        .limit(full ? 500 : 12);
      if (from) req = req.gte("created_at", `${from}T00:00:00+03:00`);
      if (to) req = req.lte("created_at", `${to}T23:59:59+03:00`);
      const r = await req;
      if (r.error) throw r.error;
      return r.data;
    },
  });
  if (!me.data?.roles.includes("admin")) return null;
  return (
    <section className="mt-8 border-t pt-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-bold text-navy">
          {full ? "Audit logs" : "Recent administrative activity"}
        </h2>
        {full && (
          <div className="flex flex-wrap gap-2">
            <input
              type="date"
              aria-label="Audit start date"
              value={from}
              onChange={(e) => setFrom(e.target.value)}
              className="rounded-md border bg-background p-2"
            />
            <input
              type="date"
              aria-label="Audit end date"
              value={to}
              onChange={(e) => setTo(e.target.value)}
              className="rounded-md border bg-background p-2"
            />
            <Button
              variant="outline"
              onClick={() =>
                downloadCsv("audit-logs.csv", [
                  ["Time (UTC)", "Actor ID", "Action", "Module", "Record ID"],
                  ...(q.data ?? []).map((r) => [
                    r.created_at,
                    r.actor_id,
                    r.action,
                    r.module,
                    r.record_id,
                  ]),
                ])
              }
            >
              <Download />
              Export
            </Button>
          </div>
        )}
      </div>
      {q.isPending ? (
        <p className="mt-4">Loading activity…</p>
      ) : q.isError ? (
        <p role="alert">Activity could not be loaded.</p>
      ) : !q.data?.length ? (
        <p className="mt-4 text-sm text-muted-foreground">
          No administrative activity recorded in this period.
        </p>
      ) : (
        <ul className="mt-4 divide-y">
          {q.data.map((r) => (
            <li key={r.id} className="grid gap-2 py-4 sm:grid-cols-[1fr_auto]">
              <div>
                <p className="font-medium capitalize">
                  {r.action.replaceAll("_", " ")} · {r.module}
                </p>
                {full && (
                  <p className="break-all text-xs text-muted-foreground">
                    Actor {r.actor_id ?? "Trusted backend"} · Record {r.record_id ?? "—"}
                  </p>
                )}
              </div>
              <time className="text-xs text-muted-foreground">
                {new Date(r.created_at).toLocaleString("en-UG", { timeZone: "Africa/Kampala" })} EAT
              </time>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
