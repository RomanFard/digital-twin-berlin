"use client";

import "leaflet/dist/leaflet.css";
import { MapContainer, TileLayer } from "react-leaflet";
import TreeLayer from "./TreeLayer";
import GeomanControls from "./GeomanControls";
import ZonesLayer from "./ZonesLayer";
import type { Feature } from "@/types/tree";

type Props = {
  selected: Feature | null;
  onSelect: (feature: Feature) => void;
};

export default function MapView({ selected, onSelect }: Props) {
  return (
    <MapContainer
      center={[52.52, 13.405]}
      zoom={13}
      style={{ height: "100%", width: "100%" }}
    >
<TileLayer
  attribution='&copy; OpenStreetMap'
  url="https://tile.openstreetmap.org/{z}/{x}/{y}.png"
  className="dark-tiles"
/>
      <ZonesLayer />
      <TreeLayer selected={selected} onSelect={onSelect} />
      <GeomanControls />
    </MapContainer>
  );
}