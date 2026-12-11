import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
import { adminHead } from "@/lib/admin-permissions";
import { useQueryClient } from "@tanstack/react-query";
export const Route = createFileRoute("/admin-invite")({
  validateSearch: (search: Record<string, unknown>): { token?: string } =>
    typeof search["token"] === "string" ? { token: search["token"] } : {},
  head: () => ({
    ...adminHead("Accept staff invitation"),
    meta: [
      ...adminHead("Accept staff invitation").meta,
      { name: "referrer", content: "no-referrer" },
    ],
  }),
  component: Invite,
});
function Invite() {
  const { token } = Route.useSearch();
  const nav = useNavigate();
  const qc = useQueryClient();
  const [busy, setBusy] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [creating, setCreating] = useState(false);
  async function accept() {
    if (!token) return;
    setBusy(true);
    try {
      const u = await supabase.auth.getUser();
      if (!u.data.user) {
        toast.error("Sign in using the invited email, then return to this invitation.");
        return;
      }
      const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
      const hash = [...new Uint8Array(bytes)].map((n) => n.toString(16).padStart(2, "0")).join("");
      const r = await supabase.rpc("accept_admin_invitation", { _hash: hash });
      if (r.error) throw r.error;
      await qc.invalidateQueries();
      toast.success("Invitation accepted");
      await nav({ to: "/admin" });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Cannot accept invitation");
    } finally {
      setBusy(false);
    }
  }
  async function signIn(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = creating
        ? await supabase.auth.signUp({
            email,
            password,
            options: {
              emailRedirectTo: `${window.location.origin}/admin-invite?token=${encodeURIComponent(token ?? "")}`,
            },
          })
        : await supabase.auth.signInWithPassword({ email, password });
      if (r.error) throw r.error;
      if (!r.data.session) {
        toast.success(
          "Check your email to confirm your account, then return to accept the invitation.",
        );
        return;
      }
      toast.success("Signed in. Accept the invitation below.");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Cannot sign in");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="mx-auto max-w-lg px-6 py-16">
      <h1 className="text-3xl font-bold text-navy">Staff invitation</h1>
      {!token ? (
        <p className="mt-4">Open the private invitation sent by your Super Admin.</p>
      ) : (
        <>
          <form onSubmit={signIn} className="mt-6 space-y-4">
            <Label htmlFor="invited-email">Invited email</Label>
            <Input
              id="invited-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
            <Label htmlFor="invited-password">Password</Label>
            <Input
              id="invited-password"
              type="password"
              minLength={12}
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <Button disabled={busy}>{creating ? "Create invited account" : "Sign in"}</Button>
            <Button type="button" variant="ghost" onClick={() => setCreating(!creating)}>
              {creating ? "Already have an account" : "Create account for this invitation"}
            </Button>
          </form>
          <Button className="mt-6" disabled={busy} onClick={accept}>
            Accept invitation
          </Button>
        </>
      )}
      <Button asChild variant="link" className="mt-6">
        <Link to="/">Back to website</Link>
      </Button>
    </main>
  );
}
