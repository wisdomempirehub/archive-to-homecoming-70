import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { useState } from "react";
import { toast } from "sonner";
import { getStaff, updateStaffRole } from "@/lib/staff.functions";
import { ADMIN_ROLES, adminHead } from "@/lib/admin-permissions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
export const Route = createFileRoute("/_authenticated/admin/staff")({
  head: () => adminHead("Users & Roles"),
  component: StaffPage,
});
async function hash(value: string) {
  const data = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(data)].map((n) => n.toString(16).padStart(2, "0")).join("");
}
function StaffPage() {
  const qc = useQueryClient();
  const fetchStaff = useServerFn(getStaff);
  const update = useServerFn(updateStaffRole);
  const [email, setEmail] = useState("");
  const [roles, setRoles] = useState<string[]>(["content_manager"]);
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({ queryKey: ["staff"], queryFn: () => fetchStaff() });
  const invites = useQuery({
    queryKey: ["admin", "invitations"],
    queryFn: async () => {
      const r = await supabase
        .from("admin_invitations")
        .select("id,email,roles,expires_at,accepted_at,revoked")
        .order("created_at", { ascending: false });
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const m = useMutation({
    mutationFn: (d: { userId: string; role: string; grant: boolean }) => update({ data: d }),
    onSuccess: () => {
      toast.success("Access updated");
      qc.invalidateQueries({ queryKey: ["staff"] });
      qc.invalidateQueries({ queryKey: ["my-roles"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  async function invite(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const token = [...crypto.getRandomValues(new Uint8Array(32))]
        .map((n) => n.toString(16).padStart(2, "0"))
        .join("");
      const r = await supabase.rpc("create_admin_invitation", {
        _email: email,
        _hash: await hash(token),
        _roles: roles,
      });
      if (r.error) throw r.error;
      setLink(`${window.location.origin}/admin-invite?token=${token}`);
      qc.invalidateQueries({ queryKey: ["admin", "invitations"] });
      toast.success("Invitation created — share this private link with the named recipient.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Cannot create invitation");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div>
      <h1 className="text-3xl font-bold text-navy">Users & Roles</h1>
      <form onSubmit={invite} className="mt-6 space-y-4 border-y py-6">
        <h2 className="text-lg font-semibold">Invite an administrator</h2>
        <Label htmlFor="invite-email">Recipient email</Label>
        <Input
          id="invite-email"
          type="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {ADMIN_ROLES.map((r) => (
            <label key={r.role} className="flex gap-2 text-sm">
              <input
                type="checkbox"
                checked={roles.includes(r.role)}
                onChange={(e) =>
                  setRoles(
                    e.target.checked ? [...roles, r.role] : roles.filter((x) => x !== r.role),
                  )
                }
              />
              {r.label}
            </label>
          ))}
        </div>
        <Button disabled={busy || !roles.length}>Create 48-hour invitation</Button>
        {link && (
          <div>
            <p className="mb-2 text-sm text-muted-foreground">
              Single use. Only the verified recipient email can accept.
            </p>
            <Input aria-label="Private invitation link" readOnly value={link} />
            <Button
              type="button"
              variant="outline"
              className="mt-2"
              onClick={() =>
                navigator.clipboard.writeText(link).then(() => toast.success("Invitation copied"))
              }
            >
              Copy invitation
            </Button>
          </div>
        )}
      </form>
      <h2 className="mt-6 text-xl font-semibold">Approved staff</h2>
      {q.isPending ? (
        <p>Loading staff…</p>
      ) : q.isError ? (
        <p role="alert">{q.error.message}</p>
      ) : (
        <ul className="mt-4 divide-y">
          {q.data?.map((u) => (
            <li key={u.id} className="space-y-3 py-5">
              <p className="font-semibold">{u.email}</p>
              <div className="flex flex-wrap gap-4">
                {ADMIN_ROLES.map((r) => (
                  <label key={r.role} className="flex gap-2 text-sm">
                    <input
                      type="checkbox"
                      disabled={m.isPending}
                      checked={u.roles.includes(r.role)}
                      onChange={(e) => {
                        if (confirm(`Change ${r.label} access for this account?`))
                          m.mutate({ userId: u.id, role: r.role, grant: e.target.checked });
                      }}
                    />
                    {r.label}
                  </label>
                ))}
                {u.roles.includes("editor") && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => m.mutate({ userId: u.id, role: "editor", grant: false })}
                  >
                    Remove retired Editor role
                  </Button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <h2 className="mt-8 text-xl font-semibold">Invitations</h2>
      <ul className="mt-4 divide-y">
        {invites.data?.map((i) => (
          <li key={i.id} className="flex flex-wrap items-center justify-between gap-3 py-4">
            <div>
              <p>{i.email}</p>
              <p className="text-xs text-muted-foreground">
                {i.accepted_at
                  ? "Accepted"
                  : i.revoked
                    ? "Revoked"
                    : new Date(i.expires_at) < new Date()
                      ? "Expired"
                      : `Expires ${new Date(i.expires_at).toLocaleString()}`}
              </p>
            </div>
            {!i.accepted_at && !i.revoked && (
              <Button
                variant="outline"
                onClick={async () => {
                  if (!confirm("Revoke this invitation?")) return;
                  const r = await supabase.rpc("revoke_admin_invitation", { _id: i.id });
                  if (r.error) toast.error(r.error.message);
                  else qc.invalidateQueries({ queryKey: ["admin", "invitations"] });
                }}
              >
                Revoke
              </Button>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}
