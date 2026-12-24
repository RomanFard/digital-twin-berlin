"use client";

import { useEffect, useState } from "react";
import {
  PieChart, Pie, Cell, Tooltip, ResponsiveContainer,
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Legend,
} from "recharts";

type Stats = {
  total: number;
  by_label: { protected: number; not_protected: number; unclear: number };
  by_bezirk: Record<string, {
    namgem: string; total: number;
    protected: number; not_protected: number; unclear: number;
  }>;
};

type DistrictStats = {
  gem: string;
  namgem: string;
  total: number;
  by_label: { protected: number; not_protected: number; unclear: number };
};

const COLORS = { protected: "#2e9e5b", not_protected: "#d94a3a", unclear: "#c9a227" };

export default function StatsPanel() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState(false);
  const [selectedGem, setSelectedGem] = useState<string>("all");
  const [district, setDistrict] = useState<DistrictStats | null>(null);

  useEffect(() => {
    fetch("/data/stats/all.stats.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setStats)
      .catch(() => setError(true));
  }, []);

  useEffect(() => {
    if (selectedGem === "all") {
      setDistrict(null);
      return;
    }
    fetch(`/data/stats/${selectedGem}.stats.json`)
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setDistrict)
      .catch(() => setDistrict(null));
  }, [selectedGem]);

  if (error) return <p className="text-xs">Stats not available.</p>;
  if (!stats) return <p className="text-xs">Loading stats...</p>;

  const pieData = [
    { name: "Protected", value: stats.by_label.protected },
    { name: "Not protected", value: stats.by_label.not_protected },
    { name: "Unclear", value: stats.by_label.unclear },
  ];

  const barData = Object.values(stats.by_bezirk).map((b) => ({
    name: b.namgem,
    protected: b.protected,
    not_protected: b.not_protected,
    unclear: b.unclear,
  }));

  const pct = (v: number) => ((v / stats.total) * 100).toFixed(1);

  const current = selectedGem === "all" || !district
    ? {
        name: "Berlin",
        total: stats.total,
        by_label: stats.by_label,
      }
    : {
        name: district.namgem,
        total: district.total,
        by_label: district.by_label,
      };

  const currentPie = [
    { name: "Protected", value: current.by_label.protected },
    { name: "Not protected", value: current.by_label.not_protected },
    { name: "Unclear", value: current.by_label.unclear },
  ];

  const pctOf = (v: number, t: number) => ((v / t) * 100).toFixed(1);

  return (
    <div className="space-y-4 text-xs">
      <select
        value={selectedGem}
        onChange={(e) => setSelectedGem(e.target.value)}
        className="w-full rounded border border-line bg-panel px-2 py-1 text-xs"
      >
        <option value="all">All Berlin</option>
        {Object.entries(stats.by_bezirk).map(([gem, b]) => (
          <option key={gem} value={gem}>{b.namgem}</option>
        ))}
      </select>

      <div>
        <h3 className="mb-2 font-semibold text-text">{current.name}: {current.total.toLocaleString()}</h3>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={currentPie} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
              {currentPie.map((_, i) => (
                <Cell key={i} fill={[COLORS.protected, COLORS.not_protected, COLORS.unclear][i]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="mt-1 space-y-0.5">
          <div>Protected: {current.by_label.protected.toLocaleString()} ({pctOf(current.by_label.protected, current.total)}%)</div>
          <div>Not protected: {current.by_label.not_protected.toLocaleString()} ({pctOf(current.by_label.not_protected, current.total)}%)</div>
          <div>Unclear: {current.by_label.unclear.toLocaleString()} ({pctOf(current.by_label.unclear, current.total)}%)</div>
        </div>
      </div>

      <div>
        <h3 className="mb-2 font-semibold text-text">By district</h3>
        <ResponsiveContainer width="100%" height={300}>
          <BarChart data={barData} layout="vertical" margin={{ left: 10, right: 10 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" />
            <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 10 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="protected" stackId="a" fill={COLORS.protected} />
            <Bar dataKey="not_protected" stackId="a" fill={COLORS.not_protected} />
            <Bar dataKey="unclear" stackId="a" fill={COLORS.unclear} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}