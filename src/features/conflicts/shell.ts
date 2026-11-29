/**
 * A war for the SimulationShell (FRONTEND_SPEC §6.6), at build time: its days
 * as liberation steps (?day= in the address), the settlements of the
 * liberation template, the memorial, the culmination named by the war's
 * Victory Day, and the final screen's quiz. Nothing is written by hand.
 */
import { loadPoliticalContext } from "@/data/political";
import type { HistoryRepository } from "@/data/repository";
import type { Conflict, Locale } from "@/domain/schema";
import { buildDeck, type QuizQuestion } from "@/features/final/quiz";
import { conflictLiberation, conflictSteps } from "@/features/simulation-shell/conflictAdapter";
import { adapterContext, shellFrame, shortPlace } from "@/features/simulation-shell/stepAdapter";
import type { ShellData } from "@/features/simulation-shell/types";
import { t } from "@/lib/i18n";
import { buildConflictSimulation, type ConflictSimulationData } from "./model";
import { memorialOf, warCommemorations, type WarMemorial } from "./war";

export interface ConflictShellLabels {
  /** "Girişə qayıt": the intro screen. */
  back: string;
  final: string;
}

export interface ConflictShell {
  shell: ShellData;
  sim: ConflictSimulationData;
  conflict: Conflict;
  memorial: WarMemorial;
  /** Victory Day of the war (the culmination step), null when the data names none. */
  culminationId: string | null;
  deck: QuizQuestion[];
  lastIndex: number;
}

export const conflictIntroPath = (id: string) => `/doyusler/${id}/`;
export const conflictDayPath = (id: string) => `/doyusler/${id}/gun/`;

export async function buildConflictShell(repo: HistoryRepository, id: string, locale: Locale, labels: ConflictShellLabels): Promise<ConflictShell | null> {
  // Days and extras exist only for a known war.
  if (!(await repo.getConflict(id))) return null;
  const [conflict, days, extras, eras, places, snapshots, polities, glossary, registry, themes, commemorations] = await Promise.all([
    repo.getConflict(id),
    repo.getConflictDays(id),
    repo.getConflictExtras(id),
    repo.listEras(),
    repo.listPlaces(),
    repo.listTerritorySnapshots(),
    repo.listPolities(),
    repo.getGlossary(),
    repo.getRegistry(),
    repo.listThemes(),
    repo.listCommemorations(),
  ]);
  if (!conflict || !days.length) return null;
  const political = await loadPoliticalContext(repo, days[0]!.date.year, days.at(-1)!.date.year);
  const sim = buildConflictSimulation(conflict, days, {
    eras,
    places,
    snapshots,
    polityColors: Object.fromEntries(polities.map((p) => [p.id, p.color])),
    glossary,
    registry,
    political,
    themes,
    ...extras,
  });
  const { victory, memorial } = warCommemorations(commemorations, conflict.id);
  const culminationId = victory?.ref?.stepId && days.some((d) => d.id === victory.ref!.stepId) ? victory.ref.stepId : null;
  const steps = conflictSteps(sim, locale, { culminationId });
  const c = adapterContext(locale, sim.glossary, sim.themes);
  const tr = (x: Parameters<typeof t>[0]) => t(x, locale);

  const shell: ShellData = {
    key: `conflict:${conflict.id}`,
    kind: "conflict",
    title: tr(conflict.heading),
    subtitle: tr(conflict.name),
    back: { href: conflictIntroPath(conflict.id), label: labels.back },
    final: { href: `/doyusler/${conflict.id}/final/`, label: labels.final },
    stepParam: "day",
    steps,
    ...shellFrame(sim, steps, c),
    liberation: conflictLiberation(sim, locale),
    war: { memorial: memorialOf(sim.heroes, memorial, locale), victoryTitle: victory ? tr(victory.title) : null },
  };

  const deck = buildDeck({
    // Every day is in one year, so the deck has no chronology question (it needs four different years).
    steps: steps.map((s) => ({ id: s.id, index: s.index, title: s.title, year: s.year, yearLabel: s.dateLabel, place: shortPlace(s.placeName), center: s.center })),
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

  return { shell, sim, conflict, memorial: shell.war!.memorial!, culminationId, deck, lastIndex };
}
