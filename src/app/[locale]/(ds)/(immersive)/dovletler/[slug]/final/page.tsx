import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRepository } from "@/data";
import type { Locale } from "@/domain/schema";
import { landOutline } from "@/features/simulation-shell/stepAdapter";
import { buildStateShell } from "@/features/states/shell";
import { StateFinal } from "@/features/states/StateFinal";
import { t as tr } from "@/lib/i18n";

type Params = Promise<{ locale: string; slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listStates()).map((s) => ({ slug: s.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const state = await getRepository().getState(slug);
  if (!state) return {};
  const t = await getTranslations({ locale, namespace: "states" });
  return { title: `${t("toLegacy")} · ${tr(state.name, locale as Locale)}` };
}

/** End of a state simulation: its legacy, a quiz from its stages, the rulers' own simulations. */
export default async function StateFinalPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const site = await getTranslations("site");
  const states = await getTranslations("states");
  const built = await buildStateShell(getRepository(), slug, locale as Locale, { back: site("nav.states"), final: states("toLegacy"), kind: states("simulation") });
  if (!built) notFound();
  const { shell, state } = built;
  return (
    <StateFinal
      data={{
        key: shell.key,
        title: shell.title,
        summary: tr(state.legacy, locale as Locale),
        years: state.years,
        simHref: `/dovletler/${state.id}/`,
        themeId: built.sim.themeId,
        deck: built.deck,
        land: landOutline(),
        stepCount: shell.steps.length,
        lastIndex: built.lastIndex,
        rulers: built.rulers,
      }}
    />
  );
}
