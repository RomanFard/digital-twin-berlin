"use client";

type Props = {
  active: "map" | "stats";
  onLayers: () => void;
  onZones: () => void;
  onStats: () => void;
};

export default function Rail({ active, onLayers, onZones, onStats }: Props) {
  const handleRefresh = () => {
    window.dispatchEvent(new Event("app-refresh"));
  };

  return (
    <aside className="flex w-14 shrink-0 flex-col items-center border-r border-line bg-panel py-3">
      <div className="mb-4 text-xl" aria-hidden>
        🌳
      </div>
      <nav className="flex flex-col gap-2">
        <button className={`rail-btn ${active === "map" ? "active" : ""}`} title="Map">
          🗺️
        </button>
        <button className="rail-btn" title="Layers" onClick={onLayers}>
          📚
        </button>
        <button className="rail-btn" title="Zones" onClick={onZones}>
          📍
        </button>
        <button
          className={`rail-btn ${active === "stats" ? "active" : ""}`}
          title="Stats"
          onClick={onStats}
        >
          📊
        </button>
      </nav>
      <button className="rail-btn mt-auto" title="Refresh" onClick={handleRefresh}>
        🔄
      </button>
    </aside>
  );
}