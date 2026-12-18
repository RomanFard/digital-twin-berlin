"use client";

import { useEffect, useState } from "react";

const API_URL = "http://127.0.0.1:8001/api/zones";

type Zone = {
  zone_id: string;
  name: string;
  description?: string;
  is_active: boolean;
};

export default function ZonesCard() {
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
    const handler = () => loadZones();
    window.addEventListener("zones-updated", handler);
    return () => window.removeEventListener("zones-updated", handler);
  }, []);

  async function activateZone(zoneId: string) {
    try {
      const res = await fetch(`${API_URL}/${zoneId}/activate`, { method: "PUT" });
      if (!res.ok) throw new Error("Failed to activate");
      await loadZones();
      window.dispatchEvent(new Event("zones-updated"));
    } catch (err) {
      console.error("Failed to activate zone", err);
    }
  }

  async function deleteZone(zoneId: string) {
    if (!confirm("Delete this zone?")) return;
    try {
      const res = await fetch(`${API_URL}/${zoneId}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Failed to delete");
      await loadZones();
      window.dispatchEvent(new Event("zones-updated"));
    } catch (err) {
      console.error("Failed to delete zone", err);
    }
  }

  return (
    <div className="rounded-lg border border-line bg-panel p-3 shadow-lg">
      <h3 className="mb-2 text-sm font-semibold text-text">Zones</h3>
      {zones.length === 0 ? (
        <p className="text-xs text-text-light">No zones yet</p>
      ) : (
        <ul className="space-y-2">
          {zones.map((z) => (
            <li key={z.zone_id} className="rounded-md border border-line p-2 text-xs">
              <div className="flex items-center justify-between gap-2">
                <span className="truncate font-medium text-text">{z.name}</span>
                {z.is_active && (
                  <span className="rounded bg-accent-soft px-1.5 py-0.5 text-[10px] text-accent">
                    ACTIVE
                  </span>
                )}
              </div>
              {z.description && (
                <p className="mt-1 truncate text-text-light">{z.description}</p>
              )}
              <div className="mt-2 flex gap-2">
                <button
                  onClick={() => activateZone(z.zone_id)}
                  disabled={z.is_active}
                  className="flex-1 rounded border border-line px-2 py-1 text-text hover:bg-card-2 disabled:opacity-50"
                >
                  {z.is_active ? "✓ Active" : "Set Active"}
                </button>
                <button
                  onClick={() => deleteZone(z.zone_id)}
                  className="rounded border border-line px-2 py-1 text-danger hover:bg-card-2"
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}