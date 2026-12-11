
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

  const p = navigationSchema.safeParse(
    (q.data.live as { items?: unknown } | null)?.items,
  );
  if (!p.success) return null;

  const items = p.data.filter((i) => !i.hidden);

  // Desktop: show every visible navigation item as a flat horizontal link.
  if (!mobile) {
    return (
      <>
        {items.map((item) => (
          <MenuLink
            key={item.id}
            item={item}
            onNavigate={onNavigate}
            mobile={false}
          />
        ))}
      </>
    );
  }

  // Mobile: keep parent items and their children grouped.
  return (
    <>
      {items
        .filter((i) => !i.parent)
        .map((i) => (
          <div key={i.id} className="py-2">
            {items.some((c) => c.parent === i.id) ? (
              <details>
                <summary className="cursor-pointer rounded-md px-3 py-2 text-sm font-medium">
                  {i.label}
                </summary>
                <div className="pl-4">
                  {safeNavigationUrl(i.href) && (
                    <MenuLink
                      item={i}
                      onNavigate={onNavigate}
                      mobile={true}
                    />
                  )}
                  {items
                    .filter((c) => c.parent === i.id)
                    .map((c) => (
                      <MenuLink
                        key={c.id}
                        item={c}
                        onNavigate={onNavigate}
                        mobile={true}
                      />
                    ))}
                </div>
              </details>
            ) : (
              <MenuLink
                item={i}
                onNavigate={onNavigate}
                mobile={true}
              />
            )}
          </div>
        ))}
    </>
  );
}

function MenuLink({
  item,
  onNavigate,
  mobile,
}: {
  item: MenuItem;
  onNavigate: (() => void) | undefined;
  mobile: boolean;
}) {
  if (!safeNavigationUrl(item.href)) return null;

  const className = mobile
    ? "flex min-h-11 items-center rounded-md px-3 py-2 text-sm font-medium hover:bg-soft"
    : "flex min-h-11 items-center whitespace-nowrap rounded-md px-1.5 py-2 text-xs font-medium hover:bg-soft";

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
