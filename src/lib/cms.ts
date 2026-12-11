import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { safeNavigationUrl } from "./admin-permissions";
import type { Database, Json } from "@/integrations/supabase/types";
export type CmsPage = Database["public"]["Tables"]["cms_pages"]["Row"];
export const sectionKinds = [
  "hero",
  "text",
  "programs",
  "projects",
  "campaigns",
  "news",
  "impact",
  "testimonials",
  "partners",
  "reports",
] as const;
const link = z
  .string()
  .refine((v) => !v || safeNavigationUrl(v), "Use an internal path or a secure HTTPS link.");
export const sectionSchema = z.object({
  id: z.string(),
  type: z.enum(sectionKinds),
  heading: z.string().max(200).default(""),
  description: z.string().max(12000).default(""),
  image: z.string().default(""),
  imageAlt: z.string().default(""),
  button: z.string().default(""),
  href: link.default(""),
  background: z.enum(["plain", "soft", "brand", "accent"]).default("plain"),
  hidden: z.boolean().default(false),
  selectedIds: z.array(z.string()).default([]),
  items: z
    .array(
      z.object({
        heading: z.string(),
        description: z.string().default(""),
        image: z.string().default(""),
        href: link.default(""),
        verified: z.boolean().default(false),
      }),
    )
    .default([]),
});
export const documentSchema = z.object({ sections: z.array(sectionSchema).max(60) });
export type Section = z.infer<typeof sectionSchema>;
export type SiteDocument = z.infer<typeof documentSchema>;
export function documentFrom(value: unknown): SiteDocument {
  const p = documentSchema.safeParse(value);
  return p.success ? p.data : { sections: [] };
}
export const pageQuery = (key: string) =>
  queryOptions({
    queryKey: ["cms", "public", key],
    queryFn: async () => {
      const r = await supabase
        .from("public_site_pages")
        .select("*")
        .eq("page_key", key)
        .maybeSingle();
      if (r.error) throw r.error;
      return r.data;
    },
    staleTime: 30_000,
  });
export function newSection(type: Section["type"]): Section {
  return sectionSchema.parse({ id: crypto.randomUUID(), type, heading: "", description: "" });
}
export function asJson(value: unknown): NonNullable<Json> {
  if (value == null) throw new Error("Content is required");
  return JSON.parse(JSON.stringify(value)) as NonNullable<Json>;
}
export function downloadCsv(name: string, rows: unknown[][]) {
  const cell = (v: unknown) => {
    const raw = String(v ?? "");
    const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
    return `"${safe.replace(/"/g, '""')}"`;
  };
  const url = URL.createObjectURL(
    new Blob(["\uFEFF" + rows.map((r) => r.map(cell).join(",")).join("\r\n")], {
      type: "text/csv;charset=utf-8",
    }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
export const navigationSchema = z
  .array(
    z.object({
      id: z.string(),
      label: z.string().trim().min(1).max(80),
      href: link,
      parent: z.string().default(""),
      hidden: z.boolean().default(false),
    }),
  )
  .max(60);
export type MenuItem = z.infer<typeof navigationSchema>[number];
