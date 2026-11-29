import { RootRedirect } from "@/components/RootRedirect";
import { getRepository } from "@/data";

type Params = Promise<{ locale: string; id: string }>;

export const dynamicParams = false;

export async function generateStaticParams() {
  return (await getRepository().listConflicts()).map((c) => ({ id: c.id }));
}

/**
 * The war moved to the new design (ADR-0022, phase 9): /conflicts/<id>/ → the
 * intro /doyusler/<id>/, and a deep link ?step=<day> → the day view /doyusler/<id>/gun/?day=<day>.
 */
export default async function MovedConflictPage({ params }: { params: Params }) {
  const { locale, id } = await params;
  return <RootRedirect to={`/${locale}/doyusler/${id}/`} step={{ to: `/${locale}/doyusler/${id}/gun/`, param: "day" }} />;
}
