/**
 * War days → shell steps, at build time. The war screens move to the shell
 * in phase 9; curriculum topics (phase 7) already tell war days with these steps.
 */
import type { HistoricalDate, Locale } from "@/domain/schema";
import type { ConflictSimulationData } from "@/features/conflicts/model";
import { formatDate } from "@/lib/dates";
import { format, t } from "@/lib/i18n";
import { ordinal } from "@/lib/ordinal";
import { haversineKm } from "./choreography";
import { adapterContext, type AdapterContext, engineFields, shellDateNote, shellSource, shellTerms, shortPlace } from "./stepAdapter";
import { deriveTemplate } from "./templates";
import type { ShellData, ShellSettlement, ShellStep, ShellWarDay } from "./types";

/** "27.09"; the year alone when the source gives no day. */
export const dayMonth = (d: HistoricalDate) =>
  d.day && d.month ? `${String(d.day).padStart(2, "0")}.${String(d.month).padStart(2, "0")}` : String(d.year);

export interface ConflictExtras {
  /** The day the war's victory is commemorated (data/commemorations.json, style "victory"). */
  culminationId?: string | null;
}

/** "Cəbhə xətti: Murovdan Horadizə" → "Cəbhə xətti" (timeline nodes, key days). */
export const dayPlace = (name: string) => shortPlace(name).split(":")[0]!.trim();

function warDay(sim: ConflictSimulationData, index: number, c: AdapterContext, extras: ConflictExtras): ShellWarDay {
  const { m, tr } = c;
  const s = sim.steps[index]!;
  const day = s.day;
  const byDistrict = new Map<string, ShellWarDay["liberated"][number]["places"]>();
  let fresh = 0;
  for (const st of s.liberatedNow) {
    const repeated = (sim.liberatedAt[st.id] ?? index) < index;
    if (!repeated) fresh++;
    const district = tr(st.district);
    byDistrict.set(district, [
      ...(byDistrict.get(district) ?? []),
      { name: tr(st.name), kind: st.kind === "village" ? null : m.war.settlementKinds[st.kind], repeated, located: st.lat !== undefined && st.lng !== undefined },
    ]);
  }
  const extra = day.extraLiberated;
  const hasExtra = !!extra && !!(extra.villages || extra.towns || extra.heights);
  return {
    conflictId: sim.conflict.id,
    order: index,
    kind: day.kind,
    dayNumber: day.dayNumber ?? null,
    counter: day.dayNumber
      ? { eyebrow: m.war.counterOf, value: format(m.war.counterDay, { n: ordinal(day.dayNumber) }), date: formatDate(day.date, m) }
      : { eyebrow: m.war.kinds[day.kind], value: [day.date.day, day.date.month ? m.months[day.date.month - 1] : null].filter(Boolean).join(" ") || String(day.date.year), date: String(day.date.year) },
    culmination: !!extras.culminationId && extras.culminationId === day.id,
    liberated: [...byDistrict].map(([district, places]) => ({ district, places })),
    liberatedNew: fresh,
    liberatedTotal: s.liberatedTotal,
    extra: hasExtra ? format(m.war.extraLiberated, { villages: extra!.villages ?? 0, towns: extra!.towns ?? 0, heights: extra!.heights ?? 0 }) : null,
    commanders: (day.commanders ?? []).flatMap((id) => {
      const cm = sim.commanders.find((x) => x.id === id);
      return cm ? [{ id, name: tr(cm.name), position: tr(cm.position) }] : [];
    }),
    fallen: (day.fallenHeroes ?? []).flatMap((id) => {
      const h = sim.heroes.find((x) => x.id === id);
      return h ? [{ id, name: tr(h.name), rank: tr(h.rank) }] : [];
    }),
    statement: day.officialStatement ? { title: tr(day.officialStatement.title), url: day.officialStatement.url } : null,
  };
}

export function conflictSteps(sim: ConflictSimulationData, locale: Locale, extras: ConflictExtras = {}): ShellStep[] {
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
      nodeLabel: dayPlace(base.placeName),
      // Every day of a war is in the same year: the node shows the day (artboard: "27.09").
      timeLabel: dayMonth(day.date),
      // WarDay artboard: "← 17 oktyabr", "22 oktyabr →".
      ...(day.date.day && day.date.month ? { navLabel: `${day.date.day} ${m.months[day.date.month - 1]}` } : {}),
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
      war: warDay(sim, index, c, extras),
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
    const near = Math.min(...km);
    const span = Math.max(...km) - near;
    for (const [j, s] of day.entries())
      settlements.push({
        id: s.id,
        name: t(s.name, locale),
        center: [s.lng!, s.lat!],
        at: i,
        big: s.kind === "city" || s.kind === "town" || s.kind === "district",
        wave: span > 0 ? (km[j]! - near) / span : 0,
      });
  }
  return { conflictId: sim.conflict.id, settlements };
}
