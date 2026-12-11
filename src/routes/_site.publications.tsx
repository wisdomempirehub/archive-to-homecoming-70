import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { pageQuery, documentFrom } from "@/lib/cms";
import { ManagedSections } from "@/components/site/ManagedSections";
export const Route = createFileRoute("/_site/publications")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("publications")),
  head: ({ loaderData }) => {
    const title = loaderData?.seo_title || "Reports & Publications — Servio Hope Foundation";
    const description =
      loaderData?.seo_description || "Approved foundation reports and publications.";
    return {
      meta: [
        { title },
        { name: "description", content: description },
        { property: "og:title", content: title },
        { property: "og:description", content: description },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary" },
      ],
    };
  },
  component: function PublicationsPage() {
    const { data } = useSuspenseQuery(pageQuery("publications"));
    return data ? (
      <ManagedSections document={documentFrom(data.live)} />
    ) : (
      <section className="container-site py-20">
        <h1 className="text-3xl font-bold text-navy">Reports & Publications</h1>
        <p className="mt-5 text-muted-foreground">
          No approved publications have been published yet.
        </p>
      </section>
    );
  },
});
