import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { getRepository } from "@/data";
import type { Locale } from "@/domain/schema";
import { buildConflictShell } from "@/features/conflicts/shell";
import { ShellFallback } from "@/features/simulation-shell/ShellFallback";
import { SimulationShell } from "@/features/simulation-shell/SimulationShell";
import { getMessages, t as tr } from "@/lib/i18n";

type Params = Promise<{ locale: string; slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listConflicts()).map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const conflict = await getRepository().getConflict(slug);
  const t = await getTranslations({ locale, namespace: "pages.day" });
  return conflict ? { title: `${t("eyebrow")} · ${tr(conflict.heading, locale as Locale)}`, description: tr(conflict.description, locale as Locale) } : {};
}

/**
 * Day view of a war (WarDay artboard, §6.6) in the SimulationShell:
 * ?day=2020-10-20, the day counter, the liberation template, the day panel,
 * the 8 November culmination and the memorial. The old /conflicts/<id>/
 * address redirects here (?step= becomes ?day=).
 */
export default async function ConflictDayPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const pages = await getTranslations("pages.warIntro");
  const built = await buildConflictShell(getRepository(), slug, locale as Locale, { back: pages("back"), final: getMessages(locale as Locale).war.toFinal });
  if (!built) notFound();
  return (
    <Suspense fallback={<ShellFallback title={built.shell.title} subtitle={built.shell.subtitle} />}>
      <SimulationShell data={built.shell} />
    </Suspense>
  );
}
