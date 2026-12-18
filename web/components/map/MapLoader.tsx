"use client";

import dynamic from "next/dynamic";
import type { Feature } from "@/types/tree";

const MapView = dynamic(() => import("./MapView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <p className="text-sm text-text-light">Loading map...</p>
    </div>
  ),
});

type Props = {
  selected: Feature | null;
  onSelect: (feature: Feature) => void;
};

export default function MapLoader({ selected, onSelect }: Props) {
  return <MapView selected={selected} onSelect={onSelect} />;
}