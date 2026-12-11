import { pageQuery } from "@/lib/cms";
import { createFileRoute } from "@tanstack/react-router";
import { ProgrammePage } from "@/components/site/ProgrammePage";

export const Route = createFileRoute("/_site/programs/$slug")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("programs.$slug")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Programme — Servio Hope Foundation" },
      {
        name: "description",
        content: loaderData?.seo_description || "Programme details from Servio Hope Foundation.",
      },
      {
        property: "og:title",
        content: loaderData?.seo_title || "Programme — Servio Hope Foundation",
      },
      {
        property: "og:description",
        content: loaderData?.seo_description || "Learn about this programme.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: function ProgrammeDetailPage() {
    const { slug } = Route.useParams();
    return <ProgrammePage slug={slug} />;
  },
});
