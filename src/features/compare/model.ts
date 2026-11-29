/**
 * The compare screen's logic, free of React: which pair the address asks for,
 * the lanes' colours and the intersections the panel lists (§6.8). Meetings
 * follow the backend's `/compare` rules (lib/compare.ts); shared places, a
 * common enemy and a family or throne relation are the softer levels for
 * lives that never crossed in the same year.
 */
import type { CompareOwner, CompareRelation, LaneColor } from "@/data/compare";
import { commonEnemies, compareLanes, ownerKey, parseOwner, relationBetween, type CommonEnemy, type Comparison, type LaneEvent, type Meeting, type SharedPlace } from "@/lib/compare";

/** MVP pair (spec): the Ağqoyunlu ruler and the Safavid shah. */
export const DEFAULT_PAIR = ["person:uzun-hasan", "person:shah-ismayil"] as const;

export type PairNotice = { kind: "unknown"; value: string } | { kind: "same" };

export interface Pair {
  a: CompareOwner;
  b: CompareOwner;
  notices: PairNotice[];
}

/** Owners from ?a=&b=; anything unknown falls back to the default pair (or another owner) with a notice. */
export function resolvePair(owners: CompareOwner[], rawA: string | null, rawB: string | null): Pair {
  const find = (raw: string | null) => {
    const ref = parseOwner(raw);
    return ref ? (owners.find((o) => o.type === ref.type && o.id === ref.id) ?? null) : null;
  };
  const byKey = (key: string) => owners.find((o) => ownerKey(o.type, o.id) === key) ?? null;
  const notices: PairNotice[] = [];
  let a = find(rawA);
  if (rawA && !a) notices.push({ kind: "unknown", value: rawA });
  let b = find(rawB);
  if (rawB && !b) notices.push({ kind: "unknown", value: rawB });
  if (a && b && a === b) {
    notices.push({ kind: "same" });
    b = null;
  }
  a ??= byKey(DEFAULT_PAIR[0]) ?? owners[0]!;
  // Without b: the default rival, else the first other owner of the same type, else any other owner.
  b ??=
    [byKey(DEFAULT_PAIR[1]), byKey(DEFAULT_PAIR[0])].find((o) => o && o !== a) ??
    owners.find((o) => o !== a && o.type === a.type) ??
    owners.find((o) => o !== a)!;
  return { a, b, notices };
}

/** Picking the other side's owner swaps the two instead of comparing a simulation with itself. */
export function pick(pair: Pick<Pair, "a" | "b">, side: "a" | "b", owner: CompareOwner): { a: CompareOwner; b: CompareOwner } {
  if (side === "a") return { a: owner, b: owner === pair.b ? pair.a : pair.b };
  return { a: owner === pair.a ? pair.b : pair.a, b: owner };
}

export type Intersection =
  | { kind: "meeting"; id: string; meeting: Meeting; a: LaneEvent; b: LaneEvent }
  | { kind: "place"; id: string; place: SharedPlace }
  | { kind: "relation"; id: string; relation: CompareRelation }
  | { kind: "enemy"; id: string; enemy: CommonEnemy };

/** How a step is marked on the timelines and the map. */
export type Mark = "place" | "enemy";

export interface PairView {
  comparison: Comparison;
  /** Meetings first, then shared places, the relation and the common enemies (the artboard's order). */
  intersections: Intersection[];
  /** Lane b takes its alternative colour when both periods have the same one. */
  colors: { a: LaneColor; b: LaneColor };
  marks: { a: Record<string, Mark>; b: Record<string, Mark> };
  /** Years between the two lanes when they do not overlap. */
  gap: number;
}

export function pairView(a: CompareOwner, b: CompareOwner, relations: readonly CompareRelation[]): PairView {
  const comparison = compareLanes(a, b);
  const enemies = commonEnemies(a, b);
  const relation = relationBetween(relations, a, b);
  const step = (lane: CompareOwner, id: string) => lane.events.find((e) => e.stepId === id)!;
  const intersections: Intersection[] = [
    ...comparison.meetings.map((m) => ({ kind: "meeting" as const, id: `meeting:${m.a}:${m.b}`, meeting: m, a: step(a, m.a), b: step(b, m.b) })),
    ...comparison.sharedPlaces.map((p) => ({ kind: "place" as const, id: `place:${p.placeId}`, place: p })),
    ...(relation ? [{ kind: "relation" as const, id: `relation:${relation.type}`, relation }] : []),
    ...enemies.map((e) => ({ kind: "enemy" as const, id: `enemy:${e.polityId}`, enemy: e })),
  ];

  const marks: PairView["marks"] = { a: {}, b: {} };
  for (const e of enemies) {
    for (const x of e.a) marks.a[x.stepId] = "enemy";
    for (const x of e.b) marks.b[x.stepId] = "enemy";
  }
  // A place outranks an enemy: the meeting is the stronger tie.
  for (const m of comparison.meetings) {
    marks.a[m.a] = "place";
    marks.b[m.b] = "place";
  }
  for (const p of comparison.sharedPlaces) {
    for (const v of p.a) marks.a[v.stepId] = "place";
    for (const v of p.b) marks.b[v.stepId] = "place";
  }

  const same = a.color.map === b.color.map;
  const gap =
    !comparison.overlap && a.fromYear !== null && b.fromYear !== null && a.toYear !== null && b.toYear !== null ? Math.max(b.fromYear - a.toYear, a.fromYear - b.toYear) : 0;
  return { comparison, intersections, colors: { a: a.color, b: same ? (b.alt.map === a.color.map ? a.alt : b.alt) : b.color }, marks, gap };
}

/** "1469–1478" or "1501": the years of a lane's visits somewhere. */
export function yearSpan(years: number[]): string {
  const from = Math.min(...years);
  const to = Math.max(...years);
  return from === to ? String(from) : `${from}–${to}`;
}

/** Decade (or wider) ticks of the shared axis. */
export function axisTicks(range: { from: number; to: number }): number[] {
  const span = range.to - range.from;
  const step = span <= 150 ? 10 : span <= 300 ? 25 : span <= 600 ? 50 : 100;
  const out: number[] = [];
  for (let y = Math.ceil(range.from / step) * step; y <= range.to; y += step) out.push(y);
  return out;
}
