import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { getRepository } from "@/data";
import type { Locale } from "@/domain/schema";
import { ShellFallback } from "@/features/simulation-shell/ShellFallback";
import { SimulationShell } from "@/features/simulation-shell/SimulationShell";
import { buildStateShell } from "@/features/states/shell";
import { t as tr } from "@/lib/i18n";

type Params = Promise<{ locale: string; slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listStates()).map((s) => ({ slug: s.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const state = await getRepository().getState(slug);
  return state ? { title: tr(state.name, locale as Locale), description: tr(state.description, locale as Locale) } : {};
}

/**
 * State simulation in the SimulationShell (phase 8, §6.5): stages as
 * territory steps, the dynasty strip, facts from the data. The old
 * /states/<id>/ address redirects here with ?step=.
 */
export default async function StateSimulationPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const site = await getTranslations("site");
  const states = await getTranslations("states");
  const built = await buildStateShell(getRepository(), slug, locale as Locale, { back: site("nav.states"), final: states("toLegacy"), kind: states("simulation") });
  if (!built) notFound();
  return (
    <Suspense fallback={<ShellFallback title={built.shell.title} subtitle={built.shell.subtitle} />}>
      <SimulationShell data={built.shell} />
    </Suspense>
  );
}
