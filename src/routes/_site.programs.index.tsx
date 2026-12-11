import { pageQuery } from "@/lib/cms";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { programsQuery } from "@/lib/site";
import { ContentCard, PageHero } from "@/components/site/ui";
import { ListBody } from "@/components/site/ListPage";
import youthImg from "@/assets/youth.jpg";
import { programmeImage } from "@/lib/programmes";

export const Route = createFileRoute("/_site/programs/")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("programs")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Programmes — Servio Hope Foundation" },
      {
        name: "description",
        content:
          loaderData?.seo_description ||
          "Education, healthcare, youth empowerment and community development programmes by Servio Hope Foundation.",
      },
      {
        property: "og:title",
        content: loaderData?.seo_title || "Our Programmes — Servio Hope Foundation",
      },
      {
        property: "og:description",
        content: loaderData?.seo_description || "Explore our four focus areas.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: function ProgrammesPage() {
    const q = useQuery(programsQuery);
    return (
      <>
        <PageHero
          eyebrow="What we do"
          title="Our programmes"
          intro="Our work is organised around four connected focus areas."
          image={youthImg}
        />
        <section className="container-site py-20">
          <ListBody
            q={q}
            empty={["No programmes yet", "Programme information will be published soon."]}
            render={(items) =>
              items.map((p) => (
                <ContentCard
                  key={p.id}
                  to="/programs/$slug"
                  params={{ slug: p.slug }}
                  title={p.title}
                  summary={p.summary}
                  image={p.image_url}
                  fallback={programmeImage(p.slug)}
                />
              ))
            }
          />
        </section>
      </>
    );
  },
});
