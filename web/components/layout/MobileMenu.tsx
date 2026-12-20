"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useLocale, useTranslations } from "next-intl";
import { NAV_ITEMS, siteHref } from "./nav-items";

const CONTACTS = {
  telegram: "https://t.me/Roman_Fard",
  whatsapp: "https://wa.me/989180048482",
  email: "mailto:Roman.fard@gmail.com",
};

const RESET_DELAY_MS = 350;
const ROW =
  "flex h-[45px] w-full items-center justify-between px-4 text-start text-[16px] font-normal transition-colors";
const SUB_ROW =
  "flex h-[45px] w-full items-center justify-between px-8 text-start text-[15px] font-normal transition-colors";
const RED = "text-[#d94a3a]";
const LINE = "border-[#bdbdbd]";

function PlusMinus({ open }: { open: boolean }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={3.2}
      strokeLinecap="butt"
      className="h-5 w-5 shrink-0"
      aria-hidden="true"
    >
      <path d="M5 12h14" />
      <path
        d="M12 5v14"
        className={`origin-center transition-transform duration-300 [transform-box:fill-box] ${
          open ? "scale-y-0" : "scale-y-100"
        }`}
      />
    </svg>
  );
}

function Collapse({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <div
      className={`grid transition-[grid-template-rows,visibility] duration-300 ease-out ${
        open ? "visible grid-rows-[1fr]" : "invisible grid-rows-[0fr]"
      }`}
    >
      <div className="overflow-hidden">{children}</div>
    </div>
  );
}

function ViewAll({
  href,
  label,
  level,
}: {
  href: string;
  label: string;
  level: "group" | "leaf";
}) {
  return (
    <a
      href={href}
      className={`flex h-[45px] items-center border-t border-[#444] pe-8 text-[15px] transition-colors hover:text-[#e63b2e] ${
        level === "leaf" ? "ps-12" : "ps-8"
      }`}
    >
      {label}
    </a>
  );
}

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 1.8,
  strokeLinecap: "round" as const,
  strokeLinejoin: "round" as const,
  className: "h-[18px] w-[18px]",
  "aria-hidden": true,
};

const TelegramIcon = (
  <svg {...iconProps}>
    <path d="M22 3 2 10.5l6.5 2.5L11 20l3.2-4 5 3.8L22 3Z" />
    <path d="M8.5 13 22 3" />
  </svg>
);

const WhatsAppIcon = (
  <svg {...iconProps}>
    <path d="M3 21l1.6-4.8A9 9 0 1 1 8 19.6L3 21Z" />
    <path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1.5-1.5-2-1-1 .8c-1-.4-2.1-1.5-2.5-2.5l.8-1-1-2L9 8.5Z" />
  </svg>
);

const MailIcon = (
  <svg {...iconProps}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 7 8.5 6.5L20.5 7" />
  </svg>
);

