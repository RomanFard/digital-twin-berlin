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

const COLORS = { protected: "#2e9e5b", not_protected: "#d94a3a", unclear: "#c9a227" };

export default function StatsPanel() {
  const [stats, setStats] = useState<Stats | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    fetch("/data/stats/all.stats.json")
      .then((r) => (r.ok ? r.json() : Promise.reject(r.status)))
      .then(setStats)
      .catch(() => setError(true));
  }, []);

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

  return (
    <div className="space-y-4 text-xs">
      <div>
        <h3 className="mb-2 font-semibold text-text">Berlin total: {stats.total.toLocaleString()}</h3>
        <ResponsiveContainer width="100%" height={220}>
          <PieChart>
            <Pie data={pieData} dataKey="value" nameKey="name" cx="50%" cy="50%" outerRadius={80} label>
              {pieData.map((_, i) => (
                <Cell key={i} fill={[COLORS.protected, COLORS.not_protected, COLORS.unclear][i]} />
              ))}
            </Pie>
            <Tooltip />
          </PieChart>
        </ResponsiveContainer>
        <div className="mt-1 space-y-0.5">
          <div>Protected: {stats.by_label.protected.toLocaleString()} ({pct(stats.by_label.protected)}%)</div>
          <div>Not protected: {stats.by_label.not_protected.toLocaleString()} ({pct(stats.by_label.not_protected)}%)</div>
          <div>Unclear: {stats.by_label.unclear.toLocaleString()} ({pct(stats.by_label.unclear)}%)</div>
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