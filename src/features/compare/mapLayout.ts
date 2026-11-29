/**
 * Geometry of the compare map (§6.8): both lanes projected on the schematic
 * SVG map (the projection of the simulation's fallback map), framed to the
 * box the map has on screen. Sizes are in px of that box and converted to map
 * units here, so lines and labels keep their size whatever the extent.
 */
import { linePath, project } from "@/features/simulation-shell/map/projection";
import type { LngLat } from "@/features/simulation-shell/types";

export interface LayoutLane {
  path: LngLat[];
  points: { key: string; at: LngLat; big: boolean }[];
}

export interface LayoutRing {
  key: string;
  at: LngLat;
  label: string;
  sub: string | null;
}

export interface LayoutLabel {
  key: string;
  at: LngLat;
  text: string;
  /** Higher first when labels collide. */
  priority: number;
}

export interface MapLayout {
  viewBox: string;
  box: { x: number; y: number; w: number; h: number };
  /** Map units per screen px. */
  unit: number;
  lanes: { d: string; dots: { key: string; x: number; y: number; big: boolean }[] }[];
  /** A ring's name sits right or left of it; when neither side is free the ring stays without a name (the panel names it). */
  rings: { key: string; x: number; y: number; label: string | null; sub: string | null; anchor: "start" | "end" }[];
  /** A label sits to the right of its point, else to the left, above or below, wherever it covers nothing. */
  labels: { key: string; x: number; y: number; text: string; anchor: "start" | "end" | "middle"; dy: number }[];
}

const r3 = (n: number) => Math.round(n * 1000) / 1000;

/** Rough width of a serif label in px (Azerbaijani letters at 15 px). */
const textPx = (text: string, size: number) => text.length * size * 0.52;

export function mapLayout(input: {
  lanes: LayoutLane[];
  rings: LayoutRing[];
  labels: LayoutLabel[];
  /** The map's box on screen. */
  width: number;
  height: number;
  /** Px on the right covered by the intersections panel: the content is framed left of it. */
  coverRight: number;
}): MapLayout {
  const { width, height, coverRight } = input;
  const pts = [...input.lanes.flatMap((l) => [...l.path, ...l.points.map((p) => p.at)]), ...input.rings.map((r) => r.at)].map(project);
  const xs = pts.map((p) => p[0]);
  const ys = pts.map((p) => p[1]);
  let [minX, maxX, minY, maxY] = pts.length ? [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)] : [36, 40, -40, -36];
  // At least ~6° across, so a life spent in one region is not blown up.
  if (maxX - minX < 5) [minX, maxX] = [(minX + maxX) / 2 - 2.5, (minX + maxX) / 2 + 2.5];
  if (maxY - minY < 3) [minY, maxY] = [(minY + maxY) / 2 - 1.5, (minY + maxY) / 2 + 1.5];
  const padX = (maxX - minX) * 0.14;
  const padY = (maxY - minY) * 0.2;
  let x = minX - padX;
  let y = minY - padY;
  let w = maxX - minX + 2 * padX;
  let h = maxY - minY + 2 * padY;

  // The content sits in the part of the box the panel leaves free.
  const freeShare = Math.max(0.4, (width - coverRight) / width);
  w /= freeShare;
  // Fit the screen's aspect by widening the narrower side around its middle.
  const aspect = width / height;
  if (w / h < aspect) {
    const nw = h * aspect;
    x -= (nw - w) * (coverRight > 0 ? 0.25 : 0.5);
    w = nw;
  } else {
    const nh = w / aspect;
    y -= (nh - h) / 2;
    h = nh;
  }
  const unit = w / width;

  const lanes = input.lanes.map((l) => {
    const seen = new Set<string>();
    const dots = l.points.flatMap((p) => {
      const [px, py] = project(p.at);
      const id = `${r3(px)},${r3(py)}`;
      if (seen.has(id) && !p.big) return [];
      seen.add(id);
      return [{ key: p.key, x: r3(px), y: r3(py), big: p.big }];
    });
    return { d: l.path.length > 1 ? linePath(l.path) : "", dots };
  });

  type Box = { x0: number; y0: number; x1: number; y1: number };
  const free = (b: Box) => b.x0 >= x && b.x1 <= x + w && !boxes.some((o) => b.x0 < o.x1 && b.x1 > o.x0 && b.y0 < o.y1 && b.y1 > o.y0);
  // Every ring first, then their names, then the names of other places: one is dropped when its box would cover another.
  const boxes: Box[] = input.rings.map((r) => {
    const [rx, ry] = project(r.at);
    return { x0: rx - 28 * unit, y0: ry - 28 * unit, x1: rx + 28 * unit, y1: ry + 28 * unit };
  });
  const rings = input.rings.map((r) => {
    const [rx, ry] = project(r.at);
    const tw = Math.max(textPx(r.label, 22), r.sub ? textPx(r.sub, 13) * 0.9 : 0) * unit;
    const sides = [
      // Outside the ring's own box, which is already taken.
      { anchor: "start" as const, b: { x0: rx + 28.5 * unit, y0: ry - 20 * unit, x1: rx + 31 * unit + tw, y1: ry + 24 * unit } },
      { anchor: "end" as const, b: { x0: rx - 31 * unit - tw, y0: ry - 20 * unit, x1: rx - 28.5 * unit, y1: ry + 24 * unit } },
    ];
    const fit = sides.find((side) => free(side.b));
    if (fit) boxes.push(fit.b);
    return { key: r.key, x: r3(rx), y: r3(ry), label: fit ? r.label : null, sub: fit ? r.sub : null, anchor: fit?.anchor ?? ("start" as const) };
  });

  const labels: MapLayout["labels"] = [];
  const named = new Set<string>();
  for (const l of [...input.labels].sort((p, q) => q.priority - p.priority)) {
    const [lx, ly] = project(l.at);
    // One name per place: two battles at Otluqbeli are one label.
    const id = `${l.text}@${Math.round(lx / (20 * unit))},${Math.round(ly / (20 * unit))}`;
    if (named.has(id) || ly < y || ly > y + h) continue;
    const tw = textPx(l.text, 15) * unit;
    const options = [
      { anchor: "start" as const, dy: 0, b: { x0: lx + 8 * unit, y0: ly - 11 * unit, x1: lx + 12 * unit + tw, y1: ly + 11 * unit } },
      { anchor: "end" as const, dy: 0, b: { x0: lx - 12 * unit - tw, y0: ly - 11 * unit, x1: lx - 8 * unit, y1: ly + 11 * unit } },
      { anchor: "middle" as const, dy: -20, b: { x0: lx - tw / 2, y0: ly - 31 * unit, x1: lx + tw / 2, y1: ly - 9 * unit } },
      { anchor: "middle" as const, dy: 20, b: { x0: lx - tw / 2, y0: ly + 9 * unit, x1: lx + tw / 2, y1: ly + 31 * unit } },
    ];
    const fit = options.find(({ b }) => free(b));
    if (!fit) continue;
    boxes.push(fit.b);
    named.add(id);
    labels.push({ key: l.key, x: r3(lx), y: r3(ly), text: l.text, anchor: fit.anchor, dy: fit.dy });
  }

  return { viewBox: [x, y, w, h].map(r3).join(" "), box: { x, y, w, h }, unit, lanes, rings, labels };
}
