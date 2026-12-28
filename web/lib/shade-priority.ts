// web/lib/shade-priority.ts
// Pure calculations for the shade priority tool (no React, no Cesium).

export type SideProps = {
  id: number;
  street: string;
  orient: 'E-W' | 'N-S';
  side: 'N' | 'S' | 'E' | 'W';
  existing: number;
  new: number;
  rank: number | null;
  gain: number | null; // m² of shade per new tree
};

export type Allocation = {
  trees: Map<number, number>; // side id -> allocated trees
  partialId: number | null; // side that is only partly filled
  ranked: number; // m²
  simple: number; // m²
  random: number; // m²
  total: number; // m² with all new trees
  maxTrees: number;
};

type Candidate = SideProps & { gain: number };

// 0: E-W north side, 1: all N-S sides, 2: E-W south side
function group(s: SideProps): number {
  if (s.orient === 'N-S') return 1;
  return s.side === 'N' ? 0 : 2;
}

export function allocate(sides: SideProps[], count: number): Allocation {
  const eligible = sides
    .filter((s): s is Candidate => s.new > 0 && s.gain !== null)
    .sort((a, b) => b.gain - a.gain || (a.rank ?? 0) - (b.rank ?? 0));

  const maxTrees = eligible.reduce((sum, s) => sum + s.new, 0);
  const total = eligible.reduce((sum, s) => sum + s.new * s.gain, 0);
  const n = Math.max(0, Math.min(count, maxTrees));

  // 1) ranking
  const trees = new Map<number, number>();
  let partialId: number | null = null;
  let ranked = 0;
  let left = n;
  for (const s of eligible) {
    if (left === 0) break;
    const k = Math.min(left, s.new);
    trees.set(s.id, k);
    ranked += k * s.gain;
    if (k < s.new) partialId = s.id;
    left -= k;
  }

  // 2) simple orientation rule, using the mean gain inside each group
  let simple = 0;
  left = n;
  for (const g of [0, 1, 2]) {
    const members = eligible.filter((s) => group(s) === g);
    const capacity = members.reduce((sum, s) => sum + s.new, 0);
    if (capacity === 0) continue;
    const mean = members.reduce((sum, s) => sum + s.new * s.gain, 0) / capacity;
    const k = Math.min(left, capacity);
    simple += k * mean;
    left -= k;
  }

  // 3) random order: expected value
  const random = maxTrees ? (n * total) / maxTrees : 0;

  return { trees, partialId, ranked, simple, random, total, maxTrees };
}