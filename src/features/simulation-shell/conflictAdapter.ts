/**
 * War days → shell steps, at build time. The war screens move to the shell
 * in phase 9; curriculum topics (phase 7) already tell war days with these steps.
 */
import type { HistoricalDate, Locale } from "@/domain/schema";
import type { ConflictSimulationData } from "@/features/conflicts/model";
import { formatDate } from "@/lib/dates";
import { t } from "@/lib/i18n";
import { haversineKm } from "./choreography";
import { adapterContext, engineFields, shellDateNote, shellSource, shellTerms, shortPlace } from "./stepAdapter";
import { deriveTemplate } from "./templates";
import type { ShellData, ShellSettlement, ShellStep } from "./types";

/** "27.09"; the year alone when the source gives no day. */
export const dayMonth = (d: HistoricalDate) =>
  d.day && d.month ? `${String(d.day).padStart(2, "0")}.${String(d.month).padStart(2, "0")}` : String(d.year);

export function conflictSteps(sim: ConflictSimulationData, locale: Locale): ShellStep[] {
  const c = adapterContext(locale, sim.glossary, sim.themes);
  const { m, tr } = c;
  return sim.steps.map((s, index) => {
    const day = s.day;
    const base = engineFields(s, index, c);
    const summary = tr(day.summary);
    return {
      ...base,
      dateLabel: formatDate(day.date, m),
      kind: m.war.kinds[day.kind],
      nodeLabel: shortPlace(base.placeName),
      // Every day of a war is in the same year: the node shows the day (artboard: "27.09").
      timeLabel: dayMonth(day.date),
      template: deriveTemplate({ ...(day.template ? { template: day.template } : {}), warDay: true }),
      stampId: null,
      from: null,
      narrative: null,
      summary,
      sources: day.sources.map(shellSource),
      choice: null,
      battle: null,
      more: { date: shellDateNote(day.date, c), primary: null, terms: shellTerms([summary], c), world: [] },
      age: null,
      portrait: null,
      war: { conflictId: sim.conflict.id, order: index },
    };
  });
}

/**
 * Settlements of the war for the liberation template: those with a coordinate,
 * at the day that first named them, with their place in that day's wave
 * (distance from the day's place, nearest first). Districts are big dots.
 */
export function conflictLiberation(sim: ConflictSimulationData, locale: Locale): NonNullable<ShellData["liberation"]> {
  const located = sim.settlements.filter((s) => s.lat !== undefined && s.lng !== undefined && sim.liberatedAt[s.id] !== undefined);
  const settlements: ShellSettlement[] = [];
  for (const [i, step] of sim.steps.entries()) {
    const day = located.filter((s) => sim.liberatedAt[s.id] === i);
    const from: [number, number] = [step.location.lng, step.location.lat];
    const km = day.map((s) => haversineKm(from, [s.lng!, s.lat!]));
    const far = Math.max(0, ...km);
    for (const [j, s] of day.entries())
      settlements.push({
        id: s.id,
        name: t(s.name, locale),
        center: [s.lng!, s.lat!],
        at: i,
        big: s.kind === "city" || s.kind === "town" || s.kind === "district",
        wave: far > 0 ? km[j]! / far : 0,
      });
  }
  return { conflictId: sim.conflict.id, settlements };
}
