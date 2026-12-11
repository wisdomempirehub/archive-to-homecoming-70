import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { useRoles } from "@/lib/roles";
import { canManage } from "@/lib/admin-permissions";
export function NotificationsPanel() {
  const me = useRoles();
  const q = useQuery({
    queryKey: ["admin", "notifications", me.data?.roles],
    enabled: !!me.data,
    queryFn: async () => {
      const roles = me.data?.roles ?? [];
      const rows: {
        title: string;
        count: number;
        to: "/admin/messages" | "/admin/assistance" | "/admin/volunteers";
      }[] = [];
      if (canManage(roles, "messages")) {
        const r = await supabase
          .from("messages")
          .select("id", { count: "exact", head: true })
          .eq("is_read", false);
        if (r.error) throw r.error;
        rows.push({
          title: "Unread contact inquiries",
          count: r.count ?? 0,
          to: "/admin/messages",
        });
      }
      if (canManage(roles, "assistance")) {
        const r = await supabase.rpc("assistance_pending_count");
        if (r.error) throw r.error;
        rows.push({
          title: "Pending assistance requests",
          count: Number(r.data ?? 0),
          to: "/admin/assistance",
        });
      }
      if (canManage(roles, "volunteers")) {
        const r = await supabase
          .from("volunteer_applications")
          .select("id", { count: "exact", head: true })
          .in("status", ["new", "under_review", "pending"]);
        if (r.error) throw r.error;
        rows.push({
          title: "Volunteer applications to review",
          count: r.count ?? 0,
          to: "/admin/volunteers",
        });
      }
      return rows;
    },
  });
  return (
    <section className="mt-6">
      {q.isPending ? (
        <p>Loading notifications…</p>
      ) : q.isError ? (
        <p role="alert">Notifications could not be loaded.</p>
      ) : (
        <ul className="divide-y">
          {q.data?.map((r) => (
            <li key={r.to}>
              <Link to={r.to} className="flex items-center justify-between py-4 font-medium">
                {r.title}
                <span className="text-2xl font-bold text-secondary">{r.count}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
