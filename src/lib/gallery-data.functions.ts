import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export const getPublicGallery = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) =>
    z
      .object({
        slug: z
          .string()
          .regex(/^[a-z0-9-]{1,80}$/)
          .optional(),
      })
      .parse(input),
  )
  .handler(async ({ data }) => {
    const { readPublicGallery } = await import("./gallery-data.server");
    return readPublicGallery(data.slug);
  });

export const getGalleryAsset = createServerFn({ method: "POST" })
  .inputValidator((input: unknown) => z.object({ id: z.uuid() }).parse(input))
  .handler(async ({ data }) => {
    const { readPublicGalleryAsset } = await import("./gallery-data.server");
    return readPublicGalleryAsset(data.id);
  });
