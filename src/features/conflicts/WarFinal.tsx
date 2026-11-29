"use client";

import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { Carnation } from "@/components/icons";
import { FinalLayout, type FinalFrame } from "@/features/final/FinalLayout";
import type { ShellSource } from "@/features/simulation-shell/types";
import { Link } from "@/i18n/navigation";
import { ownerOf, track } from "@/lib/analytics/client";
import { ROUTES } from "@/lib/routes";
import { MemorialSection } from "./parts/MemorialSection";
import { WavingFlag } from "./parts/FlagArt";
import type { WarMemorial } from "./war";

export interface WarFinalData extends FinalFrame {
  /** "27 sentyabr – 10 noyabr 2020" */
  years: string;
  introHref: string;
  /** Memorial days of the war (conflict.finalNotes), each with its sources. */
  notes: { title: string; text: string; sources: ShellSource[] }[];
  memorial: WarMemorial;
  commanders: { id: string; name: string; position: string; role: string; sources: ShellSource[] }[];
  /** Tracks still waiting for their rights holders. */
  pendingTracks: number;
}

function SourceLinks({ sources, label }: { sources: ShellSource[]; label: string }) {
  return (
    <p className="m-0 text-12 text-fg-muted">
      {label}:{" "}
      {sources.map((s, i) => (
        <span key={`${s.title}-${i}`}>
          {i > 0 ? ", " : ""}
          {s.url ? (
            <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-fg">
              {s.title}
            </a>
          ) : (
            s.title
          )}
        </span>
      ))}
    </p>
  );
}

/**
 * End of a war (the legacy engine's final, in the new design): what the war
 * ended, its memorial days, the heroes and the commanders, a quiz from its days.
 */
export function WarFinal({ data }: { data: WarFinalData }) {
  const t = useTranslations("pages.warFinal");
  const owner = useMemo(() => ownerOf(data.key), [data.key]);
  const [memorial, setMemorial] = useState(false);
  return (
    <FinalLayout
      frame={data}
      eyebrow={t("eyebrow", { years: data.years })}
      backLabel={t("back")}
      quizLabel={t("quizTitle")}
      ownerKey={data.key}
      about="war"
      testId="war-final"
      onComplete={(first) => first && track({ type: "simulation_completed", ...owner })}
    >
      <WavingFlag className="w-32" label={t("flag")} />

      {data.notes.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="war-notes">
          <h2 id="war-notes" className="m-0 text-16 font-semibold text-fg">
            {t("notes")}
          </h2>
          {data.notes.map((n) => (
            <div key={n.title} className="flex flex-col gap-1.5 rounded-panel border border-line bg-surface/40 p-4">
              <h3 className="m-0 font-heading text-19 font-medium text-fg">{n.title}</h3>
              <p className="m-0 text-14 leading-relaxed text-fg-secondary">{n.text}</p>
              <SourceLinks sources={n.sources} label={t("sources")} />
            </div>
          ))}
        </section>
      ) : null}

      <section className="flex flex-col gap-3 rounded-panel border border-flag-red/30 bg-flag-red/[0.06] p-4" aria-labelledby="war-memorial">
        <h2 id="war-memorial" className="m-0 flex items-center gap-2 text-16 font-semibold text-fg">
          <Carnation size={18} className="text-flag-red" /> {t("memorial")}
        </h2>
        <p className="m-0 text-14 text-fg-secondary">{t("memorialLead")}</p>
        <button
          type="button"
          onClick={() => setMemorial(true)}
          className="inline-flex min-h-11 items-center gap-1.5 self-start rounded-button border border-line-strong px-4 text-14 font-medium text-fg hover:bg-accent/10"
          data-testid="final-open-memorial"
        >
          {t("openMemorial")} →
        </button>
      </section>

      {data.commanders.length ? (
        <section className="flex flex-col gap-3" aria-labelledby="war-commanders">
          <h2 id="war-commanders" className="m-0 text-16 font-semibold text-fg">
            {t("commanders")}
          </h2>
          <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
            {data.commanders.map((c) => (
              <li key={c.id} className="flex flex-col gap-1 rounded-panel border border-line bg-surface/40 p-4">
                <p className="m-0 font-heading text-19 font-medium text-fg">{c.name}</p>
                <p className="m-0 text-13 text-fg-muted">{c.position}</p>
                <p className="m-0 text-14 text-fg-secondary">{c.role}</p>
                <SourceLinks sources={c.sources} label={t("sources")} />
              </li>
            ))}
          </ul>
          <p className="m-0 text-12 text-fg-muted">{t("commandersNote")}</p>
        </section>
      ) : null}

      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <Link href={data.introHref} className="text-14 font-semibold text-accent underline-offset-2 hover:underline">
          {t("intro")} →
        </Link>
        <Link href={ROUTES.conflicts} className="text-14 font-semibold text-accent underline-offset-2 hover:underline" data-testid="war-final-others">
          {t("others")} →
        </Link>
      </div>
      {data.pendingTracks > 0 ? <p className="m-0 text-12 text-fg-muted">{t("musicPending", { n: data.pendingTracks })}</p> : null}

      {memorial ? <MemorialSection memorial={data.memorial} onClose={() => setMemorial(false)} /> : null}
    </FinalLayout>
  );
}
