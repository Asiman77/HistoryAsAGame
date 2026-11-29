import { resolveRef } from "@/domain/registry";
import type { EntityRef, HistoricalDate, ImageAsset, LifeEvent, Locale, LocalizedText, RELATION_TYPES } from "@/domain/schema";
import type { Lane, LaneEvent, OwnerType } from "@/lib/compare";
import { buildRoute } from "@/lib/geo";
import { getMessages } from "@/lib/i18n";
import { DEFAULT_THEME_ID, eraForYear, eraViews, pickThemes, type EraView, type ThemeMap } from "@/lib/theme";
import { ensureContrast, withLightness } from "@/theme/color";
import { tokensForTheme } from "@/theme/resolve";
import { BASE_THEME_TOKENS } from "@/theme/tokens";
import type { HistoryRepository } from "./repository";

/** A lane's colour: as drawn on the parchment map, and light enough for marks on the dark page. */
export interface LaneColor {
  map: string;
  ui: string;
}

export interface CompareOwner extends Lane {
  image?: ImageAsset;
  /** "təq. 1425 — 1478" for a person, the years of a state or war. */
  years: string;
  /** Period theme of the owner (its chip wears it). */
  themeId: string;
  /** The period's own colour; `alt` when both lanes would have the same one. */
  color: LaneColor;
  alt: LaneColor;
}

export interface CompareRelation {
  from: string;
  to: string;
  type: (typeof RELATION_TYPES)[number];
  note: LocalizedText | null;
}

/** Everything the compare page needs, computed at build time; the pair is picked in the browser (?a=&b=). */
export interface CompareData {
  owners: CompareOwner[];
  /** Catalogue places that steps point at: name and position. */
  places: Record<string, { name: LocalizedText; lat: number; lng: number }>;
  /** Battles that steps point at: name and link (null when it has no page yet). */
  battles: Record<string, { name: LocalizedText; href: string | null }>;
  /** Polities fought in the steps' battles. */
  polities: Record<string, LocalizedText>;
  /** Relations between persons (data/relations.json). */
  relations: CompareRelation[];
  eras: EraView[];
  themes: ThemeMap;
}

const round = (n: number) => Math.round(n * 1000) / 1000;

/** At most `max` points of a long smoothed curve, keeping both ends. */
function thin(coords: [number, number][], max = 40): [number, number][] {
  if (coords.length <= max) return coords;
  const step = (coords.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => coords[Math.round(i * step)]!);
}

