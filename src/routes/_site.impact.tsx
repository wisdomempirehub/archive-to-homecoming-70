import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { pageQuery, documentFrom } from "@/lib/cms";
import { ManagedSections } from "@/components/site/ManagedSections";
export const Route = createFileRoute("/_site/impact")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("impact")),
  head: ({ loaderData }) => {
    const title = loaderData?.seo_title || "Verified Impact — Servio Hope Foundation";
    const description = loaderData?.seo_description || "Approved foundation impact records.";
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
  component: function ImpactPage() {
    const { data } = useSuspenseQuery(pageQuery("impact"));
    return data ? (
      <ManagedSections document={documentFrom(data.live)} />
    ) : (
      <section className="container-site py-20">
        <h1 className="text-3xl font-bold text-navy">Verified impact</h1>
        <p className="mt-5 text-muted-foreground">
          No approved impact statistics have been published yet.
        </p>
      </section>
    );
  },
});
