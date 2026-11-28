import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { PeriodTheme } from "@/components/layout/PeriodTheme";
import { getRepository } from "@/data";
import type { Locale } from "@/domain/schema";
import { buildConflictShell, conflictDayPath } from "@/features/conflicts/shell";
import { VictoryIntro } from "@/features/conflicts/VictoryIntro";
import { keyDays, warCommemorations } from "@/features/conflicts/war";
import { getMessages, t as tr } from "@/lib/i18n";
import { ROUTES } from "@/lib/routes";

type Params = Promise<{ locale: string; slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listConflicts()).map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const conflict = await getRepository().getConflict(slug);
  return conflict ? { title: tr(conflict.heading, locale as Locale), description: tr(conflict.description, locale as Locale) } : {};
}

/**
 * War intro (Victory artboard, §6.6): night to dawn, the tricolour, the
 * crescent and Şuşa's cliffs, the Victory Day, the heroes and the key days
 * leading into the day view.
 */
export default async function ConflictIntroPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const repo = getRepository();
  const m = getMessages(locale as Locale);
  const site = await getTranslations("site");
  const pages = await getTranslations("pages.warIntro");
  const built = await buildConflictShell(repo, slug, locale as Locale, { back: pages("back"), final: m.war.toFinal });
  if (!built) notFound();
  const { shell, conflict, culminationId } = built;
  const peak = shell.steps.find((s) => s.id === culminationId);
  const victory = warCommemorations(await repo.listCommemorations(), conflict.id).victory;
  return (
    <>
      <PeriodTheme id={built.sim.themeId} />
      <VictoryIntro
        data={{
          id: conflict.id,
          key: shell.key,
          heading: shell.title,
          name: shell.subtitle,
          years: conflict.years,
          back: { href: ROUTES.conflicts, label: site("nav.conflicts") },
          dayPath: conflictDayPath(conflict.id),
          firstDayId: shell.steps[0]!.id,
          stepCount: shell.steps.length,
          culmination:
            peak && victory
              ? {
                  id: peak.id,
                  dayNumber: peak.war?.dayNumber ?? null,
                  dayMonth: `${victory.day} ${m.months[victory.month - 1]}`,
                  commemoration: tr(victory.title, locale as Locale),
                  title: peak.title,
                  summary: peak.summary,
                  source: peak.sources[0] ?? null,
                }
              : null,
          keyDays: keyDays(shell.steps),
          memorial: built.memorial,
        }}
      />
    </>
  );
}
