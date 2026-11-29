import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRepository } from "@/data";
import { loadCompareData } from "@/data/compare";
import type { Locale } from "@/domain/schema";
import { CompareScreen } from "@/features/compare/CompareScreen";
import { landOutline } from "@/features/simulation-shell/stepAdapter";

export async function generateMetadata({ params }: { params: Promise<{ locale: string }> }): Promise<Metadata> {
  const t = await getTranslations({ locale: (await params).locale, namespace: "pages.compare" });
  return { title: t("title") };
}

/** Two simulations side by side (§6.8): /muqayise/?a=person:uzun-hasan&b=person:shah-ismayil. */
export default async function ComparePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const data = await loadCompareData(getRepository(), locale as Locale);
  return <CompareScreen data={data} land={landOutline()} />;
}
