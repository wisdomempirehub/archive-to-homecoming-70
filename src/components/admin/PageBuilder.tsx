import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowDown, ArrowUp, Eye, EyeOff, Plus, Save, Trash2, History, Globe } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { ImageUpload } from "./ImageUpload";
import { ManagedSections } from "@/components/site/ManagedSections";
import {
  asJson,
  documentFrom,
  documentSchema,
  newSection,
  sectionKinds,
  type SiteDocument,
  type Section,
} from "@/lib/cms";
import { settingsQuery, projectsQuery } from "@/lib/site";
import { campaignsQuery } from "@/lib/donations";
import { RevisionHistory } from "./RevisionHistory";
const selectClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export function PageBuilder({
  pageKey,
  title,
  module = "content",
}: {
  pageKey: string;
  title: string;
  module?: string;
}) {
  const qc = useQueryClient();
  const settings = useQuery(settingsQuery);
  const projects = useQuery(projectsQuery);
  const campaigns = useQuery(campaignsQuery);
  const q = useQuery({
    queryKey: ["admin", "page", pageKey],
    queryFn: async () => {
      const r = await supabase.from("cms_pages").select("*").eq("page_key", pageKey).maybeSingle();
      if (r.error) throw r.error;
      return r.data;
    },
  });
  const [doc, setDoc] = useState<SiteDocument>({ sections: [] });
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState(false);
  const [history, setHistory] = useState(false);
  const [seo, setSeo] = useState({ title: "", description: "" });
  const [kind, setKind] = useState<Section["type"]>("text");
  useEffect(() => {
    if (!q.isSuccess) return;
    if (q.data) {
      setDoc(documentFrom(q.data.draft));
      setSeo({ title: q.data.seo_title, description: q.data.seo_description });
    } else if (pageKey === "home" && settings.data) {
      const s = newSection("hero");
      s.heading = settings.data.hero_title ?? "";
      s.description = settings.data.hero_subtitle ?? "";
      s.image = settings.data.hero_image_url ?? "";
      s.button = "Support our work";
      s.href = "/donate";
      const intro = newSection("text");
      intro.heading = settings.data.motto ?? "";
      intro.description = settings.data.about_intro ?? "";
      const programmes = newSection("programs");
      programmes.heading = "Our programmes";
      programmes.background = "soft";
      const projects = newSection("projects");
      projects.heading = "Projects";
      const news = newSection("news");
      news.heading = "Latest news";
      news.background = "soft";
      setDoc({ sections: [s, intro, programmes, projects, news] });
    } else setDoc({ sections: [] });
  }, [q.data, q.isSuccess, pageKey, settings.data]);
  const save = useMutation({
    mutationFn: async (action: "draft" | "publish" | "unpublish") => {
      const validated = documentSchema.parse(doc);
      if (
        action === "publish" &&
        validated.sections.some(
          (s) =>
            (s.type === "impact" || s.type === "testimonials") && s.items.some((i) => !i.verified),
        )
      )
        throw new Error("Verify impact records and testimonial consent before publication.");
      const payload = {
        page_key: pageKey,
        title,
        module,
        draft: asJson(validated),
        seo_title: seo.title,
        seo_description: seo.description,
        ...(action === "publish"
          ? {
              live: asJson(validated),
              published: true,
              live_seo_title: seo.title,
              live_seo_description: seo.description,
            }
          : action === "unpublish"
            ? { published: false }
            : {}),
      };
      const r = await supabase.from("cms_pages").upsert(payload, { onConflict: "page_key" });
      if (r.error) throw r.error;
    },
    onSuccess: () => {
      toast.success("Page saved");
      qc.invalidateQueries({ queryKey: ["admin", "page", pageKey] });
      qc.invalidateQueries({ queryKey: ["cms"] });
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const current = doc.sections.find((s) => s.id === selected) ?? doc.sections[0];
  const update = (p: Partial<Section>) =>
    setDoc((d) => ({
      sections: d.sections.map((s) => (s.id === current?.id ? { ...s, ...p } : s)),
    }));
  const move = (id: string, dir: number) =>
    setDoc((d) => {
      const rows = [...d.sections];
      const i = rows.findIndex((s) => s.id === id);
      const a = rows[i];
      const b = rows[i + dir];
      if (a && b) {
        rows[i] = b;
        rows[i + dir] = a;
      }
      return { sections: rows };
    });
  if (q.isPending) return <p>Loading page…</p>;
  if (q.isError) return <p role="alert">Page could not be loaded.</p>;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase text-secondary">Publishing workspace</p>
          <h1 className="mt-1 text-3xl font-bold text-navy">{title}</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {q.data?.published
              ? "Published · changes stay in draft until published"
              : "Draft · not visible on the website"}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="outline" onClick={() => setPreview(!preview)}>
            <Eye />
            Preview
          </Button>
          <Button variant="outline" onClick={() => setHistory(!history)}>
            <History />
            Versions
          </Button>
          <Button variant="outline" disabled={save.isPending} onClick={() => save.mutate("draft")}>
            <Save />
            Save draft
          </Button>
          <Button disabled={save.isPending} onClick={() => save.mutate("publish")}>
            <Globe />
            Publish
          </Button>
          {q.data?.published && (
            <Button
              variant="outline"
              onClick={() => confirm("Unpublish this page?") && save.mutate("unpublish")}
            >
              <EyeOff />
              Unpublish
            </Button>
          )}
        </div>
      </div>
      {history && q.data && (
        <RevisionHistory
          table="cms_pages"
          recordId={q.data.id}
          onRestore={(snapshot) => {
            setDoc(documentFrom(snapshot["draft"]));
            setHistory(false);
            toast.success(
              "Previous version loaded into the editor; save draft or publish to apply.",
            );
          }}
        />
      )}
      <div className="mt-8 grid gap-6 xl:grid-cols-[230px_minmax(0,1fr)]">
        <aside className="space-y-3">
          <div className="flex gap-2">
            <select
              aria-label="New section type"
              className={selectClass}
              value={kind}
              onChange={(e) => setKind(e.target.value as Section["type"])}
            >
              {sectionKinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
            <Button
              size="icon"
              aria-label="Add section"
              onClick={() => {
                const s = newSection(kind);
                setDoc((d) => ({ sections: [...d.sections, s] }));
                setSelected(s.id);
              }}
            >
              <Plus />
            </Button>
          </div>
          <ol className="divide-y rounded-lg border bg-card">
            {doc.sections.map((s, i) => (
              <li key={s.id} className="p-3">
                <Button
                  variant={current?.id === s.id ? "secondary" : "ghost"}
                  className="h-auto w-full justify-start whitespace-normal text-left"
                  onClick={() => setSelected(s.id)}
                >
                  {i + 1}. {s.heading || s.type}
                  {s.hidden ? " · hidden" : ""}
                </Button>
                <div className="mt-2 flex">
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Move up"
                    aria-label="Move up"
                    disabled={i === 0}
                    onClick={() => move(s.id, -1)}
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Move down"
                    aria-label="Move down"
                    disabled={i === doc.sections.length - 1}
                    onClick={() => move(s.id, 1)}
                  >
                    <ArrowDown />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    title="Remove section"
                    aria-label="Remove section"
                    onClick={() =>
                      confirm("Remove this section from the draft?") &&
                      setDoc((d) => ({ sections: d.sections.filter((x) => x.id !== s.id) }))
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </aside>
        <div className="min-w-0 space-y-5">
          {current && (
            <section className="space-y-4 border-b pb-6">
              <div className="flex items-center justify-between">
                <h2 className="text-xl font-bold capitalize">{current.type}</h2>
                <label className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={!current.hidden}
                    onChange={(e) => update({ hidden: !e.target.checked })}
                  />
                  Visible
                </label>
              </div>
              <Label>
                Heading
                <Input
                  aria-label="Section heading"
                  value={current.heading}
                  onChange={(e) => update({ heading: e.target.value })}
                />
              </Label>
              <Label>
                Description
                <Textarea
                  aria-label="Section description"
                  rows={4}
                  value={current.description}
                  onChange={(e) => update({ description: e.target.value })}
                />
              </Label>
              <div className="grid gap-4 sm:grid-cols-2">
                <Label>
                  Button label
                  <Input
                    value={current.button}
                    onChange={(e) => update({ button: e.target.value })}
                  />
                </Label>
                <Label>
                  Button link
                  <Input value={current.href} onChange={(e) => update({ href: e.target.value })} />
                </Label>
              </div>
              <Label>
                Background
                <select
                  className={selectClass}
                  value={current.background}
                  onChange={(e) => update({ background: e.target.value as Section["background"] })}
                >
                  <option value="plain">White</option>
                  <option value="soft">Soft</option>
                  <option value="brand">Brand</option>
                  <option value="accent">Accent</option>
                </select>
              </Label>
              {["hero", "text"].includes(current.type) && (
                <>
                  <ImageUpload value={current.image} onChange={(v) => update({ image: v ?? "" })} />
                  <Label>
                    Image description
                    <Input
                      value={current.imageAlt}
                      onChange={(e) => update({ imageAlt: e.target.value })}
                    />
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Use only approved images with recorded consent and safeguarding review.
                  </p>
                </>
              )}
              {["projects", "campaigns"].includes(current.type) && (
                <fieldset className="space-y-2">
                  <legend className="font-semibold">Featured {current.type}</legend>
                  {(current.type === "projects" ? projects.data : campaigns.data)?.map((p) => (
                    <label key={p.id} className="flex gap-2 text-sm">
                      <input
                        type="checkbox"
                        checked={current.selectedIds.includes(p.id)}
                        onChange={(e) =>
                          update({
                            selectedIds: e.target.checked
                              ? [...current.selectedIds, p.id]
                              : current.selectedIds.filter((id) => id !== p.id),
                          })
                        }
                      />
                      {p.title}
                    </label>
                  ))}
                </fieldset>
              )}
              {["hero", "impact", "testimonials", "reports"].includes(current.type) && (
                <div className="space-y-4">
                  {current.items.map((item, i) => (
                    <div key={i} className="space-y-3 border-t pt-4">
                      <Input
                        aria-label="Item heading"
                        placeholder={
                          current.type === "impact"
                            ? "Verified counter value"
                            : "Heading / attribution"
                        }
                        value={item.heading}
                        onChange={(e) =>
                          update({
                            items: current.items.map((v, n) =>
                              n === i ? { ...v, heading: e.target.value } : v,
                            ),
                          })
                        }
                      />
                      <Textarea
                        aria-label="Item description"
                        value={item.description}
                        onChange={(e) =>
                          update({
                            items: current.items.map((v, n) =>
                              n === i ? { ...v, description: e.target.value } : v,
                            ),
                          })
                        }
                      />
                      {current.type === "hero" || current.type === "reports" ? (
                        <>
                          <ImageUpload
                            value={item.image}
                            onChange={(v) =>
                              update({
                                items: current.items.map((x, n) =>
                                  n === i ? { ...x, image: v ?? "" } : x,
                                ),
                              })
                            }
                          />
                          <Input
                            placeholder="Secure destination link"
                            value={item.href}
                            onChange={(e) =>
                              update({
                                items: current.items.map((x, n) =>
                                  n === i ? { ...x, href: e.target.value } : x,
                                ),
                              })
                            }
                          />
                        </>
                      ) : (
                        <label className="flex gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={item.verified}
                            onChange={(e) =>
                              update({
                                items: current.items.map((v, n) =>
                                  n === i ? { ...v, verified: e.target.checked } : v,
                                ),
                              })
                            }
                          />
                          {current.type === "impact"
                            ? "Verified against approved impact records"
                            : "Testimonial is real and consent is recorded"}
                        </label>
                      )}
                      <Button
                        variant="ghost"
                        onClick={() => update({ items: current.items.filter((_, n) => n !== i) })}
                      >
                        <Trash2 />
                        Remove item
                      </Button>
                    </div>
                  ))}
                  <Button
                    variant="outline"
                    onClick={() =>
                      update({
                        items: [
                          ...current.items,
                          { heading: "", description: "", image: "", href: "", verified: false },
                        ],
                      })
                    }
                  >
                    <Plus />
                    Add{" "}
                    {current.type === "hero"
                      ? "slide"
                      : current.type === "reports"
                        ? "publication"
                        : "item"}
                  </Button>
                </div>
              )}
            </section>
          )}
          <section className="space-y-3">
            <h2 className="font-semibold">Search appearance</h2>
            <Label>
              SEO title
              <Input
                value={seo.title}
                maxLength={120}
                onChange={(e) => setSeo({ ...seo, title: e.target.value })}
              />
            </Label>
            <Label>
              SEO description
              <Textarea
                value={seo.description}
                maxLength={300}
                onChange={(e) => setSeo({ ...seo, description: e.target.value })}
              />
            </Label>
          </section>
        </div>
      </div>
      {preview && (
        <section className="mt-8 overflow-hidden rounded-lg border">
          <div className="border-b bg-soft p-3 text-sm font-semibold">Live draft preview</div>
          <ManagedSections document={doc} />
        </section>
      )}
    </div>
  );
}
