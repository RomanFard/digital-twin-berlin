"use client";

import { useState } from "react";
import type { Feature } from "@/types/tree";
import SidePanel from "@/components/trees/SidePanel";
import MapLoader from "@/components/map/MapLoader";
import FeatureDetails from "@/components/trees/FeatureDetails";
import LayersCard from "@/components/map/LayersCard";
import ZonesCard from "@/components/map/ZonesCard";
import Rail from "@/components/layout/Rail";

export default function HomeClient() {
  const [selected, setSelected] = useState<Feature | null>(null);
  const [showLayers, setShowLayers] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [showStats, setShowStats] = useState(false);

  return (
    <div className="flex min-h-0 flex-1">
      <Rail
        active={showStats ? "stats" : "map"}
        onLayers={() => setShowLayers((v) => !v)}
        onZones={() => setShowZones((v) => !v)}
        onStats={() => setShowStats((v) => !v)}
      />
      <SidePanel onSelect={setSelected} selectedId={selected?.feature_id ?? null} />
      <main className="relative min-w-0 flex-1">
        <MapLoader selected={selected} onSelect={setSelected} />
        <div className="pointer-events-none absolute right-3 top-3 z-[1000] flex w-72 flex-col gap-2">
          {showLayers && (
            <div className="pointer-events-auto">
              <LayersCard />
            </div>
          )}
          <div className="pointer-events-auto">
            <FeatureDetails feature={selected} onClose={() => setSelected(null)} />
          </div>
          {showZones && (
            <div className="pointer-events-auto">
              <ZonesCard />
            </div>
          )}
          {showStats && (
            <div className="pointer-events-auto rounded-lg border border-line bg-panel p-3 shadow-lg">
              <h3 className="mb-2 text-sm font-semibold text-text">Stats</h3>
              <p className="text-xs text-text-light">
                {selected
                  ? `Selected: ${String(selected.attributes.art_dtsch ?? selected.feature_id)}`
                  : "Click a tree to see stats"}
              </p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}