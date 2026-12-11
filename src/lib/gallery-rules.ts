import { z } from "zod";

export const GALLERY_LINK_SECONDS = 300;
export const GALLERY_CATEGORIES = [
  "Education",
  "Healthcare",
  "Youth Empowerment",
  "Community",
  "Events",
  "Foundation",
] as const;
export const albumSchema = z
  .object({
    title: z.string().trim().min(1, "Album title is required").max(160),
    slug: z.string().regex(/^[a-z0-9-]{1,80}$/, "Use a URL slug with letters, numbers and hyphens"),
    description: z.string().trim().max(2000),
    category: z.string().trim().min(1).max(80),
    project_id: z.uuid().nullable(),
    event_id: z.uuid().nullable(),
    sort_order: z.number().int(),
    published: z.boolean(),
  })
  .refine((a) => !a.project_id || !a.event_id, "Link an album to a project or an event, not both");

export const mediaDetailsSchema = z
  .object({
    caption: z.string().trim().max(1000),
    alt_text: z.string().trim().max(300),
    category: z.string().trim().min(1).max(80),
    sort_order: z.number().int(),
    consent_confirmed: z.boolean(),
    safeguarding_confirmed: z.boolean(),
    published: z.boolean(),
  })
  .refine(
    (m) => !m.published || (m.consent_confirmed && m.safeguarding_confirmed && !!m.alt_text),
    "Confirm consent, safeguarding review and an image description before publishing",
  );

export function mediaCanPublish(m: {
  consent_confirmed: boolean;
  safeguarding_confirmed: boolean;
  alt_text: string;
}) {
  return m.consent_confirmed && m.safeguarding_confirmed && m.alt_text.trim().length > 0;
}

export function imageDimensions(width: number, height: number, max: number) {
  const scale = Math.min(1, max / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
