import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { getStaff, updateStaffRole } from "@/lib/staff.functions";
import { useRoles } from "@/lib/roles";

export const Route = createFileRoute("/_authenticated/admin/staff")({
  head: () => ({ meta: [{ title: "Staff access — Servio Hope Foundation" }, { name: "robots", content: "noindex" }] }),
  component: StaffPage,
});

const ROLES = [
  { role: "admin" as const, label: "Administrator", hint: "Everything, including settings and staff access" },
  { role: "editor" as const, label: "Editor", hint: "Content, inbox and records" },
];

function StaffPage() {
  const qc = useQueryClient();
  const me = useRoles();
  const isAdmin = me.data?.roles.includes("admin");
  const fetchStaff = useServerFn(getStaff);
  const update = useServerFn(updateStaffRole);
  const q = useQuery({ queryKey: ["staff"], queryFn: () => fetchStaff(), enabled: !!isAdmin });
  const m = useMutation({
    mutationFn: (d: { userId: string; role: "admin" | "editor"; grant: boolean }) => update({ data: d }),
    onSuccess: () => { toast.success("Access updated"); qc.invalidateQueries({ queryKey: ["staff"] }); },
    onError: (e: Error) => toast.error(e.message),
  });

  if (me.isLoading) return null;
  if (!isAdmin) return <p className="rounded-lg bg-gold/20 p-4 text-sm">Only administrators can manage staff access.</p>;

  return (
    <div>
      <h1 className="text-3xl font-extrabold text-navy">Staff access</h1>
      <p className="mt-1 text-sm text-muted-foreground">People create an account on the sign-in page, then appear here. Give them a role to open the dashboard.</p>
      {q.isLoading ? <p className="mt-6 text-muted-foreground">Loading accounts…</p> : q.error ? <p className="mt-6 text-destructive">{(q.error as Error).message}</p> : (
        <ul className="mt-6 divide-y rounded-2xl border bg-card">
          {q.data?.map((u) => (
            <li key={u.id} className="grid gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
              <div className="min-w-0"><p className="truncate font-semibold text-navy">{u.email}</p><p className="text-xs text-muted-foreground">{u.roles.length ? "Has dashboard access" : "No dashboard access"} · joined {new Date(u.createdAt).toLocaleDateString()}</p></div>
              <div className="flex flex-wrap gap-4">
                {ROLES.map((r) => (
                  <label key={r.role} title={r.hint} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" disabled={m.isPending} checked={u.roles.includes(r.role)} onChange={(e) => m.mutate({ userId: u.id, role: r.role, grant: e.target.checked })} />
                    {r.label}
                  </label>
                ))}
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
