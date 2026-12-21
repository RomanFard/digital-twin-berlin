"use client";

import { useEffect, useState } from "react";
import { useLocale } from "next-intl";
import type { Feature } from "@/types/tree";
import { PROTECTION_LABELS, REASON_TEXTS, CAVEAT } from "@/lib/protection-codes";
const RULES_URL = "http://127.0.0.1:8001/api/rules/explain";
const PROTECTION_URL = "http://127.0.0.1:8001/api/protection";


function ProtectionInfo({ featureId, p, r }: { featureId: string; p?: string; r?: string }) {
  const locale = useLocale();
  const lang = locale === "de" ? "de" : locale === "fa" ? "fa" : "en";
  const [data, setData] = useState<{ label: string; reason: string; caveat?: string } | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const [lawText, setLawText] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setData(null);
    setError(false);
    setOpen(false);
    if (p && r) {
      setData({
        label: PROTECTION_LABELS[p]?.[lang] ?? p,
        reason: REASON_TEXTS[r]?.[lang] ?? r,
        caveat: CAVEAT[lang],
      });
      return () => { cancelled = true; };
    }
    fetch(`${PROTECTION_URL}/${encodeURIComponent(featureId)}`)
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((d) => {
        if (!cancelled) setData(d);
      })
      .catch(() => {
        if (!cancelled) setError(true);
      });
    return () => {
      cancelled = true;
    };
  }, [featureId, p, r, lang]);

  const toggle = () => {
    const next = !open;
    setOpen(next);
    if (next && lawText === null) {
      fetch("/data/baumschvo_par2.txt")
        .then((res) => (res.ok ? res.text() : Promise.reject(res.status)))
        .then(setLawText)
        .catch(() => setLawText("Law text could not be loaded."));
    }
  };

  if (error) return <div className="text-xs text-text-light">Protection status not available</div>;
  if (!data) return <div className="text-xs text-text-light">Protection: loading...</div>;

  return (
    <div className="rounded border border-line bg-card-2 p-2 text-xs">
      <button
        onClick={toggle}
        className="flex w-full items-start justify-between gap-2 text-left"
        aria-expanded={open}
      >
        <span className="min-w-0">
          <span className="block font-medium text-text">{data.label}</span>
          <span className="mt-0.5 block text-text">{data.reason}</span>
        </span>
        <span className="text-text-light">{open ? "▲" : "▼"}</span>
      </button>
      {data.caveat ? (
        <div className="mt-1 break-words text-[10px] text-text-light">{data.caveat}</div>
      ) : null}
      {open && (
        <div className="mt-2 border-t border-line pt-2">
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            BaumSchVO Berlin, § 2
          </div>
          <pre className="max-h-64 overflow-y-auto whitespace-pre-wrap break-words text-[11px] leading-snug text-text">
            {lawText ?? "Loading..."}
          </pre>
        </div>
      )}
    </div>
  );
}
const speciesCache = new Map<string, { src: string; page: string } | null>();

