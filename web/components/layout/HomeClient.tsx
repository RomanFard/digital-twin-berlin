"use client";

import { useEffect, useState } from "react";
import type { Feature } from "@/types/tree";
import MapLoader from "@/components/map/MapLoader";
import FeatureDetails from "@/components/trees/FeatureDetails";
import RightCard from "@/components/layout/RightCard";
import DistrictList from "@/components/map/DistrictList";
import StatsPanel from "@/components/stats/StatsPanel";
import type { Row } from "@/components/map/DistrictTable";

type DistrictsState = {
  rows: Row[];
  selectedCode: string | null;
  stage: "globe" | "city" | "district";
};

export default function HomeClient() {
  const [selected, setSelected] = useState<Feature | null>(null);
  const [tab, setTab] = useState("districts");
  const [cardOpen, setCardOpen] = useState(true);
  const [districts, setDistricts] = useState<DistrictsState>({
    rows: [],
    selectedCode: null,
    stage: "globe",
  });

  useEffect(() => {
    if (selected) {
      setTab("trees");
      setCardOpen(true);
    }
  }, [selected]);

  useEffect(() => {
    const handler = (e: Event) => {
      const detail = (e as CustomEvent<DistrictsState>).detail;
      setDistricts(detail);
      if (detail.selectedCode) {
        setTab("districts");
        setCardOpen(true);
      }
    };
    window.addEventListener("districts-state", handler);
    return () => window.removeEventListener("districts-state", handler);
  }, []);

  return (
    <div className="flex min-h-0 flex-1">
      <main className="relative min-w-0 flex-1 overflow-hidden">
        <MapLoader selected={selected} onSelect={setSelected} />
        <RightCard
          title="Digital Twin Berlin"
          open={cardOpen}
          onOpenChange={setCardOpen}
          active={tab}
          onChange={setTab}
          tabs={[
            {
              id: "districts",
              label: "Districts",
              content: (
                <DistrictList
                  rows={districts.rows}
                  selectedCode={districts.selectedCode}
                  stage={districts.stage}
                  onSelect={(code) =>
                    window.dispatchEvent(
                      new CustomEvent("districts-select", { detail: code })
                    )
                  }
                  onBack={() => window.dispatchEvent(new Event("districts-back"))}
                />
              ),
            },
            {
              id: "trees",
              label: "Trees",
              content: selected ? (
                <FeatureDetails feature={selected} onClose={() => setSelected(null)} />
              ) : (
                <p className="text-sm" style={{ color: "#5b7189" }}>
                  Click a tree on the map to see its details.
                </p>
              ),
            },
            {
              id: "stats",
              label: "Stats",
              content: <StatsPanel />,
            },
          ]}
        />
      </main>
    </div>
  );
}