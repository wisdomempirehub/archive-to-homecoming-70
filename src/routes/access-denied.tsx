import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useQueryClient } from "@tanstack/react-query";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/access-denied")({
  head: () => adminHead("Access not approved"),
  component: Denied,
});
function Denied() {
  const nav = useNavigate();
  const qc = useQueryClient();
  return (
    <main className="mx-auto max-w-lg px-6 py-20">
      <h1 className="text-3xl font-bold text-navy">Access not approved</h1>
      <p className="mt-4 text-muted-foreground">
        This account does not have an approved administrative role. A Super Admin must send an
        invitation.
      </p>
      <div className="mt-6 flex gap-3">
        <Button asChild variant="outline">
          <Link to="/">Website</Link>
        </Button>
        <Button
          onClick={async () => {
            await qc.cancelQueries();
            qc.clear();
            await supabase.auth.signOut();
            await nav({ to: "/auth", replace: true });
          }}
        >
          Sign out
        </Button>
      </div>
    </main>
  );
}
