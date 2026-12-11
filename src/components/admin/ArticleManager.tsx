import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type { JSONContent } from "@tiptap/react";
import { Plus, Pencil, Trash2, EyeOff, Eye, Star, Search, Clock } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { slugify, type Post } from "@/lib/site";
import {
  ARTICLE_CATEGORIES,
  articleStatus,
  publicationDate,
  localDate,
  plainDocument,
  documentText,
  type ArticleStatus,
} from "@/lib/articles";
import { collectionItems } from "@/lib/programmes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogCancel,
  AlertDialogAction,
} from "@/components/ui/alert-dialog";
import { ImageUpload } from "./ImageUpload";
import { CollectionEditor } from "./CollectionEditor";
import { RichTextEditor } from "./RichTextEditor";
import { ArticleContent } from "@/components/site/ArticleContent";
import { RevisionHistory } from "./RevisionHistory";
import { saveRecordDraft, readRecordDraft, clearRecordDraft } from "@/lib/content-drafts";

type Draft = Omit<Partial<Post>, "content"> & {
  content: JSONContent;
  date: string;
  tagText: string;
};
const selectClass = "h-10 w-full rounded-md border bg-background px-3 text-sm";
export function ArticleManager() {
  const qc = useQueryClient();
  const list = useQuery({
    queryKey: ["admin", "posts"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("posts")
        .select("*")
        .order("updated_at", { ascending: false });
      if (error) throw error;
      return data;
    },
    refetchInterval: 60_000,
  });
  const [editing, setEditing] = useState<Draft | null>(null);
  const [versions, setVersions] = useState(false);
  const [deleting, setDeleting] = useState<Post | null>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [category, setCategory] = useState("all");
  const [preview, setPreview] = useState(false);
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "posts"] });
    qc.invalidateQueries({ queryKey: ["posts"] });
    qc.invalidateQueries({ queryKey: ["programs", "detail"] });
  };
  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setEditing((old) => (old ? { ...old, [key]: value } : old));
  const open = (post?: Post) => {
    setPreview(false);
    setVersions(false);
    setEditing({
      ...post,
      title: post?.title ?? "",
      slug: post?.slug ?? "",
      category: post?.category ?? ARTICLE_CATEGORIES[0],
      author: post?.author ?? "",
      excerpt: post?.excerpt ?? "",
      status: post ? articleStatus(post) : "draft",
      featured: post?.featured ?? false,
      content: post?.content ? (post.content as JSONContent) : plainDocument(post?.body ?? ""),
      gallery: post?.gallery ?? [],
      related_article_ids: post?.related_article_ids ?? [],
      date: localDate(post?.published_at ?? null),
      tagText: post?.tags.join(", ") ?? "",
    });
  };
  const save = useMutation({
    mutationFn: async (draft: Draft) => {
      if (!draft.title?.trim()) throw new Error("Title is required.");
      const state = draft.status as ArticleStatus;
      const payload = {
        title: draft.title.trim(),
        slug: slugify(draft.slug || draft.title),
        category: draft.category ?? "",
        author: draft.author ?? "",
        excerpt: draft.excerpt ?? "",
        cover_url: draft.cover_url ?? null,
        body: documentText(draft.content),
        content: draft.content as Post["content"],
        status: state,
        published: state !== "draft",
        published_at: publicationDate(state, draft.date),
        featured: draft.featured ?? false,
        tags: [
          ...new Set(
            draft.tagText
              .split(",")
              .map((t) => t.trim())
              .filter(Boolean),
          ),
        ],
        seo_title: draft.seo_title ?? "",
        seo_description: draft.seo_description ?? "",
        gallery: draft.gallery ?? [],
        related_article_ids: (draft.related_article_ids ?? []).filter((id) => id !== draft.id),
      };
      const result = draft.id
        ? await supabase.from("posts").update(payload).eq("id", draft.id)
        : await supabase.from("posts").insert(payload);
      if (result.error)
        throw new Error(
          result.error.code === "23505" ? "That slug is already in use." : result.error.message,
        );
      if (draft.id) await clearRecordDraft("posts", draft.id);
    },
    onSuccess: () => {
      toast.success("Article saved");
      setEditing(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const change = useMutation({
    mutationFn: async ({ post, patch }: { post: Post; patch: Partial<Post> }) => {
      const { error } = await supabase.from("posts").update(patch).eq("id", post.id);
      if (error) throw error;
    },
    onSuccess: invalidate,
    onError: (e: Error) => toast.error(e.message),
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("posts").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      setDeleting(null);
      invalidate();
      toast.success("Article deleted");
    },
    onError: (e: Error) => toast.error(e.message),
  });
  const items = (list.data ?? []).filter(
    (p) =>
      (status === "all" || articleStatus(p) === status) &&
      (category === "all" || p.category === category) &&
      `${p.title} ${p.author} ${p.tags.join(" ")}`.toLowerCase().includes(search.toLowerCase()),
  );
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="eyebrow">Publishing workspace</p>
          <h1 className="mt-2 text-3xl font-extrabold text-navy">News, blog & stories</h1>
        </div>
        <Button onClick={() => open()}>
          <Plus /> New article
        </Button>
      </div>
      <div className="my-7 flex flex-wrap gap-5 border-y py-5">
        {["draft", "scheduled", "published"].map((s) => (
          <div key={s} className="min-w-24">
            <p className="text-2xl font-bold text-navy">
              {(list.data ?? []).filter((p) => articleStatus(p) === s).length}
            </p>
            <p className="text-sm capitalize text-muted-foreground">{s}</p>
          </div>
        ))}
      </div>
      <div className="mb-5 grid gap-3 sm:grid-cols-[1fr_180px_220px]">
        <div className="relative">
          <Search className="absolute left-3 top-3 size-4 text-muted-foreground" />
          <Input
            aria-label="Search articles"
            placeholder="Search articles, authors or tags"
            className="pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <select
          aria-label="Filter status"
          className={selectClass}
          value={status}
          onChange={(e) => setStatus(e.target.value)}
        >
          <option value="all">All statuses</option>
          <option value="draft">Drafts</option>
          <option value="scheduled">Scheduled</option>
          <option value="published">Published</option>
        </select>
        <select
          aria-label="Filter category"
          className={selectClass}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="all">All categories</option>
          {ARTICLE_CATEGORIES.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
      </div>
      <div className="overflow-hidden rounded-lg border bg-card">
        {list.isPending ? (
          <p className="p-8" aria-busy="true">
            Loading articles…
          </p>
        ) : list.isError ? (
          <p className="p-8 text-destructive">
            Could not load articles.{" "}
            <Button variant="outline" onClick={() => list.refetch()}>
              Retry
            </Button>
          </p>
        ) : !items.length ? (
          <p className="p-10 text-center text-muted-foreground">No articles found.</p>
        ) : (
          <ul className="divide-y">
            {items.map((p) => {
              const state = articleStatus(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-3 p-4">
                  {p.cover_url && (
                    <img src={p.cover_url} alt="" className="h-14 w-20 rounded-md object-cover" />
                  )}
                  <div className="min-w-0 flex-1 basis-40">
                    <p className="break-words font-bold text-navy">{p.title}</p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {p.category}
                      {p.author && ` · ${p.author}`}
                    </p>
                    <p className="mt-1 flex items-center gap-1 text-xs capitalize text-emerald">
                      {state === "scheduled" && <Clock className="size-3" />}
                      {state}
                      {p.published_at && ` · ${new Date(p.published_at).toLocaleString()}`}
                    </p>
                  </div>
                  <div className="flex shrink-0 gap-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      title={p.featured ? "Unfeature" : "Feature"}
                      aria-label={p.featured ? "Unfeature" : "Feature"}
                      disabled={change.isPending}
                      onClick={() => change.mutate({ post: p, patch: { featured: !p.featured } })}
                    >
                      <Star className={p.featured ? "fill-gold text-gold" : ""} />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      title={state === "draft" ? "Publish now" : "Unpublish"}
                      aria-label={state === "draft" ? "Publish now" : "Unpublish"}
                      disabled={change.isPending}
                      onClick={() =>
                        change.mutate({
                          post: p,
                          patch: {
                            status: state === "draft" ? "published" : "draft",
                            published: state === "draft",
                            ...(state === "draft"
                              ? { published_at: new Date().toISOString() }
                              : {}),
                          },
                        })
                      }
                    >
                      {state === "draft" ? <Eye /> : <EyeOff />}
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Edit article"
                      onClick={async () => {
                        try {
                          const d = await readRecordDraft("posts", p.id);
                          open(p);
                          if (d) setEditing(d as Draft);
                        } catch {
                          toast.error("Cannot load draft");
                        }
                      }}
                    >
                      <Pencil />
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Delete article"
                      onClick={() => setDeleting(p)}
                    >
                      <Trash2 className="text-destructive" />
                    </Button>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <Dialog
        open={!!editing}
        onOpenChange={(o) => {
          if (!o) setEditing(null);
        }}
      >
        <DialogContent className="max-h-[92vh] w-[calc(100%-1rem)] overflow-y-auto sm:max-w-5xl">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit article" : "New article"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              id="article-form"
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
              className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]"
            >
              <div className="min-w-0 space-y-5">
                <div>
                  <Label htmlFor="article-title">Title</Label>
                  <Input
                    id="article-title"
                    required
                    maxLength={200}
                    value={editing.title}
                    onChange={(e) => set("title", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="article-slug">Slug</Label>
                  <Input
                    id="article-slug"
                    maxLength={80}
                    placeholder={slugify(editing.title ?? "")}
                    value={editing.slug}
                    onChange={(e) => set("slug", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="article-excerpt">Excerpt</Label>
                  <Textarea
                    id="article-excerpt"
                    rows={3}
                    maxLength={1000}
                    value={editing.excerpt}
                    onChange={(e) => set("excerpt", e.target.value)}
                  />
                </div>
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <Label>Rich-text content</Label>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setPreview(!preview)}
                    >
                      <Eye />
                      {preview ? "Edit content" : "Preview"}
                    </Button>
                  </div>
                  {preview ? (
                    <ArticleContent
                      content={editing.content}
                      body={documentText(editing.content)}
                    />
                  ) : (
                    <RichTextEditor value={editing.content} onChange={(v) => set("content", v)} />
                  )}
                </div>
                <div>
                  <Label>Image gallery</Label>
                  <CollectionEditor
                    label="Gallery image"
                    value={collectionItems(editing.gallery)}
                    onChange={(v) => set("gallery", v)}
                    columns={[
                      { key: "url", label: "Image", type: "image" },
                      { key: "alt", label: "Image description" },
                      { key: "caption", label: "Caption" },
                    ]}
                  />
                </div>
              </div>
              <aside className="min-w-0 space-y-5 border-t pt-5 lg:border-l lg:border-t-0 lg:pl-6 lg:pt-0">
                <div>
                  <Label htmlFor="article-status">Status</Label>
                  <select
                    id="article-status"
                    className={selectClass}
                    value={editing.status}
                    onChange={(e) => set("status", e.target.value)}
                  >
                    <option value="draft">Draft</option>
                    <option value="published">Published</option>
                    <option value="scheduled">Scheduled</option>
                  </select>
                </div>
                <div>
                  <Label htmlFor="article-date">Publication date</Label>
                  <Input
                    id="article-date"
                    type="datetime-local"
                    required={editing.status === "scheduled"}
                    value={editing.date}
                    onChange={(e) => set("date", e.target.value)}
                  />
                  <p className="mt-1 text-xs text-muted-foreground">
                    Your local time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}.
                    Scheduled articles remain private until this time.
                  </p>
                </div>
                <div>
                  <Label htmlFor="article-category">Category</Label>
                  <select
                    id="article-category"
                    className={selectClass}
                    value={editing.category}
                    onChange={(e) => set("category", e.target.value)}
                  >
                    {ARTICLE_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <Label htmlFor="article-author">Author</Label>
                  <Input
                    id="article-author"
                    value={editing.author}
                    maxLength={160}
                    onChange={(e) => set("author", e.target.value)}
                  />
                </div>
                <div>
                  <Label>Featured image</Label>
                  <ImageUpload
                    compact
                    label="Featured image"
                    value={editing.cover_url ?? null}
                    onChange={(v) => set("cover_url", v)}
                  />
                </div>
                <div className="flex items-center gap-3">
                  <Switch
                    id="article-featured"
                    checked={!!editing.featured}
                    onCheckedChange={(v) => set("featured", v)}
                  />
                  <Label htmlFor="article-featured">Featured article</Label>
                </div>
                <div>
                  <Label htmlFor="article-tags">Tags</Label>
                  <Input
                    id="article-tags"
                    value={editing.tagText}
                    placeholder="Separate with commas"
                    onChange={(e) => set("tagText", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="article-seo-title">SEO title</Label>
                  <Input
                    id="article-seo-title"
                    value={editing.seo_title ?? ""}
                    maxLength={160}
                    onChange={(e) => set("seo_title", e.target.value)}
                  />
                </div>
                <div>
                  <Label htmlFor="article-seo-description">SEO description</Label>
                  <Textarea
                    id="article-seo-description"
                    rows={3}
                    maxLength={320}
                    value={editing.seo_description ?? ""}
                    onChange={(e) => set("seo_description", e.target.value)}
                  />
                </div>
                <div>
                  <Label>Related articles</Label>
                  <div className="mt-2 max-h-48 space-y-3 overflow-y-auto">
                    {(list.data ?? [])
                      .filter((p) => p.id !== editing.id)
                      .map((p) => (
                        <label key={p.id} className="flex items-start gap-2 text-sm">
                          <input
                            type="checkbox"
                            checked={editing.related_article_ids?.includes(p.id)}
                            onChange={(e) =>
                              set(
                                "related_article_ids",
                                e.target.checked
                                  ? [...(editing.related_article_ids ?? []), p.id]
                                  : (editing.related_article_ids ?? []).filter((id) => id !== p.id),
                              )
                            }
                          />
                          <span>{p.title}</span>
                        </label>
                      ))}
                  </div>
                </div>
              </aside>
            </form>
          )}
          {editing?.id && (
            <>
              <Button type="button" variant="outline" onClick={() => setVersions(!versions)}>
                Previous versions
              </Button>
              {versions && (
                <RevisionHistory
                  table="posts"
                  recordId={editing.id}
                  onRestore={(snapshot) => open(snapshot as Post)}
                />
              )}
            </>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button
              variant="outline"
              disabled={save.isPending}
              onClick={async () => {
                if (!editing) return;
                if (!editing.id) {
                  save.mutate({ ...editing, status: "draft" });
                  return;
                }
                try {
                  await saveRecordDraft("posts", editing.id, editing);
                  toast.success("Draft saved; published article unchanged");
                  setEditing(null);
                } catch {
                  toast.error("Cannot save draft");
                }
              }}
            >
              Save draft
            </Button>
            <Button form="article-form" type="submit" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save article"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <AlertDialog
        open={!!deleting}
        onOpenChange={(o) => {
          if (!o) setDeleting(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete “{deleting?.title}”?</AlertDialogTitle>
            <AlertDialogDescription>
              This cannot be undone. Unpublish to keep a private copy instead.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction
              disabled={remove.isPending}
              onClick={() => {
                if (deleting) remove.mutate(deleting.id);
              }}
            >
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
