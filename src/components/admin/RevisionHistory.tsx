import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
export function RevisionHistory({
  table,
  recordId,
  onRestore,
}: {
  table: string;
  recordId: string;
  onRestore: (snapshot: Record<string, unknown>) => void;
}) {
  const q = useQuery({
    queryKey: ["revisions", table, recordId],
    queryFn: async () => {
      const r = await supabase
        .from("content_revisions")
        .select("*")
        .eq("table_name", table)
        .eq("record_id", recordId)
        .order("created_at", { ascending: false })
        .limit(30);
      if (r.error) throw r.error;
      return r.data;
    },
  });
  return (
    <section className="my-6 border-y py-4">
      <h2 className="font-semibold">Previous versions</h2>
      {q.isPending ? (
        <p>Loading versions…</p>
      ) : q.isError ? (
        <p role="alert">Cannot load versions.</p>
      ) : !q.data?.length ? (
        <p className="mt-2 text-sm text-muted-foreground">No previous versions recorded yet.</p>
      ) : (
        <ul className="mt-3 divide-y">
          {q.data.map((r) => (
            <li key={r.id} className="flex items-center justify-between gap-4 py-3">
              <time className="text-sm">
                {new Date(r.created_at).toLocaleString("en-UG", { timeZone: "Africa/Kampala" })}
              </time>
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  if (
                    confirm(
                      "Load this version into the editor? Current unsaved changes will be replaced.",
                    )
                  )
                    onRestore(r.snapshot as Record<string, unknown>);
                }}
              >
                Restore
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
