"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useLocale, useTranslations } from "next-intl";
import { NAV_ITEMS, siteHref, type NavItem } from "./nav-items";

const CLOSE_DELAY_MS = 150;
const items = NAV_ITEMS.filter((item) => item.key !== "contact");
const UNDERLINE =
  "absolute inset-x-0 bottom-0 h-0.5 origin-left bg-current transition-transform duration-300 ease-out";
const PANEL =
  "fixed z-40 overflow-y-auto border-t border-header-border bg-header-bg text-header-fg transition-opacity duration-200";

export default function DesktopNav() {
  const t = useTranslations("Nav");
  const locale = useLocale();
  const navRef = useRef<HTMLElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [openKey, setOpenKey] = useState<string | null>(null);
  const [activeGroup, setActiveGroup] = useState<string | null>(null);
  const [panelTop, setPanelTop] = useState(0);

  const close = useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    setOpenKey(null);
    setActiveGroup(null);
  }, []);

  const scheduleClose = () => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(close, CLOSE_DELAY_MS);
  };

  const open = (item: NavItem) => {
    if (timer.current) clearTimeout(timer.current);
    setActiveGroup(null);
    if (!item.groups) {
      setOpenKey(null);
      return;
    }
    const header = navRef.current?.closest("header");
    setPanelTop(header?.getBoundingClientRect().bottom ?? 0);
    setOpenKey(item.key);
  };

  useEffect(() => {
    if (!openKey) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") close();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openKey, close]);

  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  return (
    <>
      <nav ref={navRef} className="hidden lg:block" aria-label="Main">
        <ul className="flex items-center gap-8">
          {items.map((item) => {
            const isOpen = openKey === item.key;
            const visibility = isOpen
              ? "visible opacity-100"
              : "invisible opacity-0";
            const group = isOpen
              ? item.groups?.find((g) => g.key === activeGroup)
              : undefined;

            return (
              <li
                key={item.key}
                className="group flex h-[76px] items-center"
                onMouseEnter={() => open(item)}
                onMouseLeave={scheduleClose}
              >
                <a
                  href={siteHref(locale, item.href)}
                  className="block text-[14px] font-medium text-header-fg"
                >
                  <span className="relative inline-block pb-1">
                    {t(item.key)}
                    <span
                      aria-hidden="true"
                      className={`${UNDERLINE} ${
                        isOpen
                          ? "scale-x-100"
                          : "scale-x-0 group-hover:scale-x-100"
                      }`}
                    />
                  </span>
                </a>

                {item.groups && (
                  <div
                    style={{
                      top: panelTop,
                      height: `calc(100vh - ${panelTop}px)`,
                    }}
                    className={`${PANEL} start-0 w-72 ${visibility}`}
                  >
                    <ul className="py-5">
                      {item.groups.map((g) => (
                        <li key={g.key}>
                          <a
                            href={siteHref(locale, g.href)}
                            onMouseEnter={() => setActiveGroup(g.key)}
                            className={`group/row flex items-center justify-between px-7 py-3 text-[14px] font-semibold ${
                              g.key === activeGroup ? "bg-black/5" : ""
                            }`}
                          >
                            <span className="relative inline-block pb-1">
                              {t(g.key)}
                              <span
                                aria-hidden="true"
                                className={`${UNDERLINE} ${
                                  g.key === activeGroup
                                    ? "scale-x-100"
                                    : "scale-x-0 group-hover/row:scale-x-100"
                                }`}
                              />
                            </span>
                            <svg
                              viewBox="0 0 24 24"
                              fill="none"
                              stroke="currentColor"
                              strokeWidth={2.2}
                              className="h-4 w-4"
                              aria-hidden="true"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M8.25 4.5l7.5 7.5-7.5 7.5"
                              />
                            </svg>
                          </a>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {group && (
                  <div
                    style={{
                      top: panelTop,
                      height: `calc(100vh - ${panelTop}px)`,
                    }}
                    className={`${PANEL} start-72 w-[520px] border-s ${visibility}`}
                  >
                    <div className="flex min-h-full flex-col gap-6 px-8 pb-8 pt-6">
                      <a
                        href={siteHref(locale, group.href)}
                        className="group/btn relative block overflow-hidden border border-header-border px-4 py-2.5 text-center text-[14px] font-bold"
                      >
                        <span
                          aria-hidden="true"
                          className="absolute inset-0 origin-left scale-x-0 bg-[#FFD400] transition-transform duration-500 ease-out group-hover/btn:scale-x-100"
                        />
                        <span className="relative">
                          {t("viewAll", { name: t(group.key) })}
                        </span>
                      </a>

                      <ul className="space-y-3">
                        {group.items.map((leaf) => (
                          <li key={leaf.key}>
                            <a
                              href={siteHref(locale, leaf.href)}
                              className="group/item text-[14px]"
                            >
                              <span className="relative inline-block pb-0.5">
                                {t(leaf.key)}
                                <span
                                  aria-hidden="true"
                                  className="absolute inset-x-0 bottom-0 h-px origin-left scale-x-0 bg-current transition-transform duration-300 ease-out group-hover/item:scale-x-100"
                                />
                              </span>
                            </a>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      </nav>

      <div
        aria-hidden="true"
        style={{ top: panelTop }}
        onClick={close}
        className={`fixed inset-x-0 bottom-0 z-30 hidden bg-black/50 backdrop-blur-[6px] transition-opacity duration-200 lg:block ${
          openKey ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
      />
    </>
  );
}