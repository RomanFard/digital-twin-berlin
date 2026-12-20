"use client";

import type { Row } from "./DistrictTable";

type Props = {
  rows: Row[];
  selectedCode: string | null;
  stage: "globe" | "city" | "district";
  onSelect: (code: string) => void;
  onBack: () => void;
};

const NAVY = "#0b3d6e";

export default function DistrictList({
  rows,
  selectedCode,
  stage,
  onSelect,
  onBack,
}: Props) {
  if (stage === "globe" || rows.length === 0) {
    return (
      <p className="text-sm" style={{ color: "#5b7189" }}>
        Click Berlin on the globe to see its districts.
      </p>
    );
  }

  return (
    <div style={{ color: NAVY, fontSize: 13 }}>
      <button
        onClick={onBack}
        style={{
          border: `1.5px solid ${NAVY}`,
          color: NAVY,
          background: "#ffffff",
          borderRadius: 6,
          padding: "2px 10px",
          fontSize: 12,
          cursor: "pointer",
          marginBottom: 8,
        }}
      >
        {stage === "district" ? "Back to Berlin" : "Back to globe"}
      </button>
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
              padding: "7px 8px",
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
  );
}