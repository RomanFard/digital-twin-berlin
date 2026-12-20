"use client";

import { useEffect, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";

export type CardTab = { id: string; label: string; content: ReactNode };

type Props = {
  title: string;
  tabs: CardTab[];
  active: string;
  onChange: (id: string) => void;
  open: boolean;
  onOpenChange: (open: boolean) => void;
};

const NAVY = "#0b3d6e";
const OPEN_WIDTH = 380;
const STRIP_WIDTH = 52;
const SHEET_EASE = "cubic-bezier(0.22, 1, 0.36, 1)";

const lightTheme = {
  "--text": "#0b2f55",
  "--text-light": "#5b7189",
  "--line": "#d5dee8",
  "--panel": "#ffffff",
  "--card": "#f4f7fa",
  "--card-2": "#eaf0f6",
  color: "#0b2f55",
} as CSSProperties;

function Hamburger() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden>
      <path
        d="M3 5h14M3 10h14M3 15h14"
        stroke={NAVY}
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden>
      <path
        d="M6 6l12 12M18 6L6 18"
        stroke={NAVY}
        strokeWidth="2"
        strokeLinecap="round"
        fill="none"
      />
    </svg>
  );
}

function useIsMobile() {
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 767px)");
    const update = () => setMobile(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);
  return mobile;
}

