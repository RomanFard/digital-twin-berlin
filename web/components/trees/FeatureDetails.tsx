"use client";

import type { Feature } from "@/types/tree";

type Props = {
  feature: Feature | null;
  onClose: () => void;
};

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-light">{label}</dt>
      <dd className="text-right text-text">{value}</dd>
    </div>
  );
}

export default function FeatureDetails({ feature, onClose }: Props) {
  if (!feature) return null;

  const a = feature.attributes;
  const mainTitle = String(a.art_dtsch ?? a.name ?? feature.feature_id);
  const subTitle = a.art_bot ? String(a.art_bot) : "";

  let age = "-";
  if (a.pflanzjahr) {
    const year = parseInt(String(a.pflanzjahr));
    if (!isNaN(year)) age = `${2026 - year} years`;
  }

  let diameter = "-";
  if (a.stammumfg) {
    diameter = `${(Number(a.stammumfg) / Math.PI).toFixed(1)} cm`;
  }

  return (
    <div className="rounded-lg border border-line bg-panel p-3 shadow-lg">
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-text">Feature Details</h3>
        <button
          onClick={onClose}
          className="text-text-light hover:text-text"
          aria-label="Close"
        >
          ✕
        </button>
      </div>

      <div className="mb-1 flex items-center gap-2">
        <span className="flex h-6 w-6 items-center justify-center rounded bg-accent-soft text-xs font-bold text-accent">
          {feature.type_code.charAt(0).toUpperCase()}
        </span>
        <span className="truncate text-sm font-medium text-text">{mainTitle}</span>
      </div>
      {subTitle && <div className="mb-2 text-xs italic text-text-light">{subTitle}</div>}

      <div className="space-y-2 text-xs">
        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            Location
          </div>
          <dl className="space-y-0.5">
            <Row label="Longitude" value={feature.lon.toFixed(6)} />
            <Row label="Latitude" value={feature.lat.toFixed(6)} />
            {a.bezirk ? <Row label="Bezirk" value={String(a.bezirk)} /> : null}
          </dl>
        </div>

        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            Tree Info
          </div>
          <dl className="space-y-0.5">
            {a.art_dtsch ? <Row label="German Name" value={String(a.art_dtsch)} /> : null}
            {a.art_bot ? <Row label="Scientific Name" value={String(a.art_bot)} /> : null}
            {a.gattung ? <Row label="Genus" value={String(a.gattung)} /> : null}
            {a.art_gruppe ? <Row label="Group" value={String(a.art_gruppe)} /> : null}
          </dl>
        </div>

        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            Dimensions
          </div>
          <dl className="space-y-0.5">
            {a.stammumfg ? (
              <>
                <Row label="Trunk Circumference" value={`${a.stammumfg} cm`} />
                <Row label="Trunk Diameter" value={diameter} />
              </>
            ) : null}
            {a.baumhoehe ? <Row label="Height" value={`${a.baumhoehe} m`} /> : null}
            {a.kronedurch ? <Row label="Crown Diameter" value={`${a.kronedurch} m`} /> : null}
            {a.standalter ? <Row label="Estimated Age" value={`${a.standalter} years`} /> : null}
          </dl>
        </div>

        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            Dates
          </div>
          <dl className="space-y-0.5">
            {a.pflanzjahr ? (
              <>
                <Row label="Planting Year" value={String(a.pflanzjahr)} />
                <Row label="Calculated Age" value={age} />
              </>
            ) : null}
            {feature.last_updated ? (
              <Row
                label="Last Updated"
                value={new Date(feature.last_updated).toLocaleDateString("en-US")}
              />
            ) : null}
          </dl>
        </div>

        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            Identifier
          </div>
          <span className="break-all rounded bg-card-2 px-1.5 py-0.5 text-[10px] text-text">
            {feature.feature_id}
          </span>
        </div>
      </div>
    </div>
  );
}