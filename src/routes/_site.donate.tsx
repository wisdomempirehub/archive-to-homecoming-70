import { pageQuery } from "@/lib/cms";
import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { HandHeart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { settingsQuery } from "@/lib/site";
import { PageHero } from "@/components/site/ui";
import heroImg from "@/assets/hero.jpg";
import { CauseMatcher } from "@/components/site/CauseMatcher";
import { DonationForm } from "@/components/site/DonationForm";

export const Route = createFileRoute("/_site/donate")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("donate")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Donate — Support Servio Hope Foundation" },
      {
        name: "description",
        content:
          loaderData?.seo_description ||
          "Support Servio Hope Foundation's work in education, healthcare, youth empowerment and community development.",
      },
      { property: "og:title", content: loaderData?.seo_title || "Donate — Servio Hope Foundation" },
      {
        property: "og:description",
        content: loaderData?.seo_description || "Help us serve communities in Uganda.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Donate,
});

function Donate() {
  const { data: s } = useQuery(settingsQuery);
  return (
    <>
      <PageHero
        eyebrow="Donate"
        title="Your support inspires hope"
        intro={s?.donate_intro}
        image={heroImg}
      />
      <section className="container-site max-w-3xl space-y-10 py-20">
        <CauseMatcher />
        {s?.donation_enabled !== false ? (
          <DonationForm />
        ) : (
          <p className="text-center text-muted-foreground">
            Donation pledges are temporarily closed. Contact the foundation for assistance.
          </p>
        )}
        <p className="text-center text-sm text-muted-foreground">
          Want to see where the need is greatest right now?{" "}
          <Link to="/campaigns" className="font-semibold text-emerald hover:underline">
            Browse our active fundraising campaigns
          </Link>
          .
        </p>
        <div className="rounded-3xl border bg-card p-5 sm:p-8 shadow-soft md:p-12">
          <HandHeart className="h-10 w-10 text-gold" aria-hidden />
          <h2 className="mt-4 text-2xl font-bold text-navy">How to give</h2>
          <p className="prose-body mt-4">{s?.donate_instructions}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button asChild variant="emerald" size="lg">
              <Link to="/contact">Contact us to give</Link>
            </Button>
            {s?.email && (
              <Button asChild variant="outline" size="lg">
                <a href={`mailto:${s.email}?subject=Donation`}>Email {s.email}</a>
              </Button>
            )}
          </div>
        </div>
      </section>
    </>
  );
}
