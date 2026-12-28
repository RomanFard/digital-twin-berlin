"use client";

import { useEffect, useMemo, useState } from "react";
import dynamic from "next/dynamic";
import { useLocale, useTranslations } from "next-intl";
import { allocate } from "@/lib/shade-priority";
import type { ShadeData } from "@/components/map/ShadePriorityMap";

const ShadePriorityMap = dynamic(() => import("@/components/map/ShadePriorityMap"), {
  ssr: false,
});

const DATA_URL = "/data/shade_priority_sides.geojson";
const DOI_URL = "https://doi.org/10.5281/zenodo.25688726";
const DEFAULT_TREES = 44;

// Same values as LINE_COLORS in ShadePriorityMap (not imported, to keep Cesium out of SSR)
const LEGEND = [
  ["selected", "#ff7a00"],
  ["partial", "#e040fb"],
  ["other", "#9aa0a6"],
] as const;

export default function ShadePriorityClient() {
  const t = useTranslations("shadePriority");
  const locale = useLocale();
  const [data, setData] = useState<ShadeData | null>(null);
  const [failed, setFailed] = useState(false);
  const [count, setCount] = useState(DEFAULT_TREES);
  const [pickedId, setPickedId] = useState<number | null>(null);

  useEffect(() => {
    fetch(DATA_URL)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.json();
      })
      .then(setData)
      .catch((error) => {
        console.error("Error loading shade data:", error);
        setFailed(true);
      });
  }, []);

  const result = useMemo(
    () => allocate(data?.features.map((f) => f.properties) ?? [], count),
    [data, count]
  );

  const picked = data?.features.find((f) => f.properties.id === pickedId)?.properties;

  const num = (value: number, digits = 0) =>
    new Intl.NumberFormat(locale, {
      minimumFractionDigits: digits,
      maximumFractionDigits: digits,
    }).format(value);

  const methods = [
    ["ranked", result.ranked],
    ["simple", result.simple],
    ["random", result.random],
  ] as const;

  return (
    <div className="flex min-h-0 flex-1 flex-col md:flex-row">
      <aside className="order-2 flex-1 overflow-y-auto bg-white p-4 text-sm text-gray-900 md:order-1 md:w-80 md:flex-none md:border-r md:border-gray-200">
        <h1 className="text-lg font-semibold">{t("title")}</h1>

        {failed && <p className="mt-3 text-red-700">{t("loadError")}</p>}

        <label className="mt-4 block">
          <span className="flex items-baseline justify-between">
            {t("treeCount")}
            <strong className="text-2xl tabular-nums">{num(count)}</strong>
          </span>
          <input
            type="range"
            min={0}
            max={result.maxTrees || 133}
            value={count}
            disabled={!data}
            onChange={(e) => setCount(Number(e.target.value))}
            className="w-full accent-orange-500"
          />
        </label>

        <h2 className="mt-5 font-semibold">{t("compareTitle")}</h2>
        <ul className="mt-2 space-y-3">
          {methods.map(([key, value]) => {
            const percent = result.total ? (value / result.total) * 100 : 0;
            return (
              <li key={key}>
                <div className="flex justify-between gap-2">
                  <span>{t(`methods.${key}`)}</span>
                  <span className="tabular-nums">
                    {num(value)} m² ({num(percent, 1)}%)
                  </span>
                </div>
                <div className="mt-1 h-2 bg-gray-100">
                  <div
                    className={`h-2 ${key === "ranked" ? "bg-orange-500" : "bg-gray-500"}`}
                    style={{ width: `${percent}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>

        <section className="mt-5 border-t border-gray-200 pt-4" aria-live="polite">
          {picked ? (
            <dl className="grid grid-cols-2 gap-y-1">
              <dt>{t("street")}</dt>
              <dd>{picked.street}</dd>
              <dt>{t("side")}</dt>
              <dd>{t(`sides.${picked.side}`)}</dd>
              <dt>{t("allocated")}</dt>
              <dd>
                {num(result.trees.get(picked.id) ?? 0)} / {num(picked.new)}
              </dd>
              <dt>{t("gain")}</dt>
              <dd>{picked.gain === null ? "—" : `${num(picked.gain, 1)} m²`}</dd>
            </dl>
          ) : (
            <p className="text-gray-600">{t("pickHint")}</p>
          )}
        </section>

        <ul className="mt-4 space-y-1">
          {LEGEND.map(([key, color]) => (
            <li key={key} className="flex items-center gap-2">
              <span className="h-1 w-6" style={{ backgroundColor: color }} />
              {t(`legend.${key}`)}
            </li>
          ))}
          <li className="flex items-center gap-2">
            <span className="flex w-6 justify-center">
              <span className="h-2 w-2 rounded-full" style={{ backgroundColor: "#1f6f43" }} />
            </span>
            {t("legend.trees")}
          </li>
        </ul>

        <p className="mt-5 border-l-4 border-orange-500 pl-3 text-gray-700">{t("disclaimer")}</p>

        <p className="mt-4 text-xs text-gray-600">
          © OpenStreetMap contributors (ODbL) · Geoportal Berlin
          <br />
          <a href={DOI_URL} target="_blank" rel="noopener noreferrer" className="underline">
            Code &amp; data
          </a>
        </p>
      </aside>

      <div className="relative order-1 h-[55%] md:order-2 md:h-auto md:flex-1">
        <ShadePriorityMap
          data={data}
          trees={result.trees}
          partialId={result.partialId}
          onPick={setPickedId}
        />
      </div>
    </div>
  );
}