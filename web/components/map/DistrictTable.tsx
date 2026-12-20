"use client";

import { useState } from "react";

export type Row = {
  code: string;
  name: string;
  areaKm2: number;
  color: string;
};

type Props = {
  rows: Row[];
  selectedCode: string | null;
  onSelect: (code: string) => void;
  onBack: () => void;
  backLabel: string;
};

const NAVY = "#0b3d6e";
const OPEN_WIDTH = 270;
const STRIP_WIDTH = 48;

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

export default function DistrictTable({
  rows,
  selectedCode,
  onSelect,
  onBack,
  backLabel,
}: Props) {
  const [open, setOpen] = useState(true);

  return (
    <div
      style={{
        position: "fixed",
        bottom: 16,
        left: 16,
        width: open ? OPEN_WIDTH : STRIP_WIDTH,
        maxHeight: "calc(100vh - 120px)",
        zIndex: 30,
        background: "#ffffff",
        borderRadius: 16,
        boxShadow: "0 10px 30px rgba(0,0,0,0.35)",
        color: NAVY,
        fontSize: 13,
        overflow: "hidden",
        transition: "width 300ms ease-out",
      }}
    >
      <div
        onClick={() => setOpen(true)}
        role="button"
        aria-label="Open districts"
        style={{
          position: open ? "absolute" : "relative",
          top: 0,
          left: 0,
          width: STRIP_WIDTH,
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 8,
          padding: "10px 0 12px",
          opacity: open ? 0 : 1,
          pointerEvents: open ? "none" : "auto",
          transition: "opacity 200ms",
          cursor: "pointer",
        }}
      >
        <Hamburger />
        {rows.map((r) => (
          <span
            key={r.code}
            title={r.name}
            style={{
              width: 16,
              height: 16,
              borderRadius: 4,
              background: r.color,
              outline: selectedCode === r.code ? `2px solid ${NAVY}` : "none",
              outlineOffset: 2,
            }}
          />
        ))}
      </div>

      <div
        aria-hidden={!open}
        style={{
          position: open ? "relative" : "absolute",
          top: 0,
          left: 0,
          width: OPEN_WIDTH,
          display: "flex",
          flexDirection: "column",
          maxHeight: "calc(100vh - 120px)",
          opacity: open ? 1 : 0,
          pointerEvents: open ? "auto" : "none",
          transition: "opacity 200ms",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            padding: "12px 14px 8px",
          }}
        >
          <span style={{ fontWeight: 600, fontSize: 15 }}>Districts</span>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <button
              onClick={onBack}
              style={{
                border: `1.5px solid ${NAVY}`,
                color: NAVY,
                background: "#ffffff",
                borderRadius: 6,
                padding: "2px 8px",
                fontSize: 12,
                cursor: "pointer",
              }}
            >
              {backLabel}
            </button>
            <button
              onClick={() => setOpen(false)}
              aria-label="Close districts"
              style={{
                width: 32,
                height: 32,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                background: "transparent",
                border: "none",
                borderRadius: 8,
                cursor: "pointer",
              }}
            >
              <Hamburger />
            </button>
          </div>
        </div>
        <div style={{ overflowY: "auto", padding: "0 8px 10px" }}>
          {rows.map((r) => {
            const on = selectedCode === r.code;
            return (
              <div
                key={r.code}
                onClick={() => onSelect(r.code)}
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "6px 8px",
                  borderRadius: 8,
                  cursor: "pointer",
                  background: on ? "#e3edf7" : "transparent",
                  fontWeight: on ? 600 : 400,
                }}
              >
                <span
                  style={{
                    width: 14,
                    height: 14,
                    borderRadius: 3,
                    background: r.color,
                    flexShrink: 0,
                  }}
                />
                <span style={{ flex: 1 }}>{r.name}</span>
                <span style={{ color: "#5b7189" }}>{r.areaKm2.toFixed(1)} km2</span>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}