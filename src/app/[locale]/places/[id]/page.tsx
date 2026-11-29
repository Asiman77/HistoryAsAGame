import { RootRedirect } from "@/components/RootRedirect";
import { getRepository } from "@/data";

type Params = Promise<{ locale: string; id: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listPlaces()).map((p) => ({ id: p.id }));
}

/** The place page moved to the new design (phase 10): /places/<id>/ → /mekanlar/<id>/. */
export default async function Page({ params }: { params: Params }) {
  const { locale, id } = await params;
  return <RootRedirect to={`/${locale}/mekanlar/${id}/`} />;
}
