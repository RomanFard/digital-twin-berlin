"use client";

import { useEffect, useState } from "react";
import { GeoJSON } from "react-leaflet";
import type { GeoJsonObject } from "geojson";

const API_URL = "http://127.0.0.1:8001/api/zones";

type Zone = {
  zone_id: string;
  name: string;
  is_active: boolean;
  polygon: GeoJsonObject | string | null;
};

export default function ZonesLayer() {
  const [zones, setZones] = useState<Zone[]>([]);

  async function loadZones() {
    try {
      const res = await fetch(API_URL);
      const json = await res.json();
      setZones(Array.isArray(json) ? json : (json.value ?? []));
    } catch (err) {
      console.error("Failed to load zones", err);
    }
  }

  useEffect(() => {
    loadZones();
    const zonesHandler = () => loadZones();
    const refreshHandler = () => loadZones();
    window.addEventListener("zones-updated", zonesHandler);
    window.addEventListener("app-refresh", refreshHandler);
    return () => {
      window.removeEventListener("zones-updated", zonesHandler);
      window.removeEventListener("app-refresh", refreshHandler);
    };
  }, []);

  return (
    <>
      {zones.map((z) => {
        if (!z.polygon) return null;
        let data: GeoJsonObject;
        try {
          data =
            typeof z.polygon === "string"
              ? JSON.parse(z.polygon)
              : z.polygon;
        } catch {
          return null;
        }
        return (
          <GeoJSON
            key={`${z.zone_id}-${z.is_active}`}
            data={data}
            style={{
              color: "#2ee6b6",
              weight: z.is_active ? 2.5 : 1.5,
              opacity: 1,
              fillColor: "#2ee6b6",
              fillOpacity: z.is_active ? 0.08 : 0.04,
              dashArray: "6, 6",
            }}
            interactive={false}
          />
        );
      })}
    </>
  );
}