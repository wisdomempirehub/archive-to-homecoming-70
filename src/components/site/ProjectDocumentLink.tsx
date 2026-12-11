import { Download, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { getProjectDocumentLink } from "@/lib/project-documents.functions";

const cls = "inline-flex items-center gap-2 font-semibold text-emerald";

export function ProjectDocumentLink({
  slug,
  url,
  label,
}: {
  slug: string;
  url: string;
  label: string;
}) {
  if (!url.startsWith("media:"))
    return (
      <a href={url} target="_blank" rel="noopener noreferrer" className={cls}>
        <Download className="h-4 w-4" />
        {label}
        <ExternalLink className="h-3 w-3" />
      </a>
    );
  async function open() {
    const win = window.open("", "_blank");
    try {
      const { url: link } = await getProjectDocumentLink({ data: { slug, ref: url } });
      if (win) {
        win.opener = null;
        win.location.href = link;
      } else window.location.href = link;
    } catch {
      win?.close();
      toast.error("This document is no longer available.");
    }
  }
  return (
    <button type="button" onClick={open} className={cls}>
      <Download className="h-4 w-4" />
      {label}
      <ExternalLink className="h-3 w-3" />
    </button>
  );
}
