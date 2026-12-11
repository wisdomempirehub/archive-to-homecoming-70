import { createFileRoute } from "@tanstack/react-router";
import { ActivityPanel } from "@/components/admin/ActivityPanel";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/audit")({
  head: () => adminHead("Audit Logs"),
  component: () => (
    <div>
      <ActivityPanel full />
    </div>
  ),
});
