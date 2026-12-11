import { z } from "zod";
import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const PARTNERSHIP_CATEGORIES = [
  "Corporate social responsibility",
  "Institutional partnerships",
  "Sponsorships",
  "Collaboration",
] as const;

export const partnerSchema = z.object({
  title: z.string().trim().min(1, "Partner name is required").max(200),
  body: z.string().trim().max(6000).default(""),
  website: z
    .union([
      z.literal(""),
      z
        .url()
        .max(2000)
        .refine((url) => new URL(url).protocol === "https:", "Use an HTTPS website address"),
    ])
    .default(""),
  image_url: z
    .url()
    .max(4000)
    .refine((url) => new URL(url).protocol === "https:")
    .nullable()
    .optional(),
  category: z.enum(PARTNERSHIP_CATEGORIES),
  sort_order: z.number().int(),
  published: z.boolean().default(false),
});

export function approvedPartners<
  T extends { published: boolean; sort_order: number; title: string },
>(rows: T[]): T[] {
  return rows
    .filter((row) => row.published)
    .sort((a, b) => a.sort_order - b.sort_order || a.title.localeCompare(b.title));
}

export const partnersQuery = queryOptions({
  queryKey: ["partners", "public"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("partners")
      .select("*")
      .eq("published", true)
      .order("sort_order")
      .order("title");
    if (error) throw error;
    return approvedPartners(data ?? []);
  },
});
