/**
 * View model of the place page (§6.7), built at build time: only strings and
 * numbers reach the client. Every item comes from data: simulation steps that
 * happened at the place (all categories), the polities whose capital it was
 * on the drawn maps, and the announced chapters that have no simulation yet.
 */
import type { HistoryRepository } from "@/data/repository";
import { entityPath, resolveRef } from "@/domain/registry";
import type { ClaimType, Locale, PlaceType } from "@/domain/schema";
import { eventsAtPlace, type IndexedEvent } from "@/lib/historyIndex";
import { getMessages, t } from "@/lib/i18n";
import { genitive } from "@/lib/nameCase";
import { clipToLifetime, placeMembership, type MembershipSpan } from "@/lib/placeHistory";
import { pickThemeId } from "@/lib/theme";

/** person/state: a step of that simulation; war: a war day; battle: a war day that is a battle; capital: a span on the maps. */
export type PlaceItemKind = "person" | "state" | "war" | "battle" | "capital" | "upcoming";

export interface PlaceItem {
  id: string;
  kind: PlaceItemKind;
  /** Year column: "1501", or the span of a capital "1472–1500". */
  when: string;
  /** Day and month under the year when the step has them ("8 noyabr"). */
  whenDetail: string | null;
  year: number;
  themeId: string;
  /** Whose story it is, or which polity: "Şah İsmayıl Xətai", "Qaraqoyunlu". */
  subject: string;
  title: string;
  /** The step in its simulation (a capital: the polity's simulation, when there is one). */
  href: string | null;
  /** The place's key moments (a coronation, a commemorated day) are drawn larger, with the simulation button. */
  major: boolean;
  claimType: ClaimType;
}

export type PlaceMembership =
  | { kind: "polity"; from: number; to: number; polityId: string; name: string; color: string; capital: boolean; vassalOf: string | null }
  | { kind: "gap"; from: number; to: number };

export interface PlaceView {
  id: string;
  name: string;
  /** Today's name when it differs ("Diyarbəkir (Türkiyə)"). */
  modern: string | null;
  type: PlaceType;
  description: string;
  sources: { title: string; url: string | null }[];
  /** Theme of the first item: the page opens in it and follows the items as they scroll by. */
  themeId: string;
  /** Year of the first item, for the way back to the time map. */
  firstYear: number;
  stats: { steps: number; capitals: number };
  items: PlaceItem[];
  membership: PlaceMembership[];
}

export interface PlaceLabels {
  /** "{name} paytaxtı" with the name in the genitive. */
  capitalOf: string;
}

/** Name before a parenthesis: "Səfəvilər (Nadirin hakimiyyəti)" → "Səfəvilər". */
const baseName = (name: string) => name.split(" (")[0]!.trim();

const kindOf = (e: IndexedEvent, isBattle: boolean): PlaceItemKind =>
  e.entityType === "person" ? "person" : e.entityType === "state" ? "state" : isBattle ? "battle" : "war";

