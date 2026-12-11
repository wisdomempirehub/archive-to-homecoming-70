import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { downloadCsv } from "@/lib/cms";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
export function NewsletterManager() {
  const qc = useQueryClient();
  const q = useQuery({
    queryKey: ["admin", "newsletter"],
    queryFn: async () => {
      const r = await supabase
        .from("newsletter_subscribers")
        .select("*")
        .order("created_at", { ascending: false });
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const save = useMutation({
    mutationFn: async (d: { id: string; active: boolean }) => {
      const r = await supabase
        .from("newsletter_subscribers")
        .update({ active: d.active })
        .eq("id", d.id);
      if (r.error) throw r.error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["admin", "newsletter"] }),
    onError: (e: Error) => toast.error(e.message),
  });
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-4">
        <h1 className="text-3xl font-bold text-navy">Newsletter subscribers</h1>
        <Button
          variant="outline"
          onClick={() =>
            downloadCsv("newsletter-subscribers.csv", [
              ["Email", "Subscribed at", "Active", "Consent"],
              ...(q.data ?? []).map((r) => [r.email, r.created_at, r.active, r.consent]),
            ])
          }
        >
          Export subscribers
        </Button>
      </div>
      {q.isPending ? (
        <p className="mt-6">Loading subscribers…</p>
      ) : q.isError ? (
        <p role="alert">Could not load subscribers.</p>
      ) : !q.data?.length ? (
        <p className="mt-6 text-muted-foreground">No stored newsletter subscriptions.</p>
      ) : (
        <ul className="mt-6 divide-y">
          {q.data.map((r) => (
            <li key={r.id} className="flex flex-wrap justify-between gap-3 py-4">
              <div>
                <p className="font-semibold">{r.email}</p>
                <p className="text-xs text-muted-foreground">
                  {new Date(r.created_at).toLocaleDateString()} · Consent recorded
                </p>
              </div>
              <Button
                variant="outline"
                disabled={save.isPending}
                onClick={() => save.mutate({ id: r.id, active: !r.active })}
              >
                {r.active ? "Unsubscribe" : "Reactivate"}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
