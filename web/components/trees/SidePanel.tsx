"use client";

import { useEffect, useState } from "react";
import type { Feature } from "@/types/tree";

const API_URL = "http://127.0.0.1:8001/api/features";
const HEALTH_URL = "http://127.0.0.1:8001/health";

type Props = {
  onSelect: (feature: Feature | null) => void;
  selectedId: string | null;
};

export default function SidePanel({ onSelect, selectedId }: Props) {
  const [features, setFeatures] = useState<Feature[]>([]);
  const [strnameInput, setStrnameInput] = useState("");
  const [limitInput, setLimitInput] = useState(500);
  const [strname, setStrname] = useState("");
  const [limit, setLimit] = useState(500);
  const [online, setOnline] = useState<boolean | null>(null);
  const [treesCount, setTreesCount] = useState<number | null>(null);

  useEffect(() => {
    let cancelled = false;

    const checkHealth = () => {
      fetch(HEALTH_URL)
        .then((res) => res.json())
        .then((data) => {
          if (cancelled) return;
          setOnline(true);
          setTreesCount(data.trees_count ?? null);
        })
        .catch(() => {
          if (!cancelled) setOnline(false);
        });
    };

    checkHealth();
    const handler = () => checkHealth();
    window.addEventListener("app-refresh", handler);

    return () => {
      cancelled = true;
      window.removeEventListener("app-refresh", handler);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadFeatures = () => {
      const params = new URLSearchParams();
      if (strname.trim()) params.set("strname", strname.trim());
      params.set("limit", String(limit));

      fetch(`${API_URL}?${params.toString()}`)
        .then((res) => res.json())
        .then((data: Feature[]) => {
          if (!cancelled) setFeatures(data);
        })
        .catch((err) => console.error("Failed to load features", err));
    };

    loadFeatures();
    const handler = () => loadFeatures();
    window.addEventListener("app-refresh", handler);

    return () => {
      cancelled = true;
      window.removeEventListener("app-refresh", handler);
    };
  }, [strname, limit]);

  const applyFilters = () => {
    setStrname(strnameInput);
    setLimit(limitInput);
  };

  return (
    <aside className="flex w-80 shrink-0 flex-col border-r border-line bg-card">
      <div className="border-b border-line p-4">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-text">Feature List</h2>
          <span
            className={`rounded-full px-2 py-0.5 text-[10px] ${
              online === null
                ? "bg-card-2 text-text-light"
                : online
                  ? "bg-accent-soft text-accent"
                  : "bg-danger/20 text-danger"
            }`}
          >
            {online === null
              ? "⏳"
              : online
                ? `🟢 Online${treesCount !== null ? ` • ${treesCount.toLocaleString()} trees` : ""}`
                : "🔴 Offline"}
          </span>
        </div>
        <p className="mt-1 text-xs text-text-light">Real-time view of Berlin trees</p>
      </div>

      <div className="space-y-3 border-b border-line p-4">
        <div className="flex items-center gap-2 rounded-md border border-line bg-panel px-2 py-1.5">
          <span className="text-text-light">🔍</span>
          <input
            type="text"
            value={strnameInput}
            onChange={(e) => setStrnameInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") applyFilters();
            }}
            placeholder="Search street, e.g. Paul-Lincke"
            className="w-full bg-transparent text-sm text-text outline-none placeholder:text-text-light"
          />
        </div>

        <div className="flex items-end gap-2">
          <label className="flex flex-col text-xs text-text-light">
            Limit
            <input
              type="number"
              value={limitInput}
              min={10}
              max={1000}
              onChange={(e) => setLimitInput(Number(e.target.value))}
              className="mt-1 w-24 rounded-md border border-line bg-panel px-2 py-1 text-sm text-text"
            />
          </label>
          <button
            onClick={applyFilters}
            className="rounded-md bg-accent px-3 py-1.5 text-xs font-medium text-panel hover:opacity-90"
          >
            Apply
          </button>
        </div>
      </div>

      <div className="flex items-center justify-between border-b border-line px-4 py-2 text-xs text-text-light">
        <span>Features</span>
        <span>{features.length} rows</span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {features.length === 0 ? (
          <p className="p-4 text-sm text-text-light">No features</p>
        ) : (
          <ul>
            {features.map((f) => (
              <li key={f.feature_id}>
                <button
                  onClick={() => onSelect(f)}
                  className={`w-full border-b border-line px-4 py-2 text-left text-sm hover:bg-card-2 ${
                    f.feature_id === selectedId ? "bg-accent-soft text-accent" : "text-text"
                  }`}
                >
                  <span className="block truncate">
                    {String(f.attributes.art_dtsch ?? f.type_code)}
                  </span>
                  <span className="block truncate text-xs text-text-light">
                    {String(f.attributes.strname ?? "")} {String(f.attributes.hausnr ?? "")}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}