export default function RightCard({
  title,
  tabs,
  active,
  onChange,
  open,
  onOpenChange,
}: Props) {
  const current = tabs.find((t) => t.id === active) ?? tabs[0];
  const mobile = useIsMobile();

  const [expanded, setExpanded] = useState(false);
  const [dragging, setDragging] = useState(false);

  const sheetRef = useRef<HTMLDivElement | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const backdropRef = useRef<HTMLButtonElement | null>(null);

  const dragStartY = useRef(0);
  const dragStartHeight = useRef(60);
  const currentY = useRef(0);
  const currentHeight = useRef(60);
  const dragActive = useRef(false);
  const pendingDrag = useRef(false);

  useEffect(() => {
    if (open) return;
    const t = setTimeout(() => {
      setExpanded(false);
      if (sheetRef.current) sheetRef.current.style.height = "60dvh";
    }, 300);
    return () => clearTimeout(t);
  }, [open]);

  function closeSheet() {
    dragActive.current = false;
    pendingDrag.current = false;
    currentY.current = 0;
    setDragging(false);
    onOpenChange(false);
  }

  function beginDrag(y: number) {
    dragActive.current = true;
    dragStartY.current = y;
    dragStartHeight.current = expanded ? 100 : 60;
    currentY.current = 0;
    currentHeight.current = expanded ? 100 : 60;
    setDragging(true);
    if (sheetRef.current) sheetRef.current.style.transition = "none";
  }

  function onDragStart(e: React.TouchEvent) {
    if ((e.target as HTMLElement).closest("button")) return;
    const y = e.touches[0].clientY;
    const insideContent = scrollRef.current?.contains(e.target as Node);

    if (expanded && insideContent) {
      pendingDrag.current = true;
      dragActive.current = false;
      dragStartY.current = y;
      return;
    }

    if (scrollRef.current && scrollRef.current.scrollTop > 0) {
      dragActive.current = false;
      return;
    }

    beginDrag(y);
  }

  function onDragMove(e: React.TouchEvent) {
    const y = e.touches[0].clientY;

    if (pendingDrag.current && !dragActive.current) {
      const dy = y - dragStartY.current;
      const atTop = !scrollRef.current || scrollRef.current.scrollTop <= 0;
      if (atTop && dy > 8) {
        pendingDrag.current = false;
        beginDrag(y);
      } else if (!atTop || dy < 0) {
        dragStartY.current = y;
      }
      return;
    }

    if (!dragActive.current) return;
    const el = sheetRef.current;
    if (!el) return;

    const dy = y - dragStartY.current;
    const screenHeight = window.innerHeight;

    if (dy < 0) {
      const maxExpandPx = screenHeight * 0.32;
      const progress = Math.min(1, Math.abs(dy) / maxExpandPx);
      const newHeight =
        dragStartHeight.current + progress * (100 - dragStartHeight.current);
      currentHeight.current = newHeight;
      currentY.current = 0;
      el.style.height = `${newHeight}dvh`;
      el.style.transform = "translate3d(0, 0, 0)";
      if (backdropRef.current) backdropRef.current.style.opacity = "1";
    } else {
      const down = Math.min(dy, screenHeight);
      currentY.current = down;
      el.style.transform = `translate3d(0, ${down}px, 0)`;
      if (backdropRef.current) {
        backdropRef.current.style.opacity = String(Math.max(0, 1 - down / 400));
      }
    }
  }

  function onDragEnd() {
    pendingDrag.current = false;
    if (!dragActive.current) return;
    dragActive.current = false;
    setDragging(false);

    const el = sheetRef.current;
    if (!el) return;

    if (currentY.current > 120) {
      closeSheet();
      return;
    }

    const shouldExpand = currentHeight.current > 70;
    currentY.current = 0;
    currentHeight.current = shouldExpand ? 100 : 60;

    if (backdropRef.current) backdropRef.current.style.opacity = "1";

    el.style.transition = `height 280ms ${SHEET_EASE}, transform 280ms ${SHEET_EASE}`;
    el.style.height = shouldExpand ? "100dvh" : "60dvh";
    el.style.transform = "translate3d(0, 0, 0)";
    setExpanded(shouldExpand);
  }

  const tabsNav = (
    <nav className="mt-3 flex gap-2">
      {tabs.map((t) => {
        const on = t.id === current.id;
        return (
          <button
            key={t.id}
            onClick={() => onChange(t.id)}
            className="rounded-md px-3 py-1 text-sm font-medium"
            style={{
              background: on ? NAVY : "#ffffff",
              color: on ? "#ffffff" : NAVY,
              border: `1.5px solid ${NAVY}`,
            }}
          >
            {t.label}
          </button>
        );
      })}
    </nav>
  );

  if (mobile) {
    return (
      <>
        <button
          onClick={() => onOpenChange(true)}
          aria-label="Open menu"
          aria-hidden={open}
          style={lightTheme}
          className="fixed bottom-0 left-0 right-0 z-[998] flex h-14 items-center gap-3 rounded-t-2xl bg-white px-4 shadow-2xl"
        >
          <Hamburger />
          <span style={{ color: NAVY, fontWeight: 600, fontSize: 15 }}>
            {title}
          </span>
        </button>

        <button
          ref={backdropRef}
          type="button"
          aria-label="Close menu"
          onClick={closeSheet}
          className="fixed inset-0 z-[1000] bg-black/50"
          style={{
            opacity: open ? 1 : 0,
            pointerEvents: open ? "auto" : "none",
            transition: dragging ? "none" : "opacity 300ms ease-out",
          }}
        />

        <div
          ref={sheetRef}
          aria-hidden={!open}
          onTouchStart={onDragStart}
          onTouchMove={onDragMove}
          onTouchEnd={onDragEnd}
          onTouchCancel={onDragEnd}
          className="fixed bottom-0 left-0 right-0 z-[1001] flex flex-col rounded-t-2xl bg-white shadow-2xl"
          style={{
            ...lightTheme,
            height: expanded ? "100dvh" : "60dvh",
            maxHeight: "100dvh",
            transform: open ? "translate3d(0, 0, 0)" : "translate3d(0, 100%, 0)",
            transition: dragging
              ? "none"
              : `height 280ms ${SHEET_EASE}, transform 280ms ${SHEET_EASE}`,
            pointerEvents: open ? "auto" : "none",
            willChange: "transform, height",
          }}
        >
          <div className="select-none">
            <div className="mx-auto mt-1.5 h-1 w-10 rounded-full bg-slate-300" />
            <div className="flex items-center justify-between px-4 pt-2">
              <h2 className="text-lg font-semibold" style={{ color: NAVY }}>
                {title}
              </h2>
              <button
                onClick={closeSheet}
                aria-label="Close menu"
                className="flex h-9 w-9 items-center justify-center rounded-full active:bg-slate-100"
              >
                <CloseIcon />
              </button>
            </div>
            <div className="px-4 pb-3">{tabsNav}</div>
          </div>

          <div
            ref={scrollRef}
            className={
              "flex-1 px-4 pb-8 pt-3 [touch-action:pan-y] " +
              (dragging && !expanded
                ? "overflow-hidden"
                : "overflow-y-auto [overscroll-behavior:contain]")
            }
            style={{ borderTop: "1px solid #d5dee8" }}
          >
            {current.content}
          </div>
        </div>
      </>
    );
  }

  return (
    <aside
      style={{
        ...lightTheme,
        right: 16,
        top: 16,
        bottom: 16,
        width: open ? OPEN_WIDTH : STRIP_WIDTH,
        maxWidth: "calc(100% - 2rem)",
        borderRadius: 16,
        transition: "width 300ms ease-out",
      }}
      className="absolute z-[1000] overflow-hidden bg-white shadow-2xl"
    >
      <button
        onClick={() => onOpenChange(true)}
        aria-label="Open menu"
        className="absolute inset-0 flex flex-col items-center gap-4 pt-4"
        style={{
          opacity: open ? 0 : 1,
          pointerEvents: open ? "none" : "auto",
          transition: "opacity 200ms",
          cursor: "pointer",
          background: "transparent",
          border: "none",
        }}
      >
        <Hamburger />
        <span
          style={{
            writingMode: "vertical-rl",
            color: NAVY,
            fontWeight: 600,
            fontSize: 15,
            letterSpacing: 1,
          }}
        >
          {title}
        </span>
      </button>

      <div
        aria-hidden={!open}
        className="absolute flex flex-col"
        style={{
          right: 0,
          top: 0,
          bottom: 0,
          width: OPEN_WIDTH,
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
          transition: "opacity 200ms",
        }}
      >
        <header className="shrink-0 px-5 pb-3 pt-4">
          <div className="flex items-center justify-between">
            <h2 className="text-lg font-semibold" style={{ color: NAVY }}>
              {title}
            </h2>
            <button
              onClick={() => onOpenChange(false)}
              aria-label="Close menu"
              className="flex h-9 w-9 items-center justify-center rounded-lg hover:bg-slate-100"
            >
              <Hamburger />
            </button>
          </div>
          {tabsNav}
        </header>
        <div
          className="min-h-0 flex-1 overflow-y-auto px-4 py-3"
          style={{ borderTop: "1px solid #d5dee8" }}
        >
          {current.content}
        </div>
      </div>
    </aside>
  );
}