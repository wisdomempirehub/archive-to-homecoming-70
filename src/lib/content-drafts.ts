import { supabase } from "@/integrations/supabase/client";
import { asJson } from "./cms";
const moduleFor = (table: string) =>
  (({ about_sections: "about", team_members: "team" }) as Record<string, string>)[table] ?? table;
export async function saveRecordDraft(table: string, id: string, snapshot: unknown) {
  const r = await supabase
    .from("content_drafts")
    .upsert(
      { table_name: table, record_id: id, module: moduleFor(table), snapshot: asJson(snapshot) },
      { onConflict: "table_name,record_id" },
    );
  if (r.error) throw r.error;
}
export async function readRecordDraft(table: string, id: string) {
  const r = await supabase
    .from("content_drafts")
    .select("snapshot")
    .eq("table_name", table)
    .eq("record_id", id)
    .maybeSingle();
  if (r.error) throw r.error;
  return r.data?.snapshot as Record<string, unknown> | undefined;
}
export async function clearRecordDraft(table: string, id: string) {
  const r = await supabase
    .from("content_drafts")
    .delete()
    .eq("table_name", table)
    .eq("record_id", id);
  if (r.error) throw r.error;
}
