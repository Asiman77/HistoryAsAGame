import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRepository } from "@/data";
import type { Locale } from "@/domain/schema";
import { buildConflictShell, conflictDayPath, conflictIntroPath } from "@/features/conflicts/shell";
import { WarFinal } from "@/features/conflicts/WarFinal";
import { landOutline, shellSource } from "@/features/simulation-shell/stepAdapter";
import { getMessages, t as tr } from "@/lib/i18n";

type Params = Promise<{ locale: string; slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listConflicts()).map((c) => ({ slug: c.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const conflict = await getRepository().getConflict(slug);
  return conflict ? { title: `${getMessages(locale as Locale).war.toFinal} · ${tr(conflict.heading, locale as Locale)}` } : {};
}

/** End of a war: what it ended, its memorial days, heroes and commanders, a quiz from its days. */
export default async function ConflictFinalPage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const lc = locale as Locale;
  const pages = await getTranslations("pages.warIntro");
  const built = await buildConflictShell(getRepository(), slug, lc, { back: pages("back"), final: getMessages(lc).war.toFinal });
  if (!built) notFound();
  const { shell, conflict, sim } = built;
  return (
    <WarFinal
      data={{
        key: shell.key,
        title: tr(conflict.name, lc),
        summary: tr(conflict.legacy, lc),
        years: conflict.years,
        simHref: conflictDayPath(conflict.id),
        introHref: conflictIntroPath(conflict.id),
        themeId: sim.themeId,
        deck: built.deck,
        land: landOutline(),
        stepCount: shell.steps.length,
        lastIndex: built.lastIndex,
        notes: (conflict.finalNotes ?? []).map((n) => ({ title: tr(n.title, lc), text: tr(n.text, lc), sources: n.sources.map(shellSource) })),
        memorial: built.memorial,
        commanders: sim.commanders.map((c) => ({ id: c.id, name: tr(c.name, lc), position: tr(c.position, lc), role: tr(c.role, lc), sources: c.sources.map(shellSource) })),
        pendingTracks: sim.pendingTracks,
      }}
    />
  );
}
