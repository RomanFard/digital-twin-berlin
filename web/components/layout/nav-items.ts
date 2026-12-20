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
  {
    key: "projects",
    href: "/projects",
    groups: [
      {
        key: "digitalTwin",
        href: "/projects?category=digital-twin",
        items: [
          { key: "treeTwin", href: "/projects/tree-digital-twin" },
          { key: "spatialApi", href: "/projects/spatial-api" },
          { key: "unrealVisuals", href: "/projects/unreal-visuals" },
          { key: "conceptNote", href: "/projects/concept-note" },
          { key: "geoSofia", href: "/projects/geovision" },
          { key: "treeIdentity", href: "/projects/tree-identity" },
        ],
      },
      {
        key: "urbanDesign",
        href: "/projects?category=urban-design",
        items: [
          { key: "propertyAudit", href: "/projects/district-2-audit" },
          { key: "hadiPlans", href: "/projects/hadi-plans" },
          { key: "jorghanPlan", href: "/projects/jorghan-plan" },
          { key: "municipalDesign", href: "/projects/municipal-design" },
        ],
      },
      {
        key: "architecture",
        href: "/projects?category=architecture",
        items: [{ key: "fekrkade", href: "/projects/fekrkade" }],
      },
      {
        key: "productDesign",
        href: "/projects?category=product-design",
        items: [{ key: "generator", href: "/projects/gas-generator" }],
      },
    ],
  },
  { key: "research", href: "/research" },
  { key: "services", href: "/services" },
  { key: "about", href: "/about" },
  { key: "contact", href: "/contact" },
];