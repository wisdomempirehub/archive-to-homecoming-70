import { createFileRoute } from "@tanstack/react-router";
import { NewsletterManager } from "@/components/admin/NewsletterManager";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/newsletter")({
  head: () => adminHead("Newsletter Subscribers"),
  component: () => (
    <div>
      <NewsletterManager />
    </div>
  ),
});
