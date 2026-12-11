import { createFileRoute } from "@tanstack/react-router";
import { NotificationsPanel } from "@/components/admin/NotificationsPanel";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/notifications")({
  head: () => adminHead("Notifications"),
  component: () => (
    <div>
      <h1 className="text-3xl font-bold text-navy">Notifications</h1>
      <NotificationsPanel />
    </div>
  ),
});
