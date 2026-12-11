
import { Link, useLocation } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { settingsQuery, DEFAULT_LOGO } from "@/lib/site";
import { cn } from "@/lib/utils";
import { pageQuery } from "@/lib/cms";
import { ConfiguredNavigation } from "./ConfiguredNavigation";

export const NAV = [
  { to: "/about", label: "About" },
  { to: "/programs", label: "Programmes" },
  { to: "/projects", label: "Projects" },
  { to: "/campaigns", label: "Campaigns" },
  { to: "/news", label: "News" },
  { to: "/events", label: "Events" },
  { to: "/gallery", label: "Gallery" },
  { to: "/partnerships", label: "Partnerships" },
  { to: "/get-involved", label: "Get involved" },
  { to: "/request-assistance", label: "Request help" },
  { to: "/contact", label: "Contact" },
] as const;

export function SiteHeader() {
  const { data: s } = useQuery(settingsQuery);
  const navigation = useQuery(pageQuery("navigation"));
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const pathname = useLocation({
    select: (location) => location.pathname,
  });

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;

    const close = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };

    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [open]);

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);

  const logo = s?.header_logo_url || s?.logo_url || DEFAULT_LOGO;

  return (
    <header
      className={cn(
        "sticky top-0 z-50 border-b bg-background/90 backdrop-blur-md transition-shadow",
        scrolled ? "shadow-soft border-border" : "border-transparent",
      )}
    >
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded focus:bg-gold focus:px-3 focus:py-2"
      >
        Skip to content
      </a>

      <div className="container-site grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 sm:flex sm:h-20 sm:justify-between">
        <Link
          to="/"
          className="flex min-w-0 items-center gap-3"
          aria-label={`${s?.org_name ?? "Servio Hope Foundation"} home`}
        >
          <img
            src={logo}
            alt=""
            width={56}
            height={56}
            decoding="async"
            className="h-11 w-11 shrink-0 object-contain sm:h-14 sm:w-14"
          />

          <span className="flex min-w-0 flex-col leading-tight">
            <span className="truncate font-display text-base font-extrabold tracking-tight text-navy">
              {s?.org_name ?? "Servio Hope Foundation"}
            </span>
            <span className="hidden truncate text-xs text-emerald sm:block">
              {s?.motto ?? "Serving Humanity. Inspiring Hope."}
            </span>
          </span>
        </Link>

        <nav
          aria-label="Main"
          className="hidden items-center gap-0 min-[1000px]:flex"
        >
          {navigation.data ? (
            <ConfiguredNavigation />
          ) : (
            NAV.map((n) => (
              <Link
                key={n.to}
                to={n.to}
                className="rounded-full whitespace-nowrap px-1.5 py-2 text-xs font-medium text-ink/80 transition-colors hover:bg-soft hover:text-navy"
                activeProps={{ className: "text-navy bg-soft" }}
              >
                {n.label}
              </Link>
            ))
          )}
        </nav>

        <div className="flex items-center gap-2">
          <Button
            asChild
            variant="gold"
            className="hidden rounded-full px-5 sm:inline-flex"
          >
            <Link to="/donate">Donate</Link>
          </Button>

          <Button
            variant="ghost"
            size="icon"
            type="button"
            className="inline-flex h-11 w-11 items-center justify-center rounded-full hover:bg-soft min-[1000px]:hidden"
            aria-expanded={open}
            aria-controls="mobile-nav"
            aria-label={open ? "Close menu" : "Open menu"}
            onClick={() => setOpen((o) => !o)}
          >
            {open ? (
              <X className="h-6 w-6" />
            ) : (
              <Menu className="h-6 w-6" />
            )}
          </Button>
        </div>
      </div>

      {open && (
        <nav
          id="mobile-nav"
          aria-label="Mobile"
          className="max-h-[calc(100dvh-4rem)] overflow-y-auto overscroll-contain border-t bg-background sm:max-h-[calc(100dvh-5rem)] min-[1000px]:hidden"
        >
          <div className="container-site flex flex-col py-3">
            {navigation.data ? (
              <ConfiguredNavigation
                mobile
                onNavigate={() => setOpen(false)}
              />
            ) : (
              NAV.map((n) => (
                <Link
                  key={n.to}
                  to={n.to}
                  onClick={() => setOpen(false)}
                  className="rounded-lg px-3 py-3 font-medium hover:bg-soft"
                  activeProps={{ className: "text-navy bg-soft" }}
                >
                  {n.label}
                </Link>
              ))
            )}

            <Button
              asChild
              variant="gold"
              className="mt-2 rounded-full"
            >
              <Link to="/donate" onClick={() => setOpen(false)}>
                Donate
              </Link>
            </Button>
          </div>
        </nav>
      )}
    </header>
  );
}
