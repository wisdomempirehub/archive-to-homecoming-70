import { createFileRoute } from "@tanstack/react-router";
import { AccountSecurity } from "@/components/admin/AccountSecurity";
import { adminHead } from "@/lib/admin-permissions";
export const Route = createFileRoute("/_authenticated/admin/security")({
  head: () => adminHead("Account security"),
  component: AccountSecurity,
});
