import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, ArrowUp, ArrowDown, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { navigationSchema, asJson, type MenuItem } from "@/lib/cms";
import { NAV } from "@/components/site/SiteHeader";
export function NavigationManager() {
  const qc = useQueryClient();
  const [items, setItems] = useState<MenuItem[]>([]);
  const q = useQuery({
    queryKey: ["admin", "navigation"],
    queryFn: async () => {
      const r = await supabase
        .from("cms_pages")
        .select("*")
        .eq("page_key", "navigation")
        .maybeSingle();
      if (r.error) throw r.error;
      return r.data;
    },
  });
  useEffect(() => {
    if (q.isSuccess) {
      const d = q.data?.draft as { items?: unknown } | undefined;
      const p = navigationSchema.safeParse(d?.items);
      setItems(
        p.success
          ? p.data
          : NAV.map((n) => ({ id: n.to, label: n.label, href: n.to, parent: "", hidden: false })),
      );
    }
  }, [q.data, q.isSuccess]);
  const save = useMutation({
    mutationFn: async () => {
      const data = navigationSchema.parse(items);
      if (data.some((i) => i.parent && !data.some((p) => p.id === i.parent && !p.parent)))
        throw new Error("Dropdown parent must be a top-level menu item.");
      const r = await supabase.from("cms_pages").upsert(
        {
          page_key: "navigation",
          title: "Website navigation",
          module: "navigation",
          draft: asJson({ items: data }),
          live: asJson({ items: data }),
          published: true,
        },
        { onConflict: "page_key" },
      );
      if (r.error) throw r.error;
    },
    onSuccess: () => {
      toast.success("Navigation published");
      qc.invalidateQueries({ queryKey: ["cms"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const change = (id: string, p: Partial<MenuItem>) =>
    setItems(items.map((i) => (i.id === id ? { ...i, ...p } : i)));
  const move = (index: number, dir: number) => {
    const a = [...items];
    const x = a[index];
    const y = a[index + dir];
    if (x && y) {
      a[index] = y;
      a[index + dir] = x;
      setItems(a);
    }
  };
  return (
    <div>
      <div className="flex flex-wrap justify-between gap-4">
        <h1 className="text-3xl font-bold text-navy">Website navigation</h1>
        <Button disabled={save.isPending} onClick={() => save.mutate()}>
          Publish navigation
        </Button>
      </div>
      <div className="mt-6 space-y-4">
        {items.map((i, n) => (
          <div
            key={i.id}
            className="grid gap-3 rounded-lg border bg-card p-4 md:grid-cols-[1fr_1.5fr_1fr_auto]"
          >
            <Input
              aria-label="Menu label"
              value={i.label}
              onChange={(e) => change(i.id, { label: e.target.value })}
            />
            <Input
              aria-label="Menu link"
              value={i.href}
              onChange={(e) => change(i.id, { href: e.target.value })}
            />
            <select
              aria-label="Dropdown parent"
              className="rounded-md border bg-background p-2 text-sm"
              value={i.parent}
              onChange={(e) => change(i.id, { parent: e.target.value })}
            >
              <option value="">Top-level item</option>
              {items
                .filter((p) => p.id !== i.id && !p.parent)
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
            </select>
            <div className="flex items-center gap-1">
              <label className="flex items-center gap-1 text-xs">
                <input
                  type="checkbox"
                  checked={!i.hidden}
                  onChange={(e) => change(i.id, { hidden: !e.target.checked })}
                />
                Visible
              </label>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move menu item up"
                disabled={n === 0}
                onClick={() => move(n, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Move menu item down"
                disabled={n === items.length - 1}
                onClick={() => move(n, 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                variant="ghost"
                size="icon"
                aria-label="Delete menu item"
                onClick={() => {
                  if (confirm("Remove this menu item and its dropdown children?"))
                    setItems(items.filter((x) => x.id !== i.id && x.parent !== i.id));
                }}
              >
                <Trash2 />
              </Button>
            </div>
          </div>
        ))}
      </div>
      <Button
        variant="outline"
        className="mt-5"
        onClick={() =>
          setItems([
            ...items,
            { id: crypto.randomUUID(), label: "", href: "", parent: "", hidden: false },
          ])
        }
      >
        <Plus />
        Add menu item
      </Button>
    </div>
  );
}
