/**
 * What the war screens share (§6.6), resolved at build time: the days the war
 * is commemorated on, the heroes of the memorial, the key days of the intro.
 * Nothing is written by hand: the culmination is the war day that
 * data/commemorations.json names as its Victory Day.
 */
import type { Commemoration, Hero, Locale } from "@/domain/schema";
import { shellSource } from "@/features/simulation-shell/stepAdapter";
import type { ShellSource, ShellStep } from "@/features/simulation-shell/types";
import { withBasePath } from "@/lib/basePath";
import { t } from "@/lib/i18n";

/** The commemorations of a war: its Victory Day (the culmination) and its day of remembrance. */
export function warCommemorations(list: readonly Commemoration[], conflictId: string) {
  const of = (style: Commemoration["style"]) => list.find((c) => c.style === style && c.ref?.type === "conflict" && c.ref.id === conflictId) ?? null;
  return { victory: of("victory"), memorial: of("memorial") };
}

export interface WarHero {
  id: string;
  name: string;
  rank: string;
  posthumous: boolean;
  birthPlace: string | null;
  /** Only an official photo with permission (schema: HeroPhoto); never generated. Otherwise a silhouette. */
  photo: { src: string; credit: string } | null;
}

/** The memorial section: heroes from the official decree and the war's day of remembrance. */
export interface WarMemorial {
  heroes: WarHero[];
  remembrance: { title: string; text: string; sources: ShellSource[] } | null;
}

export function memorialOf(heroes: readonly Hero[], remembrance: Commemoration | null, locale: Locale): WarMemorial {
  return {
    heroes: heroes.map((h) => ({
      id: h.id,
      name: t(h.name, locale),
      rank: t(h.rank, locale),
      posthumous: h.posthumous,
      birthPlace: h.birthPlace ? t(h.birthPlace, locale) : null,
      photo: h.photo ? { src: /^https?:/.test(h.photo.url) ? h.photo.url : withBasePath(h.photo.url), credit: `${h.photo.source} · ${h.photo.license}` } : null,
    })),
    remembrance: remembrance
      ? { title: t(remembrance.title, locale), text: t(remembrance.description, locale), sources: remembrance.sources.map(shellSource) }
      : null,
  };
}

export interface KeyDay {
  id: string;
  /** "27.09" */
  date: string;
  place: string;
  culmination: boolean;
}

/**
 * Key days of a war for the intro (Victory artboard): the first day, the days
 * whose mood is a victory, and the statement that ended it.
 */
export function keyDays(steps: readonly ShellStep[]): KeyDay[] {
  return steps
    .filter((s, i) => i === 0 || s.mood === "victory" || s.war?.kind === "statement")
    .map((s) => ({ id: s.id, date: s.timeLabel ?? String(s.year), place: s.nodeLabel, culmination: !!s.war?.culmination }));
}
