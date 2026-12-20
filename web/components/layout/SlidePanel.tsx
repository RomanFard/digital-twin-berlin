"use client";

import type { ReactNode } from "react";

type Props = {
  side: "left" | "right";
  open: boolean;
  title: string;
  width?: number;
  onClose?: () => void;
  children: ReactNode;
};

const ACCENT = "#2ee6b6";

export default function SlidePanel({
  side,
  open,
  title,
  width = 420,
  onClose,
  children,
}: Props) {
  const position = side === "left" ? "left-0 border-r" : "right-0 border-l";
  const hidden = side === "left" ? "-translate-x-full" : "translate-x-full";

  return (
    <aside
      aria-hidden={!open}
      style={{ width }}
      className={`absolute bottom-0 top-0 z-[1000] flex max-w-full flex-col border-line bg-panel shadow-2xl transition-transform duration-300 ease-out ${position} ${
        open ? "pointer-events-auto translate-x-0" : `pointer-events-none ${hidden}`
      }`}
    >
      <header className="flex shrink-0 items-center justify-between border-b border-line px-4 py-3">
        <h2 className="text-sm font-semibold" style={{ color: ACCENT }}>
          {title}
        </h2>
        {onClose && (
          <button
            onClick={onClose}
            className="rounded px-2 text-lg leading-none text-text-light hover:text-text"
            aria-label="Close"
          >
            ×
          </button>
        )}
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto p-3">{children}</div>
    </aside>
  );
}