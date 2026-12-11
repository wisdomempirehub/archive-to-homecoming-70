import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { pageQuery, navigationSchema, type MenuItem } from "@/lib/cms";
import { safeNavigationUrl } from "@/lib/admin-permissions";
export function ConfiguredNavigation({
  mobile = false,
  onNavigate,
}: {
  mobile?: boolean;
  onNavigate?: () => void;
}) {
  const q = useQuery(pageQuery("navigation"));
  if (!q.data) return null;
  const p = navigationSchema.safeParse((q.data.live as { items?: unknown } | null)?.items);
  if (!p.success) return null;
  const items = p.data.filter((i) => !i.hidden);
  return (
    <>
      {items
        .filter((i) => !i.parent)
        .map((i) => (
          <div key={i.id} className={mobile ? "py-2" : "relative"}>
            {items.some((c) => c.parent === i.id) ? (
              <details className="relative">
                <summary className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium">
                  {i.label}
                </summary>
                <div
                  className={
                    mobile
                      ? "pl-4"
                      : "absolute left-0 top-full z-50 min-w-52 rounded-lg border bg-background p-2 shadow-soft"
                  }
                >
                  {safeNavigationUrl(i.href) && <MenuLink item={i} onNavigate={onNavigate} />}
                  {items
                    .filter((c) => c.parent === i.id)
                    .map((c) => (
                      <MenuLink key={c.id} item={c} onNavigate={onNavigate} />
                    ))}
                </div>
              </details>
            ) : (
              <MenuLink item={i} onNavigate={onNavigate} />
            )}
          </div>
        ))}
    </>
  );
}
function MenuLink({ item, onNavigate }: { item: MenuItem; onNavigate: (() => void) | undefined }) {
  if (!safeNavigationUrl(item.href)) return null;
  const className =
    "flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium hover:bg-soft";
  return item.href.startsWith("/") ? (
    <Link to={item.href} onClick={onNavigate} className={className}>
      {item.label}
    </Link>
  ) : (
    <a
      href={item.href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={onNavigate}
      className={className}
    >
      {item.label}
    </a>
  );
}
