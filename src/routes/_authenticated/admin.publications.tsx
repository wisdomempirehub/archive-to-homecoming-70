import { createFileRoute } from "@tanstack/react-router";
import { PageBuilder } from "@/components/admin/PageBuilder";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/publications")({
  head: () => adminHead("Reports & Publications"),
  component: () => (
    <PageBuilder pageKey="publications" title="Reports & Publications" module="reports" />
  ),
});
