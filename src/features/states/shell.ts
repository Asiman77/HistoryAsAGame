/**
 * A state simulation for the SimulationShell (FRONTEND_SPEC §6.5), at build
 * time: stages as territory steps, campaign arrows from the routes of the
 * person steps the stages link to, the dynasty strip from the reign table,
 * and the final screen's quiz. Nothing is written by hand.
 */
import { loadPoliticalContext } from "@/data/political";
import type { HistoryRepository } from "@/data/repository";
import type { Locale, State } from "@/domain/schema";
import { buildDeck, type QuizQuestion } from "@/features/final/quiz";
import { buildJourney, type Journey } from "@/features/simulation/model";
import { stateSteps } from "@/features/simulation-shell/stateAdapter";
import { adapterContext, shellFrame, shortPlace } from "@/features/simulation-shell/stepAdapter";
import type { ShellCampaign, ShellData, ShellReign } from "@/features/simulation-shell/types";
import { t } from "@/lib/i18n";
import { contrast } from "@/theme/color";
import { BASE_THEME_TOKENS, STATIC_TOKENS } from "@/theme/tokens";
import { buildStateSimulation, type StateSimulationData } from "./model";

/** Person steps that draw a campaign arrow: marches and battles with a route. */
const CAMPAIGN_TYPES = new Set(["battle", "journey"]);

export interface StateShellLabels {
  back: string;
  final: string;
  /** "Dövlət simulyasiyası" */
  kind: string;
}

export interface StateShell {
  shell: ShellData;
  sim: StateSimulationData;
  state: State;
  deck: QuizQuestion[];
  lastIndex: number;
  /** Rulers of the years of the story who have a person simulation. */
  rulers: { id: string; name: string; href: string }[];
}

export async function buildStateShell(repo: HistoryRepository, id: string, locale: Locale, labels: StateShellLabels): Promise<StateShell | null> {
  const [state, stages, eras, places, snapshots, polities, worldEvents, glossary, registry, themes] = await Promise.all([
    repo.getState(id),
    repo.getStateSteps(id),
    repo.listEras(),
    repo.listPlaces(),
    repo.listTerritorySnapshots(),
    repo.listPolities(),
    repo.listWorldEvents(),
    repo.getGlossary(),
    repo.getRegistry(),
    repo.listThemes(),
  ]);
  if (!state || !stages.length) return null;
  const from = stages[0]!.date.year;
  const to = stages.at(-1)!.date.year;
  const political = await loadPoliticalContext(repo, from, to);
  const polityColors = Object.fromEntries(polities.map((p) => [p.id, p.color]));
  const sim = buildStateSimulation(state, stages, { eras, places, snapshots, polityColors, worldEvents, glossary, registry, political, themes });
  const tr = (x: Parameters<typeof t>[0]) => t(x, locale);

  // Journeys of the persons the stages link to, for their routes.
  const personIds = [...new Set(stages.flatMap((s) => (s.related ?? []).filter((r) => r.type === "person" && r.stepId).map((r) => r.id)))];
  const journeys = new Map<string, Journey>();
  await Promise.all(
    personIds.map(async (pid) => {
      const [person, events] = await Promise.all([repo.getPerson(pid), repo.getEvents(pid)]);
      if (person && events.length) journeys.set(pid, buildJourney(person, events, eras));
    }),
  );
  const campaigns = new Map<string, ShellCampaign[]>();
  for (const stage of stages) {
    const out: ShellCampaign[] = [];
    for (const r of stage.related ?? []) {
      if (r.type !== "person" || !r.stepId) continue;
      const step = journeys.get(r.id)?.steps.find((x) => x.id === r.stepId);
      if (step?.route && step.route.length > 1 && CAMPAIGN_TYPES.has(step.event.type)) out.push({ label: `${tr(step.event.title)} · ${step.year}`, route: step.route });
    }
    if (out.length) campaigns.set(stage.id, out);
  }

  const steps = stateSteps(sim, locale, { campaigns });
  const c = adapterContext(locale, sim.glossary, sim.themes);

  const dynastyIds = state.dynasty ?? [state.polityId];
  const reigns: ShellReign[] = political.reigns
    .filter((r) => dynastyIds.includes(r.polityId) && r.end.year >= from && r.start.year <= to)
    .sort((a, b) => a.start.year - b.start.year)
    .map((r) => {
      const color = political.polities.find((p) => p.id === r.polityId)?.color ?? polityColors[r.polityId] ?? STATIC_TOKENS["map-ink"];
      const light = BASE_THEME_TOKENS["text-primary"];
      const dark = STATIC_TOKENS["map-ink"];
      return {
        rulerId: r.rulerId,
        name: tr(political.rulers.find((x) => x.id === r.rulerId)?.name ?? { az: r.rulerId }),
        polityId: r.polityId,
        color,
        ink: contrast(color, light) >= contrast(color, dark) ? light : dark,
        from: Math.max(r.start.year, from),
        to: Math.min(r.end.year, to),
      };
    });

  const shell: ShellData = {
    key: `state:${state.id}`,
    kind: "state",
    title: tr(state.name),
    subtitle: `${labels.kind} · ${state.years}`,
    back: { href: "/dovletler/", label: labels.back },
    final: { href: `/dovletler/${state.id}/final/`, label: labels.final },
    steps,
    ...shellFrame(sim, steps, c),
    dynasty: { from, to, reigns },
  };

  const deck = buildDeck({
    steps: steps.map((s, i) => ({
      id: s.id,
      index: s.index,
      title: s.title,
      year: s.year,
      yearLabel: stages[i]!.date.certainty === "exact" ? String(s.year) : `~${s.year}`,
      place: shortPlace(s.placeName),
      center: s.center,
    })),
    questions: sim.quiz.map((q) => ({
      stepId: q.stepKey!,
      questionIndex: q.questionIndex ?? 0,
      question: tr(q.question),
      options: q.options.map(tr),
      correct: q.correctIndex,
      explanation: tr(q.explanation),
    })),
    claims: sim.steps.flatMap((s) =>
      s.claims
        .filter((cl) => cl.claimType !== "literary")
        .map((cl) => ({
          id: cl.id,
          stepId: s.id,
          statement: tr(cl.text),
          answer: cl.claimType as "fact" | "disputed" | "legend",
          explanation: cl.why ? tr(cl.why) : null,
          source: (cl.firstRecorded?.source ?? cl.sources[0] ?? cl.versions?.[0]?.sources[0])?.title ?? null,
        })),
    ),
  });

  let lastIndex = steps.length - 1;
  while (lastIndex > 0 && steps[lastIndex]!.claimType === "legend") lastIndex--;

  const rulerIds = new Set(reigns.map((r) => r.rulerId));
  const rulers = political.rulers
    .filter((r) => rulerIds.has(r.id) && r.personHref)
    .map((r) => ({ id: r.id, name: tr(r.name), href: r.personHref! }));

  return { shell, sim, state, deck, lastIndex, rulers };
}
