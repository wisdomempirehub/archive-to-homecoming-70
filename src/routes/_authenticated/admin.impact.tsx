import { createFileRoute } from "@tanstack/react-router";
import { PageBuilder } from "@/components/admin/PageBuilder";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/impact")({
  head: () => adminHead("Impact Statistics"),
  component: () => <PageBuilder pageKey="impact" title="Impact Statistics" module="impact" />,
});
