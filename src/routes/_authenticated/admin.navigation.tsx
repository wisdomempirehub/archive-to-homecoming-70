import { createFileRoute } from "@tanstack/react-router";
import { NavigationManager } from "@/components/admin/NavigationManager";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/navigation")({
  head: () => adminHead("Website Navigation"),
  component: () => (
    <div>
      <NavigationManager />
    </div>
  ),
});
