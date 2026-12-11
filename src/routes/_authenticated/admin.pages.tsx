import { createFileRoute, Link } from "@tanstack/react-router";
import { useState } from "react";
import { PageBuilder } from "@/components/admin/PageBuilder";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { adminHead } from "@/lib/admin-permissions";
import { slugify } from "@/lib/site";
export const Route = createFileRoute("/_authenticated/admin/pages")({
  head: () => adminHead("Website Content"),
  component: Pages,
});
function Pages() {
  const [key, setKey] = useState("about");
  const [custom, setCustom] = useState("");
  return (
    <div>
      <div className="mb-8 flex flex-wrap gap-3">
        <select
          aria-label="Editable website page"
          className="rounded-md border bg-background p-2"
          value={key}
          onChange={(e) => setKey(e.target.value)}
        >
          {[
            "about",
            "contact",
            "programs",
            "projects",
            "donate",
            "get-involved",
            "request-assistance",
            "news",
            "events",
            "gallery",
            "partnerships",
          ].map((k) => (
            <option key={k}>{k}</option>
          ))}
          {![
            "about",
            "contact",
            "programs",
            "projects",
            "donate",
            "get-involved",
            "request-assistance",
            "news",
            "events",
            "gallery",
            "partnerships",
          ].includes(key) && <option>{key}</option>}
        </select>
        <Input
          className="w-60"
          aria-label="New page name"
          placeholder="New page name"
          value={custom}
          onChange={(e) => setCustom(e.target.value)}
        />
        <Button
          variant="outline"
          onClick={() => {
            const k = slugify(custom);
            if (k) {
              setKey(k);
              setCustom("");
            }
          }}
        >
          Create page
        </Button>
        <Button asChild variant="outline">
          <Link to="/pages/$slug" params={{ slug: key }}>
            View page
          </Link>
        </Button>
      </div>
      <PageBuilder key={key} pageKey={key} title={`Website content: ${key}`} />
    </div>
  );
}
