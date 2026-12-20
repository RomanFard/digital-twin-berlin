"use client";

import dynamic from "next/dynamic";
import type { Feature } from "@/types/tree";

const CesiumView = dynamic(() => import("./CesiumView"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center">
      <p className="text-sm text-text-light">Loading Cesium...</p>
    </div>
  ),
});

type Props = {
  selected: Feature | null;
  onSelect: (feature: Feature) => void;
};

export default function MapLoader({ selected, onSelect }: Props) {
  return <CesiumView onSelect={onSelect} />;
}