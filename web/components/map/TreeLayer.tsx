"use client";

import { useEffect, useState } from "react";
import { CircleMarker, Popup, useMap } from "react-leaflet";
import type { Feature } from "@/types/tree";

const FEATURES_URL = "http://127.0.0.1:8001/api/features";
const IN_POLYGON_URL = "http://127.0.0.1:8001/api/features/in-polygon";
const ZONES_URL = "http://127.0.0.1:8001/api/zones";
const PROTECTION_URL = "http://127.0.0.1:8001/api/protection";

type Props = {
  selected: Feature | null;
  onSelect: (feature: Feature) => void;
};

function ProtectionInfo({ featureId }: { featureId: string }) {
  const [data, setData] = useState<any>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let cancelled = false;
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
  }, [featureId]);

  if (error) return <div className="mt-1 text-xs text-text-light">Protection status not available</div>;
  if (!data) return <div className="mt-1 text-xs text-text-light">Protection: loading...</div>;

  const labels: Record<string, string> = {
    likely_protected: "Likely protected",
    likely_not_protected: "Likely not protected",
    unclear: "Unclear",
  };

  return (
    <div className="mt-1 border-t border-line pt-1 text-xs">
      <div className="text-text">
        {labels[data.label] || data.label}: {data.reason}
      </div>
      <div className="mt-0.5 text-[10px] text-text-light">
        Indicative only, not a legal statement.
      </div>
    </div>
  );
}

export default function TreeLayer({ selected, onSelect }: Props) {
  const map = useMap();
  const [features, setFeatures] = useState<Feature[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setReady(true);
  }, [map]);

  async function loadFeatures() {
    try {
      const zonesRes = await fetch(ZONES_URL);
      const zonesData = await zonesRes.json();
      const zones = Array.isArray(zonesData) ? zonesData : (zonesData.value ?? []);
      const active = zones.find((z: any) => z.is_active && z.polygon);

      if (active) {
        const polygon =
          typeof active.polygon === "string"
            ? JSON.parse(active.polygon)
            : active.polygon;
        const res = await fetch(IN_POLYGON_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ polygon, limit: 5000, offset: 0 }),
        });
        const data = await res.json();
        setFeatures(Array.isArray(data) ? data : (data.value ?? []));
      } else {
        const res = await fetch(`${FEATURES_URL}?limit=500`);
        const data = await res.json();
        setFeatures(Array.isArray(data) ? data : (data.value ?? []));
      }
    } catch (err) {
      console.error("Failed to load features", err);
    }
  }

  useEffect(() => {
    loadFeatures();
    const zonesHandler = () => loadFeatures();
    const refreshHandler = () => loadFeatures();
    window.addEventListener("zones-updated", zonesHandler);
    window.addEventListener("app-refresh", refreshHandler);
    return () => {
      window.removeEventListener("zones-updated", zonesHandler);
      window.removeEventListener("app-refresh", refreshHandler);
    };
  }, []);

  useEffect(() => {
    if (features.length === 0 || !ready) return;
    const bounds = features.map((f) => [f.lat, f.lon] as [number, number]);
    map.fitBounds(bounds, { padding: [10, 10] });
  }, [features, map, ready]);

  if (!ready) return null;

  return (
    <>
      {features.map((f) => {
        const isSelected = selected?.feature_id === f.feature_id;
        return (
          <CircleMarker
            key={f.feature_id}
            center={[f.lat, f.lon]}
            radius={isSelected ? 8 : 5}
            pathOptions={{
              color: isSelected ? "#2ee6b6" : f.color,
              fillColor: isSelected ? "#2ee6b6" : f.color,
              fillOpacity: isSelected ? 1 : 0.8,
            }}
            eventHandlers={{
              click: () => onSelect(f),
            }}
          >
            <Popup>
              <div className="text-sm">
                <div className="mb-1 font-semibold text-text">
                  {String(f.attributes.art_dtsch ?? f.feature_id)}
                </div>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-xs">
                  <span className="text-text-light">GIRTH</span>
                  <span>{f.attributes.stammumfg ? `${f.attributes.stammumfg} cm` : "-"}</span>
                  <span className="text-text-light">HEIGHT</span>
                  <span>{f.attributes.baumhoehe ? `${f.attributes.baumhoehe} m` : "-"}</span>
                  <span className="text-text-light">CROWN</span>
                  <span>{f.attributes.kronedurch ? `${f.attributes.kronedurch} m` : "-"}</span>
                  <span className="text-text-light">AGE</span>
                  <span>
                    {f.attributes.pflanzjahr
                      ? `${2026 - parseInt(String(f.attributes.pflanzjahr))} yrs`
                      : "-"}
                  </span>
                </div>
                <div className="mt-1 text-xs text-text-light">
                  {String(f.attributes.strname ?? "")} {String(f.attributes.hausnr ?? "")}
                </div>
                <ProtectionInfo featureId={f.feature_id} />
              </div>
            </Popup>
          </CircleMarker>
        );
      })}
    </>
  );
}