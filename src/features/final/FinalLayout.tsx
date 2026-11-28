"use client";

import { ArrowLeft } from "lucide-react";
import { useEffect } from "react";
import { PeriodTheme } from "@/components/layout/PeriodTheme";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Panel } from "@/components/ui/Panel";
import { Link } from "@/i18n/navigation";
import { progressStore, recordQuiz, saveProgress, useProgress } from "@/lib/progress";
import { FinalQuiz, type FinalQuizProps } from "./FinalQuiz";
import type { QuizQuestion } from "./quiz";

/** What every short final screen (a curriculum topic, a state) has. */
export interface FinalFrame {
  /** Progress key ("topic:<slug>", "state:afshar"). */
  key: string;
  title: string;
  summary: string | null;
  simHref: string;
  themeId: string;
  deck: QuizQuestion[];
  /** Projected land outline for the map question. */
  land: string;
  stepCount: number;
  /** Index of the last step that is not a legend: reaching it finishes the simulation even with legends hidden. */
  lastIndex: number;
}

export interface FinalLayoutProps {
  frame: FinalFrame;
  eyebrow: string;
  backLabel: string;
  quizLabel: string;
  /** Owner of the quiz's learning events, or null when each question names its own. */
  ownerKey: string | null;
  about: FinalQuizProps["about"];
  testId: string;
  /** Runs once when reaching the screen completes the simulation (first: it was not completed before). */
  onComplete?: (first: boolean) => void;
  /** The left column under the title: next steps, links. */
  children?: React.ReactNode;
}

/**
 * Frame of a short final screen: way back, eyebrow, title and text, what the
 * screen adds in the left column, and the quiz on the right. Reaching it from
 * the last step completes the simulation; opening the URL alone does not.
 */
export function FinalLayout({ frame, eyebrow, backLabel, quizLabel, ownerKey, about, testId, onComplete, children }: FinalLayoutProps) {
  const progress = useProgress().persons[frame.key];

  useEffect(() => {
    const saved = progressStore.get().persons[frame.key];
    if (!saved || saved.furthest < frame.lastIndex) return;
    const first = !saved.completed || saved.phase !== "legacy";
    saveProgress(frame.key, { index: frame.stepCount - 1, phase: "legacy", choices: saved.choices }, frame.stepCount);
    onComplete?.(first);
    // Once per visit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [frame.key, frame.lastIndex, frame.stepCount]);

  return (
    <main
      className="relative isolate min-h-dvh"
      style={{ background: "radial-gradient(ellipse 50% 60% at 30% 40%, color-mix(in srgb, var(--secondary) 40%, transparent), transparent 70%), var(--bg-base)" }}
      data-testid={testId}
      data-completed={progress?.completed ? "true" : "false"}
    >
      <PeriodTheme id={frame.themeId} />
      <div className="mx-auto grid max-w-[1280px] gap-8 px-4 pb-12 pt-4 sm:px-8 lg:grid-cols-[minmax(0,1fr)_520px] lg:gap-12 lg:px-12 lg:pt-6">
        <div className="flex flex-col gap-6">
          <div className="flex flex-col gap-2.5">
            <Link href={frame.simHref} className="mb-2 inline-flex min-h-11 items-center gap-2 self-start text-14 text-fg-secondary hover:text-accent" data-testid={`${testId}-back`}>
              <ArrowLeft aria-hidden size={18} /> {backLabel}
            </Link>
            <Eyebrow as="p" className="text-13 tracking-[0.22em]">
              {eyebrow}
            </Eyebrow>
            <h1 className="m-0 font-heading text-44 font-medium leading-[1.05] text-fg lg:text-60">{frame.title}</h1>
            {frame.summary ? <p className="m-0 max-w-[560px] text-16 leading-relaxed text-fg-secondary">{frame.summary}</p> : null}
          </div>
          {children}
        </div>

        <Panel className="flex min-h-[460px] flex-col p-6 lg:p-7" aria-label={quizLabel}>
          <FinalQuiz about={about} ownerKey={ownerKey} deck={frame.deck} land={frame.land} simHref={frame.simHref} onFinish={(score, total) => recordQuiz(frame.key, score, total)} />
        </Panel>
      </div>
    </main>
  );
}

/** A titled list of links as outlined buttons (the simulations of a topic, the rulers of a state). */
export function FinalLinks({ id, title, lead, items }: { id: string; title: string; lead?: string; items: { key: string; href: string; label: string }[] }) {
  if (!items.length) return null;
  return (
    <section className="flex flex-col gap-3" aria-labelledby={id}>
      <h2 id={id} className="m-0 text-16 font-semibold text-fg">
        {title}
      </h2>
      {lead ? <p className="m-0 text-14 text-fg-muted">{lead}</p> : null}
      <ul className="m-0 flex list-none flex-wrap gap-2 p-0">
        {items.map((o) => (
          <li key={o.key}>
            <Link href={o.href} className="inline-flex min-h-11 items-center gap-1.5 rounded-button border border-line-strong px-4 text-14 font-medium text-fg hover:bg-accent/10">
              {o.label} <span aria-hidden>→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