export async function buildPlaceView(repo: HistoryRepository, id: string, locale: Locale, labels: PlaceLabels): Promise<PlaceView | null> {
  const [places, index, metas, eras, registry, polities, states, battles, commemorations] = await Promise.all([
    repo.listPlaces(),
    repo.getHistoryIndex(),
    repo.listTerritorySnapshots(),
    repo.listEras(),
    repo.getRegistry(),
    repo.listPolities(),
    repo.listStates(),
    repo.listBattles(),
    repo.listCommemorations(),
  ]);
  const place = places.find((p) => p.id === id);
  if (!place) return null;
  const m = getMessages(locale);
  const tr = (x: Parameters<typeof t>[0]) => t(x, locale);

  // A war day that is a battle shows the battle's name; a commemorated victory day is a key moment.
  const battleByStep = new Map(battles.map((b) => [`conflict:${b.conflictId}:${b.stepId}`, b]));
  const commemorated = new Set(commemorations.filter((c) => c.style === "victory" && c.ref?.stepId).map((c) => `${c.ref!.type}:${c.ref!.id}:${c.ref!.stepId}`));

  const steps: PlaceItem[] = eventsAtPlace(index, id).map((e) => {
    const battle = battleByStep.get(e.key);
    return {
      id: e.key,
      kind: kindOf(e, !!battle),
      when: e.date.certainty === "exact" ? String(e.date.year) : `~${e.date.year}`,
      whenDetail: e.date.month && e.date.day ? `${e.date.day} ${m.months[e.date.month - 1]}` : null,
      year: e.date.year,
      themeId: e.themeId,
      subject: tr(battle ? battle.name : e.entityTitle),
      title: tr(e.title),
      href: e.href,
      major: e.icon === "coronation" || commemorated.has(e.key),
      claimType: e.claimType,
    };
  });

  const snapshots = (await Promise.all(metas.map((s) => repo.getTerritorySnapshot(s.id)))).filter((s) => s !== null);
  const spans: MembershipSpan[] = clipToLifetime(placeMembership(id, [place.lng, place.lat], snapshots), place.periods);
  const stateOf = new Map(states.map((s) => [s.polityId, s.id]));
  const yearTheme = (year: number) => pickThemeId({ year, entityEras: [], allEras: eras });
  const capitals: PlaceItem[] = spans.flatMap((s) => {
    if (s.kind !== "polity" || !s.capital) return [];
    const name = tr(s.name);
    const state = stateOf.get(s.polityId);
    return [
      {
        id: `capital:${s.polityId}:${s.from}`,
        kind: "capital" as const,
        when: s.from === s.to ? String(s.from) : `${s.from}–${s.to}`,
        whenDetail: null,
        year: s.from,
        themeId: yearTheme(s.from),
        subject: name,
        title: labels.capitalOf.replace("{name}", genitive(baseName(name))),
        href: state ? entityPath("state", state) : null,
        major: false,
        claimType: "fact" as const,
      },
    ];
  });

  const upcoming: PlaceItem[] = (place.upcoming ?? []).map((u, i) => {
    const ref = u.ref ? resolveRef(u.ref, registry) : null;
    return {
      id: `upcoming:${i}`,
      kind: "upcoming" as const,
      when: String(u.year),
      whenDetail: null,
      year: u.year,
      themeId: yearTheme(u.year),
      subject: ref ? tr(ref.title) : "",
      title: tr(u.title),
      href: null,
      major: false,
      claimType: "fact" as const,
    };
  });

  // Steps keep their order within a year; a capital span opens its year, an announced chapter closes it.
  const rank: Record<PlaceItemKind, number> = { capital: 0, person: 1, state: 1, war: 1, battle: 1, upcoming: 2 };
  const items = [...capitals, ...steps, ...upcoming]
    .map((item, i) => ({ item, i }))
    .sort((a, b) => a.item.year - b.item.year || rank[a.item.kind] - rank[b.item.kind] || a.i - b.i)
    .map((x) => x.item);

  const polityName = new Map(polities.map((p) => [p.id, tr(p.name)]));
  const name = tr(place.names.historical);
  const modern = place.names.modern ? tr(place.names.modern) : null;
  return {
    id: place.id,
    name,
    modern: modern && modern !== name ? modern : null,
    type: place.type,
    description: tr(place.description),
    sources: (place.sources ?? []).map((s) => ({ title: s.title, url: s.url ?? null })),
    themeId: items[0]?.themeId ?? yearTheme(place.periods[0]!.from),
    firstYear: items[0]?.year ?? place.periods[0]!.from,
    stats: { steps: steps.length, capitals: new Set(capitals.map((c) => c.subject)).size },
    items,
    membership: spans.map((s) =>
      s.kind === "gap"
        ? s
        : {
            kind: "polity" as const,
            from: s.from,
            to: s.to,
            polityId: s.polityId,
            name: tr(s.name),
            color: s.color,
            capital: s.capital,
            vassalOf: s.vassalOf ? (polityName.get(s.vassalOf) ?? s.vassalOf) : null,
          },
    ),
  };
}
