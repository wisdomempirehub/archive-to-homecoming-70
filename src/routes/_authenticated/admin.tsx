import { createFileRoute, Link, Outlet, useNavigate, redirect } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  FileText,
  LayoutTemplate,
  BookOpen,
  FolderKanban,
  HandHeart,
  Megaphone,
  Users,
  LifeBuoy,
  CalendarDays,
  Newspaper,
  Images,
  Handshake,
  BarChart3,
  Inbox,
  Mail,
  Navigation,
  PanelBottom,
  Search,
  ShieldCheck,
  Bell,
  History,
  Settings,
  Menu,
  LogOut,
  ExternalLink,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useRoles } from "@/lib/roles";
import { ADMIN_ROLES, canManage, moduleForPath, adminHead } from "@/lib/admin-permissions";
import { DEFAULT_LOGO } from "@/lib/site";
import { Sheet, SheetContent, SheetTitle, SheetDescription } from "@/components/ui/sheet";
export const Route = createFileRoute("/_authenticated/admin")({
  head: () => adminHead("Admin Dashboard"),
  beforeLoad: async ({ location }) => {
    const u = await supabase.auth.getUser();
    if (!u.data.user) throw redirect({ to: "/auth" });
    const r = await supabase.from("user_roles").select("role").eq("user_id", u.data.user.id);
    if (r.error) throw new Error("Cannot verify administrative access");
    const roles = (r.data ?? []).map((v) => String(v.role));
    if (!roles.some((v) => ADMIN_ROLES.some((r) => r.role === v)))
      throw redirect({ to: "/access-denied", replace: true });
    const module = moduleForPath(location.pathname);
    if (module !== "security") {
      const a = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (a.error) throw new Error("Cannot verify account security");
      if (a.data.nextLevel === "aal2" && a.data.currentLevel !== "aal2")
        throw redirect({ to: "/admin/security" });
    }
    if (!["overview", "security", "notifications"].includes(module) && !canManage(roles, module))
      throw redirect({ to: "/admin", replace: true });
  },
  component: AdminLayout,
});
const LINKS = [
  { to: "/admin", label: "Overview", icon: LayoutDashboard, module: "overview" },
  { to: "/admin/pages", label: "Website Content", icon: FileText, module: "content" },
  { to: "/admin/homepage", label: "Homepage Builder", icon: LayoutTemplate, module: "homepage" },
  { to: "/admin/about", label: "About Us", icon: BookOpen, module: "about" },
  { to: "/admin/programs", label: "Programmes", icon: FileText, module: "programs" },
  { to: "/admin/projects", label: "Projects", icon: FolderKanban, module: "projects" },
  { to: "/admin/donations", label: "Donations", icon: HandHeart, module: "donations" },
  { to: "/admin/campaigns", label: "Fundraising Campaigns", icon: Megaphone, module: "campaigns" },
  {
    to: "/admin/finances",
    label: "Project Financial Records",
    icon: BarChart3,
    module: "finances",
  },
  { to: "/admin/volunteers", label: "Volunteers", icon: Users, module: "volunteers" },
  { to: "/admin/assistance", label: "Assistance Requests", icon: LifeBuoy, module: "assistance" },
  { to: "/admin/events", label: "Events", icon: CalendarDays, module: "events" },
  { to: "/admin/posts", label: "News & Stories", icon: Newspaper, module: "posts" },
  { to: "/admin/gallery", label: "Media Library", icon: Images, module: "gallery" },
  { to: "/admin/team", label: "Team & Leadership", icon: Users, module: "team" },
  { to: "/admin/partners", label: "Partners", icon: Handshake, module: "partners" },
  { to: "/admin/impact", label: "Impact Statistics", icon: BarChart3, module: "impact" },
  { to: "/admin/publications", label: "Reports & Publications", icon: FileText, module: "reports" },
  { to: "/admin/messages", label: "Contact Messages", icon: Inbox, module: "messages" },
  { to: "/admin/newsletter", label: "Newsletter Subscribers", icon: Mail, module: "newsletter" },
  { to: "/admin/navigation", label: "Website Navigation", icon: Navigation, module: "navigation" },
  { to: "/admin/footer", label: "Footer Management", icon: PanelBottom, module: "footer" },
  { to: "/admin/seo", label: "SEO Management", icon: Search, module: "seo" },
  { to: "/admin/staff", label: "Users & Roles", icon: ShieldCheck, module: "staff" },
  { to: "/admin/notifications", label: "Notifications", icon: Bell, module: "notifications" },
  { to: "/admin/audit", label: "Audit Logs", icon: History, module: "audit" },
  { to: "/admin/settings", label: "Website Settings", icon: Settings, module: "settings" },
  { to: "/admin/security", label: "Account Security", icon: ShieldCheck, module: "security" },
] as const;
function AdminLayout() {
  const me = useRoles();
  const qc = useQueryClient();
  const nav = useNavigate();
  const [open, setOpen] = useState(false);
  const roles = me.data?.roles ?? [];
  useEffect(() => {
    const media = window.matchMedia("(min-width: 1024px)");
    const close = () => {
      if (media.matches) setOpen(false);
    };
    media.addEventListener("change", close);
    return () => media.removeEventListener("change", close);
  }, []);
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await nav({ to: "/auth", replace: true });
  }
  const sidebar = (
    <>
      <div className="grid shrink-0 grid-cols-[auto_minmax(0,1fr)] items-center gap-3 border-b border-sidebar-border p-5 pr-12 lg:pr-5">
        <img
          src={DEFAULT_LOGO}
          alt=""
          width={40}
          height={40}
          className="h-10 w-10 shrink-0 rounded-md bg-background object-contain p-1"
        />
        <div className="min-w-0">
          <p className="font-bold">SHF Administration</p>
          <p className="break-words text-xs text-sidebar-primary">
            {ADMIN_ROLES.filter((r) => roles.includes(r.role))
              .map((r) => r.label)
              .join(" · ")}
          </p>
        </div>
      </div>
      <nav
        aria-label="Admin"
        className="min-h-0 flex-1 space-y-1 overflow-y-auto overscroll-contain p-3"
      >
        {LINKS.filter(
          (l) =>
            ["overview", "security", "notifications"].includes(l.module) ||
            canManage(roles, l.module),
        ).map((l) => (
          <Link
            key={l.to}
            to={l.to}
            activeOptions={{ exact: l.to === "/admin" }}
            onClick={() => setOpen(false)}
            className="flex min-h-11 items-center gap-3 rounded-md px-3 py-2.5 text-sm text-sidebar-foreground/80 hover:bg-sidebar-accent"
            activeProps={{ className: "bg-sidebar-accent text-sidebar-accent-foreground" }}
          >
            <l.icon className="h-4 w-4 shrink-0" />
            <span className="min-w-0">{l.label}</span>
          </Link>
        ))}
      </nav>
      <div className="shrink-0 space-y-3 border-t border-sidebar-border p-4">
        <a
          href="/"
          target="_blank"
          rel="noreferrer"
          className="flex min-h-11 items-center gap-2 text-sm"
        >
          <ExternalLink className="h-4 w-4" />
          View website
        </a>
        <p className="truncate text-xs text-sidebar-foreground/60">{me.data?.email}</p>
        <Button
          variant="ghost"
          className="w-full justify-start text-sidebar-foreground hover:bg-sidebar-accent hover:text-sidebar-accent-foreground"
          onClick={signOut}
        >
          <LogOut />
          Sign out
        </Button>
      </div>
    </>
  );
  return (
    <div className="admin-workspace min-h-screen bg-soft lg:grid lg:grid-cols-[264px_minmax(0,1fr)]">
      <aside className="sticky top-0 hidden h-dvh min-h-0 flex-col border-r bg-sidebar text-sidebar-foreground lg:flex">
        {sidebar}
      </aside>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent
          side="left"
          className="flex h-dvh w-[min(300px,calc(100vw-2rem))] flex-col gap-0 border-sidebar-border bg-sidebar p-0 text-sidebar-foreground"
        >
          <SheetTitle className="sr-only">Administrative navigation</SheetTitle>
          <SheetDescription className="sr-only">Foundation administration modules</SheetDescription>
          {sidebar}
        </SheetContent>
      </Sheet>
      <div className="min-w-0">
        <header className="sticky top-0 z-20 grid h-16 grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b bg-background px-4 sm:px-5">
          <div className="flex min-w-0 items-center gap-3">
            <Button
              variant="ghost"
              size="icon"
              aria-label="Open menu"
              aria-expanded={open}
              className="shrink-0 lg:hidden"
              onClick={() => setOpen(true)}
            >
              <Menu />
            </Button>
            <span className="truncate text-sm font-semibold text-navy">Foundation workspace</span>
          </div>
          <Button asChild variant="ghost" size="icon">
            <Link to="/admin/notifications" aria-label="Notifications">
              <Bell className="text-secondary" />
            </Link>
          </Button>
        </header>
        <main className="mx-auto min-w-0 max-w-7xl p-4 sm:p-5 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