export async function loadCompareData(repo: HistoryRepository, locale: Locale = "az"): Promise<CompareData> {
  const [index, persons, states, conflicts, battles, places, registry, eras, themes, polities] = await Promise.all([
    repo.getHistoryIndex(),
    repo.listPersons(),
    repo.listStates(),
    repo.listConflicts(),
    repo.listBattles(),
    repo.listPlaces(),
    repo.getRegistry(),
    repo.listEras(),
    repo.listThemes(),
    repo.listPolities(),
  ]);
  const m = getMessages(locale);
  const year = (d: HistoricalDate) => `${d.certainty === "exact" ? "" : m.date.approxPrefix}${d.year}`;
  const themeOf = (eraIds: string[], own?: string) => own ?? eras.find((e) => e.id === eraIds[0])?.themeId ?? DEFAULT_THEME_ID;
  const bg = BASE_THEME_TOKENS["bg-base"];
  const laneColor = (hex: string): LaneColor => ({ map: hex, ui: ensureContrast(withLightness(hex, 0.72, 0.16), bg, 4.5) });
  const colorsOf = (themeId: string) => {
    const th = themes[themeId] ?? themes[DEFAULT_THEME_ID]!;
    const tokens = tokensForTheme(th.id, th.ui, th.palette.primary);
    return { color: laneColor(tokens.secondary), alt: laneColor(tokens["secondary-2"]) };
  };

  type Step = Pick<LifeEvent, "id" | "location"> & Partial<Pick<LifeEvent, "fromLocation" | "route" | "outcome">>;
  type Source = { type: OwnerType; id: string; title: LocalizedText; image?: ImageAsset; years: string; themeId: string; steps: Step[] };
  const sources: Source[] = [
    ...(await Promise.all(
      persons.map(async (p) => ({
        type: "person" as const,
        id: p.id,
        title: p.shortName ?? p.name,
        ...(p.portrait ? { image: p.portrait } : {}),
        years: `${year(p.birth.date)} — ${year(p.death.date)}`,
        // The era the person ends in, as on the person cards and the final.
        themeId: p.themeId ?? eraForYear(eras.filter((e) => p.eraIds.includes(e.id)), p.death.date.year)?.themeId ?? themeOf(p.eraIds),
        steps: await repo.getEvents(p.id),
      })),
    )),
    ...(await Promise.all(
      states.map(async (s) => ({
        type: "state" as const,
        id: s.id,
        title: s.name,
        ...(s.image ? { image: s.image } : {}),
        years: s.years,
        themeId: themeOf(s.eraIds, s.themeId),
        steps: await repo.getStateSteps(s.id),
      })),
    )),
    ...(await Promise.all(
      conflicts.map(async (c) => ({ type: "conflict" as const, id: c.id, title: c.name, years: c.years, themeId: themeOf(c.eraIds, c.themeId), steps: await repo.getConflictDays(c.id) })),
    )),
  ];

  // A war day that is a battle refers to it as well as any battle it links to (backend CompareReader.BATTLES).
  const dayBattles = new Map<string, string[]>();
  for (const b of battles) dayBattles.set(`conflict:${b.conflictId}:${b.stepId}`, [...(dayBattles.get(`conflict:${b.conflictId}:${b.stepId}`) ?? []), b.id]);

  const battleRefs = new Map<string, EntityRef>();
  const owners: CompareOwner[] = sources.map((src) => {
    const enemyOf = new Map(src.steps.map((st) => [st.id, st.outcome?.enemyPolityId ?? null]));
    const placeOf = new Map(src.steps.map((st) => [st.id, st.location.name]));
    const events: LaneEvent[] = index
      .filter((e) => e.entityType === src.type && e.entityId === src.id)
      .map((e) => {
        const linked = e.related.filter((r) => r.type === "battle");
        linked.forEach((r) => battleRefs.has(r.id) || battleRefs.set(r.id, r));
        const ids = [...new Set([...linked.map((r) => r.id), ...(dayBattles.get(e.key) ?? [])])].sort();
        return {
          key: e.key,
          stepId: e.stepId,
          title: e.title,
          date: e.date,
          placeId: e.placeId,
          lat: e.lat,
          lng: e.lng,
          icon: e.icon,
          mood: e.mood,
          claimType: e.claimType,
          themeId: e.themeId,
          href: e.href,
          battles: ids,
          enemy: enemyOf.get(e.stepId) ?? null,
          ...(placeOf.has(e.stepId) ? { placeName: placeOf.get(e.stepId)! } : {}),
        };
      });
    // Wars stay on a small front: a line through 44 days would only scribble, so they show points only.
    const path: [number, number][] = [];
    if (src.type !== "conflict")
      for (const step of src.steps) {
        const route = buildRoute(step);
        const pts = route ? thin(route.geometry.coordinates as [number, number][]) : [[step.location.lng, step.location.lat] as [number, number]];
        for (const [lng, lat] of pts) {
          const p: [number, number] = [round(lng), round(lat)];
          const last = path.at(-1);
          if (!last || last[0] !== p[0] || last[1] !== p[1]) path.push(p);
        }
      }
    return {
      type: src.type,
      id: src.id,
      title: src.title,
      ...(src.image ? { image: src.image } : {}),
      years: src.years,
      themeId: src.themeId,
      ...colorsOf(src.themeId),
      fromYear: events[0]?.date.year ?? null,
      toYear: events.at(-1)?.date.year ?? null,
      events,
      path,
    };
  });

  for (const b of battles) if (!battleRefs.has(b.id)) battleRefs.set(b.id, { type: "battle", id: b.id });
  const battleInfo = Object.fromEntries(
    [...battleRefs.values()].map((ref) => {
      const r = resolveRef(ref, registry);
      return [ref.id, { name: r.title, href: r.href }];
    }),
  );
  const usedPlaces = new Set(owners.flatMap((o) => o.events.map((e) => e.placeId).filter((id): id is string => !!id)));
  const placeInfo = Object.fromEntries(
    places.filter((p) => usedPlaces.has(p.id)).map((p) => [p.id, { name: p.names.historical, lat: p.lat, lng: p.lng }]),
  );
  const enemies = new Set(owners.flatMap((o) => o.events.map((e) => e.enemy).filter((id): id is string => !!id)));
  const relations = new Map<string, CompareRelation>();
  for (const p of persons)
    for (const r of await repo.getRelations(p.id)) relations.set(`${r.from}|${r.to}|${r.type}`, { from: r.from, to: r.to, type: r.type, note: r.note ?? null });
  const usedThemes = new Set([DEFAULT_THEME_ID, ...eras.map((e) => e.themeId), ...owners.flatMap((o) => o.events.map((e) => e.themeId))]);

  return {
    owners: owners.filter((o) => o.events.length > 0),
    places: placeInfo,
    battles: battleInfo,
    polities: Object.fromEntries(polities.filter((p) => enemies.has(p.id)).map((p) => [p.id, p.name])),
    relations: [...relations.values()],
    eras: eraViews(eras, themes),
    themes: pickThemes(themes, usedThemes),
  };
}
