import { getTranslations } from "next-intl/server";
import { Link } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";
import HomeClient from "@/components/layout/HomeClient";

export default async function HomePage() {
  const t = await getTranslations("Metadata");

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 shrink-0 items-center justify-between border-b border-line bg-panel px-4">
        <h1 className="text-lg font-semibold text-text">{t("title")}</h1>
        <nav className="flex items-center gap-2">
          {routing.locales.map((locale) => (
            <Link
              key={locale}
              href="/"
              locale={locale}
              className="rounded px-2 py-1 text-sm text-text-light hover:text-accent"
            >
              {locale.toUpperCase()}
            </Link>
          ))}
        </nav>
      </header>
      <div className="flex min-h-0 flex-1">
        <HomeClient />
      </div>
    </div>
  );
}