import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { pageQuery, documentFrom } from "@/lib/cms";
import { ManagedSections } from "@/components/site/ManagedSections";
export const Route = createFileRoute("/_site/pages/$slug")({
  loader: ({ context, params }) => context.queryClient.ensureQueryData(pageQuery(params.slug)),
  head: ({ loaderData }) => {
    const title = loaderData?.seo_title || loaderData?.title || "Page unavailable";
    const description = loaderData?.seo_description || "Published foundation information.";
    return {
      meta: [
        { title: `${title} — Servio Hope Foundation` },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
        ...(!loaderData ? [{ name: "robots", content: "noindex" }] : []),
      ],
    };
  },
  component: Page,
});
function Page() {
  const { slug } = Route.useParams();
  const { data } = useSuspenseQuery(pageQuery(slug));
  return data ? (
    <ManagedSections document={documentFrom(data.live)} />
  ) : (
    <div className="container-site py-20">
      <h1 className="text-3xl font-bold">Page unavailable</h1>
    </div>
  );
}
