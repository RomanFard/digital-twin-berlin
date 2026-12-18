"use client";

import { useEffect, useState } from "react";

const API_URL = "http://127.0.0.1:8001/api/layers";

type LayerType = {
  code: string;
  name_en: string;
};

export default function LayersCard() {
  const [types, setTypes] = useState<LayerType[]>([]);

  useEffect(() => {
    let cancelled = false;

    fetch(API_URL)
      .then((res) => res.json())
      .then((data: LayerType[]) => {
        if (!cancelled) setTypes(data);
      })
      .catch((err) => console.error("Failed to load layers", err));

    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <div className="rounded-lg border border-line bg-panel p-3 shadow-lg">
      <h3 className="mb-2 text-sm font-semibold text-text">Layers</h3>
      {types.length === 0 ? (
        <p className="text-xs text-text-light">Loading...</p>
      ) : (
        <ul className="space-y-1">
          {types.map((t) => (
            <li key={t.code} className="flex items-center gap-2 text-xs">
              <input type="checkbox" defaultChecked className="accent-accent" />
              <span
                className="inline-block h-2.5 w-2.5 rounded-full"
                style={{ background: "#2ee6b6" }}
              />
              <span className="flex-1 truncate text-text">{t.name_en}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}