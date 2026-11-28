"use client";

import { cx } from "@/lib/cx";
import type { ShellData } from "../types";

/**
 * Rulers of a state simulation on a true year scale (§6.5 "sülalə zolağı"):
 * each reign as wide as it lasted, in its polity's colour, the ruler of the
 * current step in full colour and a marker on the step year. From the reign
 * table, so it follows corrections to the data.
 */
export function DynastyStrip({ dynasty, year, label }: { dynasty: NonNullable<ShellData["dynasty"]>; year: number; label: string }) {
  const { from, to, reigns } = dynasty;
  if (!reigns.length) return null;
  const span = Math.max(1, to - from);
  const pct = (y: number) => ((Math.min(Math.max(y, from), to) - from) / span) * 100;
  const current = reigns.find((r) => r.from <= year && year <= r.to);
  return (
    <div className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-3 md:grid-cols-[120px_minmax(0,1fr)]" data-testid="dynasty-strip">
      <span className="text-12 uppercase tracking-[0.18em] text-fg-secondary">{label}</span>
      <div className="relative h-8 overflow-hidden rounded-button bg-fg/8" role="group" aria-label={label}>
        {reigns.map((r) => {
          const on = r === current;
          const left = pct(r.from);
          const width = Math.max(pct(r.to) - left, 0.6);
          return (
            <div
              key={`${r.rulerId}-${r.from}`}
              title={`${r.name} · ${r.from}–${r.to}`}
              aria-current={on ? "true" : undefined}
              className={cx(
                "absolute inset-y-0 flex items-center overflow-hidden whitespace-nowrap border-r border-surface px-2 text-12 leading-none transition-colors duration-500",
                on ? "font-semibold" : "text-fg-secondary",
              )}
              // Only the background of the other reigns is dimmed, so their names keep their contrast.
              style={{
                left: `${left}%`,
                width: `${width}%`,
                background: on ? r.color : `color-mix(in srgb, ${r.color} 38%, var(--bg-base))`,
                ...(on ? { color: r.ink } : {}),
              }}
              data-ruler={r.rulerId}
            >
              {width > 7 ? r.name : ""}
            </div>
          );
        })}
        <div aria-hidden className="absolute inset-y-0 w-0.5 bg-accent transition-[left] duration-700" style={{ left: `${pct(year)}%` }} />
      </div>
    </div>
  );
}
