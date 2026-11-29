import { RootRedirect } from "@/components/RootRedirect";

/** The compare page moved to the new design (phase 10): /compare/ → /muqayise/, ?a=&b= kept. */
export default async function MovedComparePage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  return <RootRedirect to={`/${locale}/muqayise/`} keepQuery />;
}
