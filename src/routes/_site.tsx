import { createFileRoute, Outlet, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect } from "react";
import { settingsQuery } from "@/lib/site";
import { pageQuery, documentFrom } from "@/lib/cms";
import { ManagedSections } from "@/components/site/ManagedSections";
import { SiteHeader } from "@/components/site/SiteHeader";
import { SiteFooter } from "@/components/site/SiteFooter";

export const Route = createFileRoute("/_site")({
  component: SiteLayout,
});

function SiteLayout() {
  const { data: settings } = useQuery(settingsQuery);
  const path = useLocation({ select: (l) => l.pathname });
  const key = path === "/" ? "home" : (path.replace(/^\//, "").split("/")[0] ?? "");
  const managed = useQuery({
    ...pageQuery(key),
    enabled: !!key && !["home", "pages"].includes(key),
  });
  const seo = useQuery(pageQuery("seo"));
  useEffect(() => {
    const title =
      managed.data?.seo_title || (path === "/" ? settings?.seo_title || seo.data?.seo_title : "");
    const description =
      managed.data?.seo_description ||
      (path === "/" ? settings?.seo_description || seo.data?.seo_description : "");
    if (title) {
      document.title = title;
      const tag = document.querySelector('meta[property="og:title"]');
      tag?.setAttribute("content", title);
    }
    if (description)
      for (const selector of ['meta[name="description"]', 'meta[property="og:description"]'])
        document.querySelector(selector)?.setAttribute("content", description);
  }, [path, managed.data, seo.data, settings]);

  if (settings?.maintenance_mode)
    return (
      <main className="container-site py-24">
        <h1 className="text-3xl font-bold text-navy">{settings.org_name}</h1>
        <p className="mt-6 whitespace-pre-line">
          {settings.maintenance_message || "The website is temporarily unavailable."}
        </p>
      </main>
    );
  return (
    <div
      data-palette={settings?.brand_palette ?? "foundation"}
      className="flex min-h-screen flex-col"
    >
      <SiteHeader />
      <main id="main" className="flex-1">
        {managed.data && <ManagedSections document={documentFrom(managed.data.live)} />}
        <Outlet />
      </main>
      <SiteFooter />
    </div>
  );
}
