/**
 * State simulation steps → shell steps, at build time (§6.5): the territory
 * template's focus polity and capital, the facts grid (only what the data
 * gives: ruler, capital, key facts), dated items, and campaign arrows passed in by the page.
 */
import type { KeyFacts, Locale } from "@/domain/schema";
import type { StateSimulationData } from "@/features/states/model";
import { formatDate } from "@/lib/dates";
import { placeNameIn } from "@/lib/places";
import { reignsAt } from "@/lib/rulers";
import { adapterContext, engineFields, shellDateNote, shellSource, shellTerms, shellWorld, shortPlace } from "./stepAdapter";
import { deriveTemplate } from "./templates";
import type { ShellCampaign, ShellStep } from "./types";

const KEY_FACTS = ["area", "population", "army", "economy", "religion", "languages"] as const satisfies readonly (keyof KeyFacts)[];

export interface StateExtras {
  /** Campaign arrows per stage id (routes of the person steps a stage links to). */
  campaigns?: ReadonlyMap<string, ShellCampaign[]>;
}

export function stateSteps(sim: StateSimulationData, locale: Locale, extras: StateExtras = {}): ShellStep[] {
  const c = adapterContext(locale, sim.glossary, sim.themes);
  const { m, tr } = c;
  return sim.steps.map((s, index) => {
    const stage = s.stage;
    const base = engineFields(s, index, c);
    const summary = tr(stage.summary);
    const place = stage.capitalId ? sim.landmarks.find((p) => p.id === stage.capitalId) : undefined;
    const capital = place ? { id: place.id, name: shortPlace(tr(placeNameIn(place, s.year))), center: [place.lng, place.lat] as ShellStep["center"] } : null;
    const rulers = reignsAt(s.polityId, s.year, sim.political.reigns)
      .map((r) => sim.political.rulers.find((x) => x.id === r.rulerId))
      .filter((r) => !!r)
      .map((r) => tr(r.name));
    const facts: NonNullable<ShellStep["facts"]> = [
      ...(rulers.length ? [{ key: "ruler", label: m.polity.ruler, value: rulers.join(", ") }] : []),
      ...(capital ? [{ key: "capital", label: m.polity.capital, value: capital.name }] : []),
      ...KEY_FACTS.flatMap((k) => (stage.keyFacts?.[k] ? [{ key: k, label: m.states.facts[k], value: tr(stage.keyFacts[k]!) }] : [])),
    ];
    return {
      ...base,
      dateLabel: formatDate(stage.date, m),
      // The stage's own mood names it ("Tənəzzül", "Qələbə"): the event icon would call a decline an exile.
      kind: m.mood[stage.mood],
      nodeLabel: shortPlace(base.placeName),
      template: deriveTemplate({ ...(stage.template ? { template: stage.template } : {}), stateStage: true }),
      stampId: null,
      from: null,
      narrative: null,
      summary,
      sources: stage.sources.map(shellSource),
      choice: null,
      battle: null,
      more: { date: shellDateNote(stage.date, c), primary: null, terms: shellTerms([summary], c), world: shellWorld(s.world, s.year, c) },
      age: null,
      portrait: null,
      focusPolityId: s.polityId,
      capital,
      campaigns: extras.campaigns?.get(stage.id) ?? [],
      facts,
      events: (stage.events ?? []).map((e) => ({ date: e.date, text: tr(e.text) })),
    };
  });
}
