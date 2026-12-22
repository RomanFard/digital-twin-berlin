export type NavLeaf = { key: string; href: string };

export type NavGroup = NavLeaf & { items: readonly NavLeaf[] };

export type NavItem = NavLeaf & { groups?: readonly NavGroup[] };

export const SITE_URL = "https://roman-fard.vercel.app";

// همه‌ی صفحه‌ها در سایت اصلی‌اند؛ آدرس نسبی را به آدرس کامل با زبان فعلی تبدیل می‌کند
export function siteHref(locale: string, href: string): string {
  return `${SITE_URL}/${locale}${href === "/" ? "" : href}`;
}

export const NAV_ITEMS: readonly NavItem[] = [
  { key: "home", href: "/" },
  { key: "projects", href: "/projects" },
  { key: "research", href: "/research" },
  { key: "services", href: "/services" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
];