import { createFileRoute } from "@tanstack/react-router";
import { PageBuilder } from "@/components/admin/PageBuilder";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/footer")({
  head: () => adminHead("Footer Management"),
  component: () => <PageBuilder pageKey="footer" title="Footer Management" module="footer" />,
});
