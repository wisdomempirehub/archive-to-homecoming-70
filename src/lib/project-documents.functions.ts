import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import { z } from "zod";

const input = z.object({
  slug: z.string().min(1).max(200),
  ref: z.string().regex(/^media:documents\/[0-9a-f-]{36}\.pdf$/),
});

// Issues a short-lived link only while the owning project is published and lists the document.
export const getProjectDocumentLink = createServerFn({ method: "POST" })
  .inputValidator((d: unknown) => input.parse(d))
  .handler(async ({ data }) => {
    const pub = createClient(
      process.env["SUPABASE_URL"]!,
      process.env["SUPABASE_PUBLISHABLE_KEY"]!,
      { auth: { persistSession: false, autoRefreshToken: false } },
    );
    const { data: project } = await pub
      .from("projects")
      .select("supporting_documents")
      .eq("slug", data.slug)
      .eq("published", true)
      .eq("archived", false)
      .maybeSingle();
    const docs = Array.isArray(project?.supporting_documents)
      ? (project.supporting_documents as Array<{ url?: string }>)
      : [];
    if (!docs.some((d) => d?.url === data.ref)) throw new Error("Document not available.");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: signed, error } = await supabaseAdmin.storage
      .from("media")
      .createSignedUrl(data.ref.slice("media:".length), 300);
    if (error || !signed) throw new Error("Document not available.");
    return { url: signed.signedUrl };
  });
