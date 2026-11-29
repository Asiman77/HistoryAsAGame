import { useLocale } from "next-intl";
import { useCallback } from "react";
import type { LocalizedText } from "@/domain/schema";

/** Localized text in the page's locale, Azerbaijani when missing (lib/i18n's `t` without its message files). */
export function useTr() {
  const locale = useLocale() as keyof LocalizedText;
  return useCallback((x: LocalizedText) => x[locale] ?? x.az, [locale]);
}
