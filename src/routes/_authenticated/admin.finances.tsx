import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { ProjectFinanceEditor } from "@/components/admin/ProjectFinanceEditor";
import { Button } from "@/components/ui/button";
import { adminHead } from "@/lib/admin-permissions";
import { validateFinance, type ProjectFinance } from "@/lib/projects";
import { toast } from "sonner";
export const Route = createFileRoute("/_authenticated/admin/finances")({
  head: () => adminHead("Project financial records"),
  component: Finances,
});
function Finances() {
  const q = useQuery({
    queryKey: ["admin", "finance-projects"],
    queryFn: async () => {
      const r = await supabase.rpc("financial_project_options");
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const [id, setId] = useState("");
  return (
    <div>
      <h1 className="text-3xl font-bold text-navy">Project financial records</h1>
      <select
        aria-label="Financial project"
        className="mt-6 w-full rounded-md border bg-background p-3"
        value={id}
        onChange={(e) => setId(e.target.value)}
      >
        <option value="">Choose project</option>
        {q.data?.map((p) => (
          <option key={p.id} value={p.id}>
            {p.title}
          </option>
        ))}
      </select>
      {id && <FinanceForm key={id} id={id} />}
    </div>
  );
}
function FinanceForm({ id }: { id: string }) {
  const [value, setValue] = useState<Partial<ProjectFinance>>();
  const [busy, setBusy] = useState(false);
  const qc = useQueryClient();
  return (
    <form
      className="mt-6 max-w-2xl"
      onSubmit={async (e) => {
        e.preventDefault();
        if (!value) return;
        setBusy(true);
        try {
          validateFinance(value);
          const r = await supabase.from("project_finances").upsert({ ...value, project_id: id });
          if (r.error) throw r.error;
          toast.success("Financial records saved");
          qc.invalidateQueries({ queryKey: ["admin", "project-finance", id] });
        } catch (e) {
          toast.error(e instanceof Error ? e.message : "Could not save financial records");
        } finally {
          setBusy(false);
        }
      }}
    >
      <ProjectFinanceEditor id={id} value={value} onChange={setValue} />
      <Button className="mt-6" disabled={busy || !value}>
        Save financial records
      </Button>
    </form>
  );
}
