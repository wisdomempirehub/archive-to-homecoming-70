import { createFileRoute } from "@tanstack/react-router";
import { SeoManager } from "@/components/admin/SeoManager";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/seo")({
  head: () => adminHead("SEO Management"),
  component: SeoManager,
});
