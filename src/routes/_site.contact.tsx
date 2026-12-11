import { pageQuery } from "@/lib/cms";
import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Facebook,
  Instagram,
  Linkedin,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Twitter,
  Youtube,
} from "lucide-react";
import { DEFAULT_LOGO, settingsQuery } from "@/lib/site";
import { PageHero } from "@/components/site/ui";
import { MessageForm } from "@/components/site/MessageForm";

export const Route = createFileRoute("/_site/contact")({
  loader: ({ context }) => context.queryClient.ensureQueryData(pageQuery("contact")),
  head: ({ loaderData }) => ({
    meta: [
      { title: loaderData?.seo_title || "Contact Us — Servio Hope Foundation" },
      {
        name: "description",
        content:
          loaderData?.seo_description || "Get in touch with Servio Hope Foundation in Uganda.",
      },
      {
        property: "og:title",
        content: loaderData?.seo_title || "Contact — Servio Hope Foundation",
      },
      { property: "og:description", content: loaderData?.seo_description || "Send us a message." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Contact,
});

function Contact() {
  const { data: s } = useQuery(settingsQuery);
  const wa = s?.whatsapp?.replace(/[^\d]/g, "");
  const items = [
    {
      icon: MapPin,
      label: "Address",
      value: [s?.address, s?.district, s?.country].filter(Boolean).join(", ") || null,
    },
    {
      icon: Mail,
      label: "Email",
      value: s?.email,
      href: s?.email ? `mailto:${s.email}` : undefined,
    },
    {
      icon: Phone,
      label: "Phone",
      value: s?.phone,
      href: s?.phone ? `tel:${s.phone.replace(/\s/g, "")}` : undefined,
    },
    {
      icon: MessageCircle,
      label: "WhatsApp",
      value: s?.whatsapp,
      href: wa ? `https://wa.me/${wa}` : undefined,
    },
  ].filter((i) => i.value);
  const socials = [
    { icon: Facebook, label: "Facebook", href: s?.facebook_url },
    { icon: Twitter, label: "X", href: s?.x_url },
    { icon: Instagram, label: "Instagram", href: s?.instagram_url },
    { icon: Linkedin, label: "LinkedIn", href: s?.linkedin_url },
    { icon: Youtube, label: "YouTube", href: s?.youtube_url },
  ].filter((x) => x.href?.startsWith("https://"));
  const lat = s?.map_latitude,
    lng = s?.map_longitude;
  const showMap = !!s?.address_verified && lat != null && lng != null;
  const d = 0.008;
  return (
    <>
      <PageHero
        eyebrow="Contact"
        title="We'd love to hear from you"
        intro="Questions, ideas or offers of support — send us a message."
      />
      <section className="container-site grid gap-12 py-20 lg:grid-cols-[1fr_1.6fr]">
        <div className="min-w-0 space-y-4">
          <div className="flex items-center gap-4 rounded-2xl border bg-card p-5">
            <img
              src={s?.logo_url || DEFAULT_LOGO}
              alt={`${s?.org_name ?? "Foundation"} logo`}
              className="h-16 w-16 shrink-0 object-contain"
            />
            <div className="min-w-0">
              <p className="font-display text-lg font-bold text-navy">{s?.org_name}</p>
              {s?.motto && <p className="text-sm text-muted-foreground">{s.motto}</p>}
            </div>
          </div>
          {items.length === 0 && (
            <p className="text-muted-foreground">Use the form to reach our team.</p>
          )}
          {items.map((i) => (
            <div key={i.label} className="flex gap-4 rounded-2xl bg-soft p-5">
              <i.icon className="h-6 w-6 shrink-0 text-emerald" aria-hidden />
              <div className="min-w-0">
                <p className="text-sm text-muted-foreground">{i.label}</p>
                {i.href ? (
                  <a
                    href={i.href}
                    target={i.href.startsWith("https") ? "_blank" : undefined}
                    rel="noreferrer"
                    className="break-words font-semibold text-navy hover:underline"
                  >
                    {i.value}
                  </a>
                ) : (
                  <p className="break-words font-semibold text-navy">{i.value}</p>
                )}
              </div>
            </div>
          ))}
          {socials.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-2">
              {socials.map((x) => (
                <a
                  key={x.label}
                  href={x.href!}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={x.label}
                  className="grid h-11 w-11 place-items-center rounded-full bg-navy text-white hover:bg-emerald"
                >
                  <x.icon className="h-5 w-5" />
                </a>
              ))}
            </div>
          )}
        </div>
        <div className="rounded-3xl border bg-card p-8 shadow-soft">
          <MessageForm kind="contact" />
        </div>
      </section>
      {showMap && (
        <section className="container-site pb-20">
          <iframe
            title="Map of our office location"
            loading="lazy"
            className="aspect-[16/7] min-h-72 w-full rounded-3xl border"
            src={`https://www.openstreetmap.org/export/embed.html?bbox=${lng - d},${lat - d},${lng + d},${lat + d}&layer=mapnik&marker=${lat},${lng}`}
          />
        </section>
      )}
    </>
  );
}
