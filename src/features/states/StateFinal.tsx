"use client";

import { useTranslations } from "next-intl";
import { useMemo } from "react";
import { FinalLayout, FinalLinks, type FinalFrame } from "@/features/final/FinalLayout";
import { Link } from "@/i18n/navigation";
import { ownerOf, track } from "@/lib/analytics/client";
import { ROUTES } from "@/lib/routes";

export interface StateFinalData extends FinalFrame {
  /** "1736–1796" */
  years: string;
  rulers: { id: string; name: string; href: string }[];
}

/**
 * End of a state simulation (the legacy engine's final, in the new design):
 * what the state left behind, a quiz from its stages, the rulers of its
 * years who have their own simulation, the way to the other states.
 */
export function StateFinal({ data }: { data: StateFinalData }) {
  const t = useTranslations("pages.stateFinal");
  const owner = useMemo(() => ownerOf(data.key), [data.key]);
  return (
    <FinalLayout
      frame={data}
      eyebrow={t("eyebrow", { years: data.years })}
      backLabel={t("back")}
      quizLabel={t("quizTitle")}
      ownerKey={data.key}
      about="state"
      testId="state-final"
      onComplete={(first) => first && track({ type: "simulation_completed", ...owner })}
    >
      <FinalLinks
        id="state-rulers"
        title={t("rulers")}
        lead={t("rulersLead")}
        items={data.rulers.map((r) => ({ key: r.id, href: r.href, label: r.name }))}
      />
      <Link href={ROUTES.states} className="self-start text-14 font-semibold text-accent underline-offset-2 hover:underline" data-testid="state-final-others">
        {t("others")} →
      </Link>
    </FinalLayout>
  );
}
