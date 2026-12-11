import { createFileRoute } from "@tanstack/react-router";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowUp,
  Loader2,
  Pencil,
  Plus,
  Star,
  Trash2,
  Upload,
  ShieldCheck,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useRoles } from "@/lib/roles";
import { canManage } from "@/lib/admin-permissions";
import { slugify } from "@/lib/site";
import {
  albumSchema,
  mediaDetailsSchema,
  mediaCanPublish,
  GALLERY_CATEGORIES,
} from "@/lib/gallery-rules";
import { uploadGalleryFile, GALLERY_ACCEPT } from "@/lib/gallery-upload";
import type { GalleryAlbum, GalleryItem } from "@/lib/gallery";

export const Route = createFileRoute("/_authenticated/admin/gallery")({
  head: () => ({
    meta: [
      { title: "Media gallery — SHF Administration" },
      {
        name: "description",
        content: "Upload, review consent and publish foundation photographs and videos.",
      },
      { property: "og:title", content: "Media gallery — SHF Administration" },
      { property: "og:description", content: "Album and media management." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
  component: GalleryAdmin,
});

const select = "h-9 w-full rounded-md border border-input bg-background px-3 text-sm";
type AlbumDraft = Partial<GalleryAlbum>;

function GalleryAdmin() {
  const roles = useRoles();
  if (roles.isLoading) return <p className="text-muted-foreground">Loading…</p>;
  if (!canManage(roles.data?.roles ?? [], "gallery"))
    return <p className="text-muted-foreground">Access is not approved.</p>;
  return <Manager />;
}

function Manager() {
  const qc = useQueryClient();
  const albums = useQuery({
    queryKey: ["admin", "gallery_albums"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_albums")
        .select("*")
        .order("sort_order")
        .order("title");
      if (error) throw error;
      return data;
    },
  });
  const links = useQuery({
    queryKey: ["admin", "gallery-links"],
    queryFn: async () => {
      const [p, e] = await Promise.all([
        supabase.from("projects").select("id,title").order("title"),
        supabase.from("events").select("id,title").order("starts_at", { ascending: false }),
      ]);
      if (p.error) throw p.error;
      if (e.error) throw e.error;
      return { projects: p.data, events: e.data };
    },
  });
  const [albumId, setAlbumId] = useState<string | null>(null);
  const [editing, setEditing] = useState<AlbumDraft | null>(null);
  const current = albums.data?.find((a) => a.id === albumId) ?? albums.data?.[0];
  const invalidate = () => {
    qc.invalidateQueries({ queryKey: ["admin", "gallery_albums"] });
    qc.invalidateQueries({ queryKey: ["admin", "gallery_items"] });
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };

  const saveAlbum = useMutation({
    mutationFn: async (draft: AlbumDraft) => {
      const parsed = albumSchema.parse({
        title: draft.title ?? "",
        slug: slugify(draft.slug || draft.title || ""),
        description: draft.description ?? "",
        category: draft.category ?? "Community",
        project_id: draft.project_id ?? null,
        event_id: draft.event_id ?? null,
        sort_order: draft.sort_order ?? 0,
        published: !!draft.published,
      });
      const r = draft.id
        ? await supabase
            .from("gallery_albums")
            .update(parsed)
            .eq("id", draft.id)
            .select("id")
            .single()
        : await supabase.from("gallery_albums").insert(parsed).select("id").single();
      if (r.error)
        throw new Error(
          r.error.code === "23505" ? "That slug is already in use." : r.error.message,
        );
      return r.data.id;
    },
    onSuccess: (id) => {
      toast.success("Album saved");
      setEditing(null);
      setAlbumId(id);
      invalidate();
    },
    onError: (e: Error) =>
      toast.error(
        e instanceof Error && "issues" in e ? "Please check the album details." : e.message,
      ),
  });
  const deleteAlbum = useMutation({
    mutationFn: async (a: GalleryAlbum) => {
      const { data: items, error } = await supabase
        .from("gallery_items")
        .select("storage_path,thumbnail_path")
        .eq("album_id", a.id);
      if (error) throw error;
      const paths = (items ?? []).flatMap((i) => [i.storage_path, i.thumbnail_path]);
      if (paths.length) {
        const s = await supabase.storage.from("gallery").remove(paths);
        if (s.error) throw s.error;
      }
      const d1 = await supabase.from("gallery_items").delete().eq("album_id", a.id);
      if (d1.error) throw d1.error;
      const d2 = await supabase.from("gallery_albums").delete().eq("id", a.id);
      if (d2.error) throw d2.error;
    },
    onSuccess: () => {
      toast.success("Album and its media deleted");
      setAlbumId(null);
      invalidate();
    },
    onError: (e: Error) => toast.error(e.message),
  });

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-extrabold text-navy">Media gallery</h1>
          <p className="text-muted-foreground">
            Albums, photographs and videos. Everything stays private until consent and safeguarding
            are confirmed.
          </p>
        </div>
        <Button
          onClick={() =>
            setEditing({ category: "Community", sort_order: 0, published: false, description: "" })
          }
        >
          <Plus />
          New album
        </Button>
      </div>
      <p
        role="note"
        className="mt-5 flex gap-3 border-l-4 border-gold bg-gold/10 p-4 text-sm text-ink"
      >
        <ShieldCheck className="h-5 w-5 shrink-0 text-emerald" />
        Publish only with recorded consent. For children, written consent from a parent or guardian
        is required; for vulnerable beneficiaries, confirm the image protects their dignity,
        identity and location.
      </p>
      <div className="mt-8 grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <aside className="h-fit overflow-hidden rounded-lg border bg-card">
          {albums.isLoading ? (
            <p className="p-4 text-sm text-muted-foreground">Loading albums…</p>
          ) : !albums.data?.length ? (
            <p className="p-6 text-sm text-muted-foreground">Create an album to start uploading.</p>
          ) : (
            <ul className="divide-y">
              {albums.data.map((a) => (
                <li key={a.id}>
                  <button
                    type="button"
                    onClick={() => setAlbumId(a.id)}
                    className={`w-full p-4 text-left hover:bg-soft ${current?.id === a.id ? "bg-soft" : ""}`}
                  >
                    <p className="truncate font-semibold text-navy">{a.title}</p>
                    <p className="text-xs text-muted-foreground">
                      {a.published ? "Visible" : "Hidden"} · {a.category}
                      {a.project_id ? " · Project" : a.event_id ? " · Event" : ""}
                    </p>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </aside>
        {current ? (
          <AlbumMedia
            key={current.id}
            album={current}
            onEdit={() => setEditing(current)}
            onDelete={() =>
              confirm(`Delete “${current.title}” and all of its media? This cannot be undone.`) &&
              deleteAlbum.mutate(current)
            }
          />
        ) : (
          <div className="rounded-lg border border-dashed p-10 text-center text-muted-foreground">
            No album selected.
          </div>
        )}
      </div>
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{editing?.id ? "Edit album" : "New album"}</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              id="album-form"
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                saveAlbum.mutate(editing);
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="a-title">Album title</Label>
                <Input
                  id="a-title"
                  required
                  maxLength={160}
                  value={editing.title ?? ""}
                  onChange={(e) => setEditing({ ...editing, title: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-slug">URL slug</Label>
                <Input
                  id="a-slug"
                  maxLength={80}
                  placeholder={slugify(editing.title ?? "")}
                  value={editing.slug ?? ""}
                  onChange={(e) => setEditing({ ...editing, slug: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-desc">Description</Label>
                <Textarea
                  id="a-desc"
                  maxLength={2000}
                  value={editing.description ?? ""}
                  onChange={(e) => setEditing({ ...editing, description: e.target.value })}
                />
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label htmlFor="a-cat">Category</Label>
                  <select
                    id="a-cat"
                    className={select}
                    value={editing.category ?? "Community"}
                    onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                  >
                    {GALLERY_CATEGORIES.map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="a-order">Display order</Label>
                  <Input
                    id="a-order"
                    type="number"
                    value={editing.sort_order ?? 0}
                    onChange={(e) => setEditing({ ...editing, sort_order: Number(e.target.value) })}
                  />
                </div>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="a-link">Show on</Label>
                <select
                  id="a-link"
                  className={select}
                  value={
                    editing.project_id
                      ? `p:${editing.project_id}`
                      : editing.event_id
                        ? `e:${editing.event_id}`
                        : ""
                  }
                  onChange={(e) => {
                    const v = e.target.value;
                    setEditing({
                      ...editing,
                      project_id: v.startsWith("p:") ? v.slice(2) : null,
                      event_id: v.startsWith("e:") ? v.slice(2) : null,
                    });
                  }}
                >
                  <option value="">Gallery only</option>
                  <optgroup label="Project gallery">
                    {links.data?.projects.map((p) => (
                      <option key={p.id} value={`p:${p.id}`}>
                        {p.title}
                      </option>
                    ))}
                  </optgroup>
                  <optgroup label="Event gallery">
                    {links.data?.events.map((ev) => (
                      <option key={ev.id} value={`e:${ev.id}`}>
                        {ev.title}
                      </option>
                    ))}
                  </optgroup>
                </select>
                <p className="text-xs text-muted-foreground">
                  Linked albums are hidden automatically while their project or event is unpublished
                  or archived.
                </p>
              </div>
              <div className="flex items-center gap-3 rounded-lg bg-soft p-3">
                <Switch
                  id="a-pub"
                  checked={!!editing.published}
                  onCheckedChange={(v) => setEditing({ ...editing, published: v })}
                />
                <Label htmlFor="a-pub">Album visible on website</Label>
              </div>
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="album-form" disabled={saveAlbum.isPending}>
              {saveAlbum.isPending ? "Saving…" : "Save album"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function AlbumMedia({
  album,
  onEdit,
  onDelete,
}: {
  album: GalleryAlbum;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const qc = useQueryClient();
  const input = useRef<HTMLInputElement>(null);
  const [progress, setProgress] = useState<string | null>(null);
  const [editing, setEditing] = useState<GalleryItem | null>(null);
  const key = ["admin", "gallery_items", album.id];
  const items = useQuery({
    queryKey: key,
    queryFn: async () => {
      const { data, error } = await supabase
        .from("gallery_items")
        .select("*")
        .eq("album_id", album.id)
        .order("sort_order")
        .order("created_at");
      if (error) throw error;
      return data;
    },
  });
  const previews = useQuery({
    queryKey: [...key, "previews", items.data?.map((i) => i.id).join()],
    enabled: !!items.data?.length,
    staleTime: 240_000,
    refetchInterval: 240_000,
    queryFn: async () => {
      const { data, error } = await supabase.storage.from("gallery").createSignedUrls(
        items.data!.map((i) => i.thumbnail_path),
        300,
      );
      if (error) throw error;
      return new Map((data ?? []).map((d) => [d.path, d.signedUrl]));
    },
  });
  const refresh = () => {
    qc.invalidateQueries({ queryKey: key });
    qc.invalidateQueries({ queryKey: ["gallery"] });
  };
  const fail = (e: Error) => toast.error(e.message);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    let order = Math.max(-1, ...(items.data ?? []).map((i) => i.sort_order)) + 1;
    let done = 0;
    for (const [n, file] of Array.from(files).entries()) {
      setProgress(`Optimizing and uploading ${n + 1} of ${files.length}…`);
      try {
        const f = await uploadGalleryFile(file, album.id);
        const { error } = await supabase
          .from("gallery_items")
          .insert({ ...f, album_id: album.id, category: album.category, sort_order: order++ });
        if (error) {
          await supabase.storage.from("gallery").remove([f.storage_path, f.thumbnail_path]);
          throw error;
        }
        done++;
      } catch (e) {
        toast.error(`${file.name}: ${e instanceof Error ? e.message : "Upload failed"}`);
      }
    }
    setProgress(null);
    if (input.current) input.current.value = "";
    if (done)
      toast.success(`${done} uploaded as private drafts. Confirm consent before publishing.`);
    refresh();
  }
  const move = useMutation({
    mutationFn: async ({ index, dir }: { index: number; dir: -1 | 1 }) => {
      const list = [...(items.data ?? [])];
      const target = index + dir;
      if (target < 0 || target >= list.length) return;
      [list[index], list[target]] = [list[target]!, list[index]!];
      const results = await Promise.all(
        list.map((item, i) =>
          item.sort_order === i
            ? null
            : supabase.from("gallery_items").update({ sort_order: i }).eq("id", item.id),
        ),
      );
      const failed = results.find((r) => r?.error);
      if (failed?.error) throw failed.error;
    },
    onSuccess: refresh,
    onError: fail,
  });
  const feature = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("gallery_set_featured", { _item_id: id });
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Featured image set");
      refresh();
    },
    onError: fail,
  });
  const remove = useMutation({
    mutationFn: async (i: GalleryItem) => {
      const s = await supabase.storage.from("gallery").remove([i.storage_path, i.thumbnail_path]);
      if (s.error) throw s.error;
      const { error } = await supabase.from("gallery_items").delete().eq("id", i.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Media deleted");
      refresh();
    },
    onError: fail,
  });
  const toggle = useMutation({
    mutationFn: async (i: GalleryItem) => {
      if (!i.published && !mediaCanPublish(i))
        throw new Error(
          "Edit this item to confirm consent, safeguarding review and an image description first.",
        );
      const { error } = await supabase
        .from("gallery_items")
        .update({ published: !i.published })
        .eq("id", i.id);
      if (error) throw error;
    },
    onSuccess: refresh,
    onError: fail,
  });
  const save = useMutation({
    mutationFn: async (i: GalleryItem) => {
      const d = mediaDetailsSchema.parse({
        caption: i.caption,
        alt_text: i.alt_text,
        category: i.category,
        sort_order: i.sort_order,
        consent_confirmed: i.consent_confirmed,
        safeguarding_confirmed: i.safeguarding_confirmed,
        published: i.published,
      });
      const { error } = await supabase.from("gallery_items").update(d).eq("id", i.id);
      if (error) throw error;
    },
    onSuccess: () => {
      toast.success("Media saved");
      setEditing(null);
      refresh();
    },
    onError: (e: Error) =>
      toast.error(
        "issues" in e
          ? "Confirm consent, safeguarding review and an image description before publishing."
          : e.message,
      ),
  });

  return (
    <section className="min-w-0 rounded-lg border bg-card p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-xl font-bold text-navy">{album.title}</h2>
          <p className="text-sm text-muted-foreground">
            {album.published ? "Album visible" : "Album hidden"} · /gallery/{album.slug}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={onEdit}>
            <Pencil />
            Edit album
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Delete album"
            title="Delete album"
            onClick={onDelete}
          >
            <Trash2 className="text-destructive" />
          </Button>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap items-center gap-3 rounded-lg border border-dashed p-4">
        <input
          ref={input}
          type="file"
          multiple
          accept={GALLERY_ACCEPT}
          className="hidden"
          aria-label="Upload photographs or videos"
          onChange={(e) => upload(e.target.files)}
        />
        <Button type="button" onClick={() => input.current?.click()} disabled={!!progress}>
          {progress ? <Loader2 className="animate-spin" /> : <Upload />}Upload media
        </Button>
        <p className="text-sm text-muted-foreground">
          {progress ??
            "Photographs (JPG, PNG, WebP, up to 20MB) are resized and compressed automatically. Videos: MP4 or WebM, up to 50MB."}
        </p>
      </div>
      {items.isLoading ? (
        <p className="mt-6 text-sm text-muted-foreground">Loading media…</p>
      ) : !items.data?.length ? (
        <p className="mt-6 text-center text-muted-foreground">No media in this album yet.</p>
      ) : (
        <ul className="mt-6 divide-y">
          {items.data.map((i, index) => (
            <li key={i.id} className="flex flex-wrap items-center gap-3 py-3">
              <div className="h-16 w-20 shrink-0 overflow-hidden rounded-md bg-soft">
                {previews.data?.get(i.thumbnail_path) && (
                  <img
                    src={previews.data.get(i.thumbnail_path) ?? undefined}
                    alt=""
                    className="h-full w-full object-cover"
                  />
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium text-navy">
                  {i.caption || i.alt_text || (
                    <span className="text-muted-foreground">No caption yet</span>
                  )}
                </p>
                <p className="text-xs text-muted-foreground">
                  {i.kind === "video" ? "Video" : "Photograph"} · {i.category} ·{" "}
                  {i.consent_confirmed && i.safeguarding_confirmed
                    ? "Consent confirmed"
                    : "Consent needed"}
                </p>
              </div>
              <span
                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${i.published ? "bg-emerald text-secondary-foreground" : "bg-muted text-muted-foreground"}`}
              >
                {i.published ? "Visible" : "Hidden"}
              </span>
              <div className="flex">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Move up"
                  title="Move up"
                  disabled={index === 0 || move.isPending}
                  onClick={() => move.mutate({ index, dir: -1 })}
                >
                  <ArrowUp />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Move down"
                  title="Move down"
                  disabled={index === items.data.length - 1 || move.isPending}
                  onClick={() => move.mutate({ index, dir: 1 })}
                >
                  <ArrowDown />
                </Button>
                {i.kind === "photo" && (
                  <Button
                    variant="ghost"
                    size="icon"
                    aria-label={i.featured ? "Featured image" : "Set as featured image"}
                    title={i.featured ? "Featured image" : "Set as featured image"}
                    onClick={() => !i.featured && feature.mutate(i.id)}
                  >
                    <Star className={i.featured ? "fill-gold text-gold" : ""} />
                  </Button>
                )}
                <Button variant="ghost" size="sm" onClick={() => toggle.mutate(i)}>
                  {i.published ? "Hide" : "Publish"}
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Edit media"
                  title="Edit media"
                  onClick={() => setEditing(i)}
                >
                  <Pencil />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Delete media"
                  title="Delete media"
                  onClick={() => confirm("Delete this media permanently?") && remove.mutate(i)}
                >
                  <Trash2 className="text-destructive" />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Media details and consent</DialogTitle>
          </DialogHeader>
          {editing && (
            <form
              id="media-form"
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                save.mutate(editing);
              }}
            >
              <div className="space-y-1.5">
                <Label htmlFor="m-caption">Caption</Label>
                <Textarea
                  id="m-caption"
                  maxLength={1000}
                  value={editing.caption}
                  onChange={(e) => setEditing({ ...editing, caption: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-alt">Image description for screen readers</Label>
                <Input
                  id="m-alt"
                  maxLength={300}
                  value={editing.alt_text}
                  onChange={(e) => setEditing({ ...editing, alt_text: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">
                  Do not include names, school names or exact locations of children or vulnerable
                  people.
                </p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="m-cat">Category</Label>
                <select
                  id="m-cat"
                  className={select}
                  value={editing.category}
                  onChange={(e) => setEditing({ ...editing, category: e.target.value })}
                >
                  {GALLERY_CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
              </div>
              <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={editing.consent_confirmed}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      consent_confirmed: e.target.checked,
                      published: e.target.checked && editing.published,
                    })
                  }
                />
                <span>
                  <strong>Consent recorded.</strong> Every identifiable person agreed to
                  publication; for children, a parent or guardian gave written consent.
                </span>
              </label>
              <label className="flex items-start gap-3 rounded-lg border p-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1"
                  checked={editing.safeguarding_confirmed}
                  onChange={(e) =>
                    setEditing({
                      ...editing,
                      safeguarding_confirmed: e.target.checked,
                      published: e.target.checked && editing.published,
                    })
                  }
                />
                <span>
                  <strong>Safeguarding reviewed.</strong> The media is dignified, reveals no
                  identifying details or location that could put anyone at risk.
                </span>
              </label>
              <div className="flex items-center gap-3 rounded-lg bg-soft p-3">
                <Switch
                  id="m-pub"
                  disabled={!mediaCanPublish(editing)}
                  checked={editing.published}
                  onCheckedChange={(v) => setEditing({ ...editing, published: v })}
                />
                <Label htmlFor="m-pub">
                  {mediaCanPublish(editing)
                    ? "Visible on website"
                    : "Confirm both checks and add a description to publish"}
                </Label>
              </div>
            </form>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button type="submit" form="media-form" disabled={save.isPending}>
              {save.isPending ? "Saving…" : "Save"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </section>
  );
}
