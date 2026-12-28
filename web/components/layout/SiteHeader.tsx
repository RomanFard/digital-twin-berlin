import { getLocale, getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import { siteHref } from "./nav-items";
import DesktopNav from "./DesktopNav";
import MobileMenu from "./MobileMenu";
import ShareMenu from "./ShareMenu";

export default async function SiteHeader() {
  const locale = await getLocale();
  const t = await getTranslations("Metadata");
  const shade = await getTranslations("shadePriority");

  return (
    <header className="relative shrink-0 border-b border-header-border bg-header-bg text-header-fg">
      <h1 className="sr-only">{t("title")}</h1>
      <div className="grid h-16 grid-cols-[1fr_auto_1fr] items-center px-4 lg:h-[76px] lg:px-8">
        <div className="flex items-center gap-2">
          <MobileMenu />
          <DesktopNav />
          <Link
            href="/shade-priority"
            className="border border-header-border px-2 py-1 text-[12px] font-semibold lg:hidden"
          >
            {shade("navShort")}
          </Link>
        </div>

        <a
          href={siteHref(locale, "/")}
          className="flex items-center justify-center"
        >
          <img
            src="/logo.png"
            alt="Roman Fard"
            className="h-8 w-auto object-contain lg:h-10"
          />
        </a>

        <div className="flex items-center justify-end gap-3">
          <Link
            href="/shade-priority"
            className="hidden border border-header-border px-3 py-1.5 text-[13px] font-semibold transition hover:bg-black/5 lg:block"
          >
            {shade("navLabel")}
          </Link>
          <div
            role="group"
            aria-label="Language"
            className="flex items-center gap-1 text-[13px] font-semibold"
          >
            {routing.locales.map((l) => (
              <Link
                key={l}
                href="/"
                locale={l}
                aria-current={l === locale ? "true" : undefined}
                className={
                  "px-2 py-1 transition " +
                  (l === locale
                    ? "text-header-fg underline underline-offset-4"
                    : "text-header-muted hover:text-header-fg")
                }
              >
                {l.toUpperCase()}
              </Link>
            ))}
          </div>
          <div className="hidden lg:block">
            <ShareMenu />
          </div>
        </div>
      </div>
    </header>
  );
}