export default function MobileMenu() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [openItem, setOpenItem] = useState<string | null>(null);
  const [openGroup, setOpenGroup] = useState<string | null>(null);

  const close = () => setOpen(false);
  const toggleItem = (key: string) => {
    setOpenItem((cur) => (cur === key ? null : key));
    setOpenGroup(null);
  };
  const toggleGroup = (key: string) => {
    setOpenGroup((cur) => (cur === key ? null : key));
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  useEffect(() => {
    if (open) return;
    const id = setTimeout(() => {
      setOpenItem(null);
      setOpenGroup(null);
    }, RESET_DELAY_MS);
    return () => clearTimeout(id);
  }, [open]);

  const contactLinks = [
    { label: "Telegram", href: CONTACTS.telegram, icon: TelegramIcon, external: true },
    { label: "WhatsApp", href: CONTACTS.whatsapp, icon: WhatsAppIcon, external: true },
    { label: "Email", href: CONTACTS.email, icon: MailIcon, external: false },
  ];

  return (
    <div className="lg:hidden">
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={t("menu")}
        aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center text-header-fg transition hover:opacity-60"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          className="h-7 w-7"
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M3.75 6.75h16.5M3.75 12h16.5M3.75 17.25h16.5"
          />
        </svg>
      </button>

      <div
        onClick={close}
        aria-hidden="true"
        className={`fixed inset-0 z-[1100] bg-black/50 backdrop-blur-sm transition-opacity duration-300 ${
          open ? "visible opacity-100" : "invisible opacity-0"
        }`}
      />

      <aside
        role="dialog"
        aria-modal="true"
        aria-label={t("menu")}
        className={`fixed inset-y-0 start-0 z-[1101] flex h-[100dvh] w-[92%] max-w-[420px] flex-col bg-header-bg text-header-fg shadow-2xl transition-transform duration-300 ${
          open ? "visible translate-x-0" : "invisible -translate-x-full"
        }`}
      >
        <div
          className={`flex h-[52px] shrink-0 items-center justify-between border-b ${LINE} px-4`}
        >
          <span
            className="text-[24px] font-extrabold leading-none tracking-tight"
            style={{ color: "#d83232" }}
          >
            Roman Fard
          </span>
          <button
            type="button"
            onClick={close}
            aria-label={t("close")}
            className="flex h-10 w-10 items-center justify-center transition hover:opacity-60"
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2.2}
              className="h-6 w-6"
              aria-hidden="true"
            >
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        </div>

        <nav className="min-h-0 flex-1 overflow-y-auto">
          <ul>
            {NAV_ITEMS.map((i) => {
              const itemOpen = openItem === i.key;
              return (
                <li key={i.key} className={`border-b ${LINE}`}>
                  {i.groups ? (
                    <>
                      <button
                        type="button"
                        aria-expanded={itemOpen}
                        onClick={() => toggleItem(i.key)}
                        className={`${ROW} ${itemOpen ? RED : ""}`}
                      >
                        <span>{t(i.key)}</span>
                        <PlusMinus open={itemOpen} />
                      </button>

                      <Collapse open={itemOpen}>
                        <div className="bg-[#555] text-white">
                          <ul>
                            {i.groups.map((g) => {
                              const groupOpen = openGroup === g.key;
                              return (
                                <li
                                  key={g.key}
                                  className="border-b border-[#444] last:border-b-0"
                                >
                                  <button
                                    type="button"
                                    aria-expanded={groupOpen}
                                    onClick={() => toggleGroup(g.key)}
                                    className={`${SUB_ROW} ${groupOpen ? RED : ""}`}
                                  >
                                    <span>{t(g.key)}</span>
                                    <PlusMinus open={groupOpen} />
                                  </button>

                                  <Collapse open={groupOpen}>
                                    <ul className="border-t border-[#444]">
                                      {g.items.map((leaf) => (
                                        <li key={leaf.key}>
                                          <a
                                            href={siteHref(locale, leaf.href)}
                                            className="flex h-[45px] items-center border-b border-[#444] pe-8 ps-12 text-[15px] transition-colors last:border-b-0 hover:text-[#e63b2e]"
                                          >
                                            {t(leaf.key)}
                                          </a>
                                        </li>
                                      ))}
                                    </ul>
                                    <ViewAll
                                      href={siteHref(locale, g.href)}
                                      label={t("viewAll", { name: t(g.key) })}
                                      level="leaf"
                                    />
                                  </Collapse>
                                </li>
                              );
                            })}
                          </ul>
                          <ViewAll
                            href={siteHref(locale, i.href)}
                            label={t("viewAll", { name: t(i.key) })}
                            level="group"
                          />
                        </div>
                      </Collapse>
                    </>
                  ) : (
                    <a
                      href={siteHref(locale, i.href)}
                      className={`${ROW} hover:text-[#e63b2e]`}
                    >
                      {t(i.key)}
                    </a>
                  )}
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="shrink-0 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] pt-4">
          <p className="mb-3 text-[14px] font-normal uppercase">{t("contact")}</p>
          <div className="flex gap-5">
            {contactLinks.map((c) => (
              <a
                key={c.label}
                href={c.href}
                aria-label={c.label}
                {...(c.external
                  ? { target: "_blank", rel: "noopener noreferrer" }
                  : {})}
                className="flex h-[30px] w-[30px] items-center justify-center rounded-full bg-[#e6e6e6] text-black transition hover:opacity-70"
              >
                {c.icon}
              </a>
            ))}
          </div>
        </div>
      </aside>
    </div>
  );
}