"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { mapLayout, type LayoutLabel, type LayoutLane, type LayoutRing } from "./mapLayout";

export interface CompareMapProps {
  title: string;
  land: string;
  lanes: [LayoutLane & { color: string }, LayoutLane & { color: string }];
  rings: LayoutRing[];
  labels: LayoutLabel[];
  /** Px on the right that the intersections panel covers (0 on phones, where the panel is below the map). */
  coverRight: number;
  note: string;
}

/**
 * Both routes on one schematic map (§6.8): the parchment land of the
 * simulation's fallback map, lane a as a solid line and lane b dashed, each in
 * its period's colour, and the places where the two stories cross ringed in
 * gold. Pure SVG: no WebGL and no tiles, it draws the same on every machine.
 */
/** Box of an SVG path made of M/L/Z commands (the coastline mask). */
function boundsOf(d: string) {
  const n = d.match(/-?\d+(\.\d+)?/g)?.map(Number) ?? [0, 0];
  const xs = n.filter((_, i) => i % 2 === 0);
  const ys = n.filter((_, i) => i % 2 === 1);
  const x = Math.min(...xs);
  const y = Math.min(...ys);
  return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
}

export function CompareMap({ title, land, lanes, rings, labels, coverRight, note }: CompareMapProps) {
  const box = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ width: number; height: number } | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const { width, height } = entry!.contentRect;
      if (width > 0 && height > 0) setSize({ width, height });
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const landBox = useMemo(() => boundsOf(land), [land]);
  const layout = useMemo(
    () => (size ? mapLayout({ lanes, rings, labels, width: size.width, height: size.height, coverRight: Math.min(coverRight, size.width * 0.5) }) : null),
    [size, lanes, rings, labels, coverRight],
  );

  return (
    <div ref={box} className="absolute inset-0 overflow-hidden bg-map-water" data-testid="compare-map">
      {layout ? (
        <svg viewBox={layout.viewBox} preserveAspectRatio="xMidYMid meet" role="img" aria-label={title} className="size-full">
          {(() => {
            const { x, y, w, h } = layout.box;
            const u = layout.unit;
            const cx = x + w * 0.45;
            const cy = y + h * 0.5;
            return (
              <>
                <defs>
                  <radialGradient id="cp-parch" gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={Math.max(w, h) * 0.75}>
                    <stop offset="0%" style={{ stopColor: "var(--map-parchment-center)" }} />
                    <stop offset="60%" style={{ stopColor: "var(--map-parchment-mid)" }} />
                    <stop offset="100%" style={{ stopColor: "var(--map-parchment-edge)" }} />
                  </radialGradient>
                  <radialGradient id="cp-vig" gradientUnits="userSpaceOnUse" cx={cx} cy={cy} r={Math.max(w, h) * 0.7}>
                    <stop offset="55%" style={{ stopColor: "var(--bg-base)", stopOpacity: 0 }} />
                    <stop offset="100%" style={{ stopColor: "var(--bg-base)", stopOpacity: 0.95 }} />
                  </radialGradient>
                </defs>
                {/* The coastline mask covers a box; beyond it (India, the steppe) the map is land, inside it the gaps are sea. */}
                <rect x={x} y={y} width={w} height={h} fill="url(#cp-parch)" />
                <rect x={landBox.x} y={landBox.y} width={landBox.w} height={landBox.h} fill="var(--map-water)" />
                <path d={land} fill="url(#cp-parch)" stroke="var(--map-ink)" strokeOpacity={0.25} strokeWidth={u} />
                {lanes.map((lane, i) =>
                  layout.lanes[i]!.d ? (
                    <path
                      key={i}
                      d={layout.lanes[i]!.d}
                      fill="none"
                      stroke={lane.color}
                      strokeWidth={4 * u}
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeDasharray={i === 1 ? `${10 * u} ${6 * u}` : undefined}
                      data-testid={`compare-route-${i === 0 ? "a" : "b"}`}
                    />
                  ) : null,
                )}
                {lanes.map((lane, i) => (
                  <g key={i} fill={lane.color} stroke="var(--map-parchment-center)" strokeWidth={1.5 * u}>
                    {layout.lanes[i]!.dots.map((d) => (
                      <circle key={d.key} cx={d.x} cy={d.y} r={(d.big ? 6.5 : 4.5) * u} />
                    ))}
                  </g>
                ))}
                <g className="font-heading" fill="var(--map-ink)" stroke="var(--map-parchment-center)" strokeWidth={3 * u} paintOrder="stroke">
                  {layout.labels.map((l) => (
                    <text
                      key={l.key}
                      x={l.x + (l.anchor === "start" ? 10 : l.anchor === "end" ? -10 : 0) * u}
                      y={l.y + l.dy * u}
                      textAnchor={l.anchor}
                      dominantBaseline="middle"
                      fontSize={15 * u}
                    >
                      {l.text}
                    </text>
                  ))}
                </g>
                {layout.rings.map((r) => (
                  <g key={r.key} data-testid="compare-ring">
                    <circle cx={r.x} cy={r.y} r={26 * u} fill="none" className="stroke-accent" strokeWidth={2 * u} />
                    <circle cx={r.x} cy={r.y} r={12 * u} className="fill-accent" stroke="var(--map-parchment-center)" strokeWidth={3 * u} />
                    {r.label ? (
                      <g stroke="var(--map-parchment-center)" strokeWidth={3 * u} paintOrder="stroke" textAnchor={r.anchor}>
                        <text x={r.x + (r.anchor === "start" ? 30 : -30) * u} y={r.y - (r.sub ? 6 : 0) * u} dominantBaseline="middle" className="font-heading" fontWeight={700} fontSize={22 * u} fill="var(--map-ink)">
                          {r.label}
                        </text>
                        {r.sub ? (
                          <text x={r.x + (r.anchor === "start" ? 30 : -30) * u} y={r.y + 16 * u} dominantBaseline="middle" className="font-ui" fontSize={13 * u} fill="var(--map-ink)">
                            {r.sub}
                          </text>
                        ) : null}
                      </g>
                    ) : null}
                  </g>
                ))}
                <rect x={x} y={y} width={w} height={h} fill="url(#cp-vig)" pointerEvents="none" />
              </>
            );
          })()}
        </svg>
      ) : null}
      <p className="absolute bottom-3 left-3 m-0 rounded-full bg-surface/80 px-3 py-1 text-12 text-fg-secondary">{note}</p>
    </div>
  );
}
