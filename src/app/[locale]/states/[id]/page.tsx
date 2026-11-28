import { RootRedirect } from "@/components/RootRedirect";
import { getRepository } from "@/data";

type Params = Promise<{ locale: string; id: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listStates()).map((s) => ({ id: s.id }));
}

/** The state simulation moved to the new design (ADR-0022, phase 8): /states/<id>/ → /dovletler/<id>/, ?step= kept. */
export default async function MovedStatePage({ params }: { params: Params }) {
  const { locale, id } = await params;
  return <RootRedirect to={`/${locale}/dovletler/${id}/`} keepQuery />;
}
