import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { getRepository } from "@/data";
import type { Locale } from "@/domain/schema";
import { PlaceScreen } from "@/features/places/PlaceScreen";
import { buildPlaceView } from "@/features/places/view";
import { t as tr } from "@/lib/i18n";

type Params = Promise<{ locale: string; slug: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listPlaces()).map((p) => ({ slug: p.id }));
}

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { locale, slug } = await params;
  const place = (await getRepository().listPlaces()).find((p) => p.id === slug);
  return place ? { title: tr(place.names.historical, locale as Locale), description: tr(place.description, locale as Locale) } : {};
}

/** A place across every category (§6.7): who held it, and every step that happened there, century by century. */
export default async function PlacePage({ params }: { params: Params }) {
  const { locale, slug } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("pages.place");
  const view = await buildPlaceView(getRepository(), slug, locale as Locale, { capitalOf: t.raw("capitalOf") as string });
  if (!view) notFound();
  return <PlaceScreen view={view} />;
}
