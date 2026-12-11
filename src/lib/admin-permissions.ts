export const ADMIN_ROLES = [
  { role: "admin", label: "Super Admin", modules: ["*"] },
  {
    role: "content_manager",
    label: "Content Manager",
    modules: [
      "content",
      "homepage",
      "posts",
      "gallery",
      "about",
      "team",
      "partners",
      "navigation",
      "footer",
      "seo",
      "reports",
      "messages",
      "newsletter",
    ],
  },
  {
    role: "programme_manager",
    label: "Programme Manager",
    modules: ["programs", "projects", "events", "impact"],
  },
  {
    role: "finance_officer",
    label: "Finance Officer",
    modules: ["donations", "campaigns", "finances"],
  },
  { role: "volunteer_coordinator", label: "Volunteer Coordinator", modules: ["volunteers"] },
  { role: "case_officer", label: "Case Officer", modules: ["assistance"] },
] as const;

export function canManage(roles: readonly string[], module: string): boolean {
  return (
    roles.includes("admin") ||
    ADMIN_ROLES.some(
      (r) => roles.includes(r.role) && (r.modules as readonly string[]).includes(module),
    )
  );
}

export function moduleForPath(path: string): string {
  const name = path.split("/")[2] ?? "overview";
  return (
    (
      { staff: "staff", settings: "settings", pages: "content", publications: "reports" } as Record<
        string,
        string
      >
    )[name] ?? name
  );
}

export function safeNavigationUrl(value: string): boolean {
  if (value.startsWith("/") && !value.startsWith("//") && !/[\\\s]/.test(value)) return true;
  try {
    const u = new URL(value);
    return u.protocol === "https:" && !u.username && !u.password;
  } catch {
    return false;
  }
}

export function adminHead(title: string) {
  const full = `${title} — Servio Hope Foundation`;
  return {
    meta: [
      { title: full },
      { name: "description", content: `Foundation administration: ${title.toLowerCase()}.` },
      { property: "og:title", content: full },
      { property: "og:description", content: `Foundation administration: ${title.toLowerCase()}.` },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  };
}
