import { createFileRoute, Link } from "@tanstack/react-router";
import { ContentManager } from "@/components/admin/ContentManager";
import { Button } from "@/components/ui/button";
import { PARTNERSHIP_CATEGORIES } from "@/lib/partnerships";
import { useRoles } from "@/lib/roles";
import { canManage } from "@/lib/admin-permissions";
import { Inbox } from "lucide-react";

export const Route = createFileRoute("/_authenticated/admin/partners")({
  head: () => ({
    meta: [
      { title: "Partnerships — SHF Administration" },
      { name: "description", content: "Review and publish verified foundation partnerships." },
      { property: "og:title", content: "Partnerships — SHF Administration" },
      { property: "og:description", content: "Manage approved partner profiles and publication." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: PartnerManager,
});

function PartnerManager() {
  const roles = useRoles();
  if (roles.isLoading) return <p>Loading…</p>;
  if (!canManage(roles.data?.roles ?? [], "partners")) return <p>Access is not approved.</p>;
  return (
    <>
      <div className="mb-6">
        <Button asChild variant="outline">
          <Link to="/admin/messages">
            <Inbox /> Partnership inquiries in Messages
          </Link>
        </Button>
      </div>
      <ContentManager
        table="partners"
        title="Partnerships"
        singular="partner"
        nameLabel="Partner name"
        publicPath="/partnerships"
        approvalRequired
        fields={[
          { name: "image_url", label: "Logo", type: "image" },
          { name: "body", label: "Description", type: "longtext" },
          { name: "website", label: "Website (HTTPS)", type: "text" },
          {
            name: "category",
            label: "Partnership category",
            type: "select",
            options: PARTNERSHIP_CATEGORIES.map((value) => ({ value, label: value })),
          },
          { name: "sort_order", label: "Display order", type: "number" },
        ]}
        defaults={{ category: "Collaboration", website: "", body: "", sort_order: 0 }}
      />
    </>
  );
}
