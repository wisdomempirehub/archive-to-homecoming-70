import { createFileRoute } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { Building2, GraduationCap, Handshake, HeartHandshake, ArrowUpRight } from "lucide-react";
import { partnersQuery } from "@/lib/partnerships";
import { PageHero, SectionHeading } from "@/components/site/ui";
import { MessageForm } from "@/components/site/MessageForm";
import communityImage from "@/assets/community.jpg";

export const Route = createFileRoute("/_site/partnerships")({
  loader: ({ context }) => context.queryClient.ensureQueryData(partnersQuery),
  head: () => ({
    meta: [
      { title: "Partnerships — Servio Hope Foundation" },
      {
        name: "description",
        content:
          "Explore corporate responsibility, institutional partnerships, sponsorships and collaboration with Servio Hope Foundation in Uganda.",
      },
      { property: "og:title", content: "Partnerships — Servio Hope Foundation" },
      {
        property: "og:description",
        content:
          "Work together for education, healthcare, youth empowerment and community development.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Partnerships,
});

const opportunities = [
  {
    icon: Building2,
    title: "Corporate social responsibility",
    text: "Explore employee volunteering, in-kind contributions and support for community programmes aligned with your organisation’s social responsibility priorities.",
  },
  {
    icon: GraduationCap,
    title: "Institutional partnerships",
    text: "Discuss knowledge exchange, training and programme collaboration with schools, universities, healthcare institutions and development organisations.",
  },
  {
    icon: HeartHandshake,
    title: "Sponsorships",
    text: "Support a programme, community activity or event through financial or in-kind sponsorship, with scope and recognition agreed together.",
  },
  {
    icon: Handshake,
    title: "Collaboration requests",
    text: "Bring your expertise, resources or a shared idea. Propose a collaboration in education, healthcare, youth empowerment or community development.",
  },
];

function Partnerships() {
  const { data: partners } = useSuspenseQuery(partnersQuery);
  return (
    <>
      <PageHero
        eyebrow="Stronger together"
        title="Partnerships"
        image={communityImage}
        intro="Connect your organisation’s strengths with community priorities. Together, we can support lasting opportunities in Uganda."
      />
      <section className="container-site grid gap-8 py-14 md:grid-cols-[1fr_1.2fr] md:py-20">
        <div>
          <p className="eyebrow">Shared purpose</p>
          <h2 className="mt-3 text-3xl font-extrabold text-navy">Why Partner With Us</h2>
        </div>
        <div className="space-y-4 text-lg leading-relaxed text-muted-foreground">
          <p>
            Meaningful partnerships begin with listening to communities and agreeing on a clear
            purpose. We welcome organisations that share a commitment to dignity, opportunity and
            practical support.
          </p>
          <p>
            Combine your team’s skills and resources with our focus on education, healthcare, youth
            empowerment and community development. Each proposed partnership is reviewed before any
            commitment is made.
          </p>
        </div>
      </section>
      <section className="bg-soft py-16">
        <div className="container-site">
          <SectionHeading eyebrow="Ways to work together" title="Partnership opportunities" />
          <div className="grid gap-x-10 gap-y-8 md:grid-cols-2">
            {opportunities.map((item) => (
              <article key={item.title} className="border-t border-border pt-6">
                <item.icon className="h-8 w-8 text-emerald" aria-hidden />
                <h3 className="mt-4 text-xl font-bold text-navy">{item.title}</h3>
                <p className="mt-3 leading-relaxed text-muted-foreground">{item.text}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
      {partners.length > 0 && (
        <section className="container-site py-16">
          <SectionHeading eyebrow="Working together" title="Our partners" />
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {partners.map((partner) => (
              <article key={partner.id} className="min-w-0 rounded-lg border bg-card p-6">
                {partner.image_url && (
                  <img
                    src={partner.image_url}
                    alt={`${partner.title} logo`}
                    className="mb-6 h-24 w-full object-contain"
                    loading="lazy"
                  />
                )}
                <p className="text-sm font-semibold text-emerald">{partner.category}</p>
                <h3 className="mt-2 break-words text-xl font-bold text-navy">{partner.title}</h3>
                <p className="mt-3 whitespace-pre-line break-words text-muted-foreground">
                  {partner.body}
                </p>
                {partner.website && (
                  <a
                    href={partner.website}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="mt-5 inline-flex items-center gap-2 font-semibold text-emerald"
                  >
                    Visit website <ArrowUpRight className="h-4 w-4" />
                  </a>
                )}
              </article>
            ))}
          </div>
        </section>
      )}
      <section className="container-site grid gap-10 py-16 lg:grid-cols-[1fr_1.3fr]">
        <div>
          <p className="eyebrow">Start a conversation</p>
          <h2 className="mt-3 text-3xl font-extrabold text-navy">Partnership inquiry</h2>
          <p className="mt-4 text-muted-foreground">
            Tell us about your organisation, the opportunity you have in mind and the support or
            expertise you can offer.
          </p>
        </div>
        <MessageForm
          kind="partner"
          cta="Send partnership inquiry"
          messageLabel="Organisation and proposed partnership"
        />
      </section>
    </>
  );
}
