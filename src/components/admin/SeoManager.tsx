import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";
export function SeoManager() {
  const [key, setKey] = useState("home");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [busy, setBusy] = useState(false);
  const q = useQuery({
    queryKey: ["admin", "seo", key],
    queryFn: async () => {
      const r = await supabase.from("cms_pages").select("*").eq("page_key", key).maybeSingle();
      if (r.error) throw r.error;
      return r.data;
    },
  });
  useEffect(() => {
    setTitle(q.data?.seo_title ?? "");
    setDescription(q.data?.seo_description ?? "");
  }, [q.data, key]);
  return (
    <div>
      <h1 className="text-3xl font-bold text-navy">SEO Management</h1>
      <form
        className="mt-6 max-w-2xl space-y-5"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            const r = await supabase.rpc("update_page_seo", {
              _key: key,
              _title: title,
              _description: description,
            });
            if (r.error) throw r.error;
            toast.success("Search appearance published");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Could not save SEO");
          } finally {
            setBusy(false);
          }
        }}
      >
        <Label>
          Page
          <select
            aria-label="SEO page"
            className="mt-2 block w-full rounded-md border bg-background p-3"
            value={key}
            onChange={(e) => setKey(e.target.value)}
          >
            {[
              "home",
              "about",
              "programs",
              "projects",
              "donate",
              "news",
              "events",
              "gallery",
              "partnerships",
              "get-involved",
              "request-assistance",
              "contact",
            ].map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </Label>
        <Label>
          SEO title
          <Input value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} />
        </Label>
        <Label>
          SEO description
          <Textarea
            value={description}
            maxLength={300}
            onChange={(e) => setDescription(e.target.value)}
          />
        </Label>
        <Button disabled={busy || q.isPending}>Publish SEO settings</Button>
      </form>
    </div>
  );
}
