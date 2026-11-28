"use client";

import { useTranslations } from "next-intl";
import { ButtonLink } from "@/components/ui/Button";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Panel } from "@/components/ui/Panel";
import { FinalLayout, FinalLinks, type FinalFrame } from "@/features/final/FinalLayout";
import { Link } from "@/i18n/navigation";
import type { StepOwner } from "./data";

export interface TopicFinalData extends FinalFrame {
  /** "8-ci sinif · § 2" */
  eyebrow: string;
  gradeHref: string;
  owners: StepOwner[];
  next: { id: string; title: string; paragraph: string | null; href: string } | null;
}

/**
 * End of a curriculum topic (FRONTEND_SPEC §6.4): the quiz built from the
 * topic's steps, the simulations they come from, and "Növbəti mövzu".
 * Reaching it from the last step completes the topic in the grade list.
 */
export function TopicFinal({ data }: { data: TopicFinalData }) {
  const t = useTranslations("pages.topicFinal");
  return (
    <FinalLayout
      frame={data}
      eyebrow={t("eyebrow", { grade: data.eyebrow })}
      backLabel={t("back")}
      quizLabel={t("quizTitle")}
      ownerKey={null}
      about="topic"
      testId="topic-final"
    >
      <Panel className="flex flex-col gap-3 px-6 py-5" data-testid="topic-next">
        <Eyebrow as="p">{t("next")}</Eyebrow>
        {data.next ? (
          <>
            <p className="m-0 font-heading text-26 text-fg">{data.next.title}</p>
            {data.next.paragraph ? <p className="m-0 text-14 text-fg-muted">{data.next.paragraph}</p> : null}
            <ButtonLink href={data.next.href} size="lg" className="self-start" data-testid="topic-next-link">
              {t("next")} <span aria-hidden>→</span>
            </ButtonLink>
          </>
        ) : (
          <p className="m-0 text-14 text-fg-secondary">{t("nextNone")}</p>
        )}
        <Link href={data.gradeHref} className="self-start text-14 font-semibold text-accent underline-offset-2 hover:underline">
          {t("grade")} →
        </Link>
      </Panel>
      <FinalLinks
        id="topic-sims"
        title={t("sims")}
        lead={t("simsLead")}
        items={data.owners.map((o) => ({ key: `${o.type}:${o.id}`, href: o.href, label: o.name }))}
      />
    </FinalLayout>
  );
}
