"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";

const glyph = "h-[18px] w-[18px]";

function TriggerIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      className="h-5 w-5"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d="M4 5h16v11H9l-5 4V5Z" />
    </svg>
  );
}

const MailIcon = (
  <svg
    viewBox="0 0 24 24"
    className={glyph}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    aria-hidden="true"
  >
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3.5 7 8.5 6.5L20.5 7" />
  </svg>
);

const TelegramIcon = (
  <svg
    viewBox="0 0 24 24"
    className={glyph}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M21 4 3 11l6 2 2 6 3-4 5 4 2-15Z" />
  </svg>
);

const WhatsAppIcon = (
  <svg
    viewBox="0 0 24 24"
    className={glyph}
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M3 21l1.6-4.8A8.5 8.5 0 1 1 8 19.5L3 21Z" />
  </svg>
);

const items: {
  label: string;
  href: string;
  icon: ReactNode;
  external: boolean;
}[] = [
  { label: "Email", href: "mailto:Roman.fard@gmail.com", icon: MailIcon, external: false },
  { label: "Telegram", href: "https://t.me/Roman_Fard", icon: TelegramIcon, external: true },
  { label: "WhatsApp", href: "https://wa.me/989180048482", icon: WhatsAppIcon, external: true },
];

export default function ShareMenu() {
  const t = useTranslations("Nav");
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pointerType = useRef("mouse");

  const cancelClose = () => {
    if (closeTimer.current) clearTimeout(closeTimer.current);
  };
  const scheduleClose = () => {
    cancelClose();
    closeTimer.current = setTimeout(() => setOpen(false), 200);
  };

  useEffect(() => () => cancelClose(), []);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className="flex items-center"
      onPointerDown={(e) => {
        pointerType.current = e.pointerType;
      }}
      onPointerEnter={(e) => {
        pointerType.current = e.pointerType;
        if (e.pointerType === "mouse") {
          cancelClose();
          setOpen(true);
        }
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === "mouse") scheduleClose();
      }}
    >
      <button
        type="button"
        aria-label={t("contact")}
        aria-expanded={open}
        aria-haspopup="true"
        onClick={() => {
          if (pointerType.current === "mouse") setOpen(true);
          else setOpen((o) => !o);
        }}
        className="flex h-10 items-center justify-center bg-header-fg px-5 text-header-bg transition hover:opacity-80"
      >
        <TriggerIcon />
      </button>

      <div
        className={`absolute right-4 top-full z-50 transition duration-200 lg:right-8 ${
          open
            ? "visible translate-y-0 opacity-100"
            : "invisible -translate-y-1 opacity-0"
        }`}
      >
        <div className="flex gap-2 rounded-b-md bg-header-fg px-3 py-1.5 shadow-lg">
          {items.map((item) => (
            <a
              key={item.label}
              href={item.href}
              aria-label={`Contact via ${item.label}`}
              {...(item.external
                ? { target: "_blank", rel: "noopener noreferrer" }
                : {})}
              className="flex h-8 w-8 items-center justify-center rounded-full bg-header-bg text-header-fg transition hover:opacity-80"
            >
              {item.icon}
            </a>
          ))}
        </div>
      </div>
    </div>
  );
}