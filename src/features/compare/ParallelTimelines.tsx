"use client";

import { useTranslations } from "next-intl";
import type { CompareOwner, LaneColor } from "@/data/compare";
import { useRouter } from "@/i18n/navigation";
import { axisRange, type LaneEvent } from "@/lib/compare";
import { cx } from "@/lib/cx";
import { axisTicks, type Mark, type PairView } from "./model";
import { useTr } from "./useTr";

/** Year as a fraction, so steps of one year with known months spread out a little. */
const at = (e: LaneEvent) => e.date.year + (e.date.month ? (e.date.month - 0.5) / 12 : 0.5);

export interface Legend {
  place: string | null;
  enemy: string | null;
}

/**
 * Two lanes on one year axis (§6.8): each life or period as a bar in its
 * colour, its steps as dots, the steps where the two stories cross marked
 * (gold: a meeting or a shared place, red: a battle against the same enemy).
 * The dots are a picture for the pointer; the step lists below the axis are
 * the keyboard's way into the same steps.
 */
export function ParallelTimelines({ a, b, view, legend }: { a: CompareOwner; b: CompareOwner; view: PairView; legend: Legend }) {
  const t = useTranslations("pages.compare");
  const tr = useTr();
  const router = useRouter();
  const range = axisRange(a, b);
  const span = range.to - range.from;
  const pos = (year: number) => `${((year - range.from) / span) * 100}%`;
  const ticks = axisTicks(range);
  const overlap = view.comparison.overlap;

  const lane = (side: "a" | "b", owner: CompareOwner, color: LaneColor, marks: Record<string, Mark>) => (
    <div className="grid grid-cols-1 items-center gap-x-3.5 gap-y-1 sm:grid-cols-[110px_minmax(0,1fr)] md:grid-cols-[150px_minmax(0,1fr)]" data-testid={`compare-lane-${side}`}>
      <span className="truncate text-13" style={{ color: color.ui }}>
        {tr(owner.title)}
      </span>
      <div className="relative h-10 rounded-[10px] bg-fg/[0.03]">
        {owner.fromYear !== null && owner.toYear !== null ? (
          <span
            aria-hidden
            className="absolute top-4 h-2 rounded-full opacity-60"
            style={{ left: pos(owner.fromYear), width: `max(8px, calc(${pos(owner.toYear + 1)} - ${pos(owner.fromYear)}))`, background: color.ui }}
          />
        ) : null}
        {owner.events.map((e) => {
          const mark = marks[e.stepId];
          const big = !!mark || e.icon === "coronation";
          return (
            <span
              key={e.key}
              aria-hidden
              title={`${e.date.year} · ${tr(e.title)}`}
              onClick={() => router.push(e.href)}
              className={cx(
                "absolute -translate-x-1/2 cursor-pointer rounded-full border-2 border-surface transition-transform hover:scale-125",
                big ? "top-3 size-4" : "top-[14px] size-3",
                mark === "place" ? "bg-accent" : mark === "enemy" ? "bg-negative" : null,
              )}
              style={{ left: pos(at(e)), ...(mark ? {} : { background: color.ui, opacity: big ? 1 : 0.85 }) }}
              data-mark={mark ?? undefined}
            />
          );
        })}
      </div>
    </div>
  );

  return (
    <div className="flex flex-col gap-3.5">
      <h2 id="compare-axis-title" className="sr-only">
        {t("axis")}
      </h2>
      {/* On phones the axis scrolls sideways; the region is focusable so the keyboard can scroll it too. */}
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="compare-axis-title">
        <div className="relative flex flex-col gap-3.5 pr-5 sm:min-w-[600px]" data-testid="compare-axis">
          {/* Shared years and meetings cross both lanes. */}
          <div aria-hidden className="pointer-events-none absolute inset-y-0 right-5 left-0 sm:left-[124px] md:left-[164px]">
            {overlap ? (
              <span
                className="absolute top-0 bottom-6 rounded-[10px] bg-accent/10"
                style={{ left: pos(overlap.from), width: `max(4px, calc(${pos(overlap.to + 1)} - ${pos(overlap.from)}))` }}
              />
            ) : null}
            {view.comparison.meetings.map((m) => {
              const e = a.events.find((x) => x.stepId === m.a)!;
              return <span key={`${m.a}|${m.b}`} className="absolute top-5 bottom-11 w-0.5 bg-accent/70" style={{ left: pos(at(e)) }} data-testid="compare-meeting-line" />;
            })}
          </div>
          {lane("a", a, view.colors.a, view.marks.a)}
          {lane("b", b, view.colors.b, view.marks.b)}
          <div aria-hidden className="grid grid-cols-1 gap-3.5 sm:grid-cols-[110px_minmax(0,1fr)] md:grid-cols-[150px_minmax(0,1fr)]">
            <span className="hidden sm:block" />
            <div className="relative h-5 text-12 text-fg-muted tabular-nums">
              {ticks.map((y, i) => (
                // Phones keep every other year label.
                <span
                  key={y}
                  className={cx("absolute", i === 0 && pos(y) === "0%" ? "" : "-translate-x-1/2", i % 2 === 1 && "max-sm:hidden")}
                  style={{ left: pos(y) }}
                >
                  {y}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>
      {legend.place || legend.enemy ? (
        <ul className="m-0 flex list-none flex-wrap gap-x-[18px] gap-y-2 p-0 text-13 text-fg-secondary" data-testid="compare-legend">
          {legend.place ? (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-3 rounded-full bg-accent" />
              {legend.place}
            </li>
          ) : null}
          {legend.enemy ? (
            <li className="flex items-center gap-2">
              <span aria-hidden className="size-3 rounded-full bg-negative" />
              {legend.enemy}
            </li>
          ) : null}
        </ul>
      ) : null}
    </div>
  );
}