function cleanName(name: string): string {
  return name
    .replace(/'[^']*'/g, "")
    .replace(/\s+x\s+/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function lookupImage(title: string) {
  const res = await fetch(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(
      title.replace(/ /g, "_")
    )}`
  );
  if (!res.ok) return null;
  const d = await res.json();
  if (!d.thumbnail?.source) return null;
  return {
    src: d.thumbnail.source as string,
    page: (d.content_urls?.desktop?.page as string) ?? "",
  };
}

function SpeciesImage({ latin, genus }: { latin: string; genus: string }) {
  const [img, setImg] = useState<{ src: string; page: string } | null | undefined>(undefined);

  useEffect(() => {
    let cancelled = false;
    const full = cleanName(latin);
    const key = full || genus;
    if (!key) {
      setImg(null);
      return;
    }
    if (speciesCache.has(key)) {
      setImg(speciesCache.get(key) ?? null);
      return;
    }
    setImg(undefined);
    (async () => {
      let found: { src: string; page: string } | null = null;
      try {
        if (full) found = await lookupImage(full);
        if (!found && genus) found = await lookupImage(genus);
      } catch {
        found = null;
      }
      speciesCache.set(key, found);
      if (!cancelled) setImg(found);
    })();
    return () => {
      cancelled = true;
    };
  }, [latin, genus]);

  if (img === undefined) {
    return <div className="mb-2 h-32 animate-pulse rounded bg-card-2" />;
  }
  if (img === null) {
    return (
      <div className="mb-2 flex h-32 items-center justify-center rounded bg-card-2 text-4xl">
        🌳
      </div>
    );
  }
  return (
    <div className="mb-2">
      <img
        src={img.src}
        alt={latin}
        className="h-32 w-full rounded object-cover"
        loading="lazy"
      />
      <div className="mt-0.5 text-[10px] text-text-light">
        Photo: Wikipedia / Wikimedia Commons
        {img.page ? (
          <>
            {" "}
            (
            <a href={img.page} target="_blank" rel="noreferrer" className="underline">
              source
            </a>
            )
          </>
        ) : null}
      </div>
    </div>
  );
}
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
function RootInfo({ featureId, species, crown }: { featureId: string; species: string; crown?: number | null }) {
  const locale = useLocale();
  const lang = locale === "de" ? "de" : locale === "fa" ? "fa" : "en";
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState(false);
  const [loading, setLoading] = useState(false);

  const run = () => {
    setLoading(true);
    setError(false);
    setData(null);
    fetch(RULES_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        feature_id: featureId,
        violation_type: "root_damage",
        species,
        language: lang,
        standard_section: "4.10",
        crown_diameter: crown ?? null,
      }),
    })
      .then((res) => (res.ok ? res.json() : Promise.reject(res.status)))
      .then((d) => setData(d))
      .catch(() => setError(true))
      .finally(() => setLoading(false));
  };

  return (
    <div className="rounded border border-line bg-card-2 p-2 text-xs">
      <button
        onClick={run}
        className="w-full rounded bg-accent px-2 py-1 text-xs font-medium text-white"
      >
        {loading ? "Analyzing..." : "AI Analyze Root"}
      </button>
      {error && <div className="mt-1 text-text-light">Root info not available</div>}
      {data && (
        <div className="mt-2 space-y-0.5">
          {data.radius_m != null && <div>Radius: {Number(data.radius_m).toFixed(2)} m</div>}
          {data.distance_m != null && <div>Distance: {Number(data.distance_m).toFixed(2)} m</div>}
          {data.encroachment_m != null && <div>Encroachment: {Number(data.encroachment_m).toFixed(2)} m</div>}
          {data.explanation && <div className="mt-1">{data.explanation}</div>}
          {Array.isArray(data.references) && data.references.length > 0 && (
            <details className="mt-2">
              <summary className="cursor-pointer text-[11px] font-medium text-text-light">
                Legal references ({data.references.length})
              </summary>
              <div className="mt-1 space-y-1">
                {data.references.map((r: any, i: number) => (
                  <div key={i} className="rounded bg-panel p-1.5 text-[11px]">
                    <div className="font-semibold">
                      {r.standard_id} Abschnitt {r.section}
                    </div>
                    <div className="text-text-light">{r.text}</div>
                  </div>
                ))}
              </div>
            </details>
          )}
        </div>
      )}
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
      <SpeciesImage latin={String(a.art_bot ?? "")} genus={String(a.gattung ?? "")} />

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
            Tree Protection
          </div>
          <ProtectionInfo featureId={feature.feature_id} p={feature._p} r={feature._r} />
        </div>

        <div>
          <div className="mb-1 text-[10px] font-semibold uppercase text-text-light">
            Root / Encroachment
          </div>
          <RootInfo
            featureId={feature.feature_id}
            species={String(a.art_dtsch ?? "Unbekannt")}
            crown={a.kronedurch ? Number(a.kronedurch) : null}
          />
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