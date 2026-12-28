"use client";

import { useLocale } from "next-intl";
import { Link, usePathname } from "@/i18n/navigation";
import { routing } from "@/i18n/routing";

export default function LanguageSwitch() {
  const locale = useLocale();
  const pathname = usePathname();

  return (
    <div
      role="group"
      aria-label="Language"
      className="flex items-center gap-1 text-[13px] font-semibold"
    >
      {routing.locales.map((l) => (
        <Link
          key={l}
          href={pathname}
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
  );
}
