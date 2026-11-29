"use client";

import { Check, Search, X } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { SegmentedControl } from "@/components/ui/SegmentedControl";
import type { CompareOwner } from "@/data/compare";
import type { OwnerType } from "@/lib/compare";
import { cx } from "@/lib/cx";
import { useTr } from "./useTr";

const TYPES: OwnerType[] = ["person", "state", "conflict"];

/** Lower case without the marks that a search box rarely gets right ("şah" finds "Şah", "ismayil" finds "İsmayıl"). */
export const fold = (s: string) =>
  s
    .toLocaleLowerCase("az")
    .replace(/[əä]/g, "e")
    .replace(/[ıi̇]/g, "i")
    .replace(/ö/g, "o")
    .replace(/ü/g, "u")
    .replace(/ç/g, "c")
    .replace(/ş/g, "s")
    .replace(/ğ/g, "g")
    .normalize("NFD")
    .replace(/\p{M}/gu, "");

/**
 * Choosing what to compare (§6.8: "iki entity seçimi, axtarışla"): which side
 * changes, a search box and the simulations by type. Picking the other side's
 * owner swaps the two. Escape or the close button leaves it unchanged.
 */
export function EntityPicker({
  owners,
  a,
  b,
  initialSide,
  onPick,
  onClose,
}: {
  owners: CompareOwner[];
  a: CompareOwner;
  b: CompareOwner;
  initialSide: "a" | "b";
  onPick: (side: "a" | "b", owner: CompareOwner) => void;
  onClose: () => void;
}) {
  const t = useTranslations("pages.compare.picker");
  const tr = useTr();
  const [side, setSide] = useState<"a" | "b">(initialSide);
  const [query, setQuery] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const titleId = useId();
  const current = side === "a" ? a : b;
  const other = side === "a" ? b : a;
  const q = fold(query.trim());
  const found = owners.filter((o) => !q || fold(tr(o.title)).includes(q));

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    input.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey, true);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey, true);
      document.body.style.overflow = overflow;
      before?.focus?.();
    };
  }, [onClose]);

  return createPortal(
    <div className="fixed inset-0 z-[70] flex items-start justify-center overflow-y-auto bg-surface/80 px-4 py-10 backdrop-blur-sm" onClick={onClose}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="flex w-full max-w-[560px] flex-col gap-4 rounded-panel border border-line-strong bg-surface-raised p-5 text-fg shadow-deep sm:p-6"
        onClick={(e) => e.stopPropagation()}
        data-testid="compare-picker"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="m-0 font-heading text-26 font-medium">
            {t("title")}
          </h2>
          <button type="button" onClick={onClose} className="inline-flex size-11 shrink-0 items-center justify-center rounded-button text-fg-secondary hover:bg-fg/8 hover:text-fg" aria-label={t("close")}>
            <X size={20} aria-hidden />
          </button>
        </div>
        <SegmentedControl
          label={t("side")}
          value={side}
          onChange={setSide}
          options={[
            { value: "a", label: t("sideA", { name: tr(a.title) }) },
            { value: "b", label: t("sideB", { name: tr(b.title) }) },
          ]}
          className="self-start"
        />
        <label className="flex min-h-11 items-center gap-2 rounded-button border border-line-strong bg-surface px-3 focus-within:border-accent">
          <Search size={18} aria-hidden className="text-fg-muted" />
          <span className="sr-only">{t("search")}</span>
          <input
            ref={input}
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("searchPlaceholder")}
            className="min-w-0 flex-1 bg-transparent py-2 text-16 text-fg outline-none placeholder:text-fg-muted"
            data-testid="compare-search"
          />
        </label>
        <div className="flex max-h-[50vh] flex-col gap-4 overflow-y-auto pr-1" tabIndex={-1}>
          {found.length === 0 ? <p className="m-0 text-15 text-fg-muted">{t("empty")}</p> : null}
          {TYPES.map((type) => {
            const group = found.filter((o) => o.type === type);
            if (!group.length) return null;
            return (
              <section key={type} aria-label={t(`types.${type}`)} className="flex flex-col gap-2">
                <h3 className="m-0 text-12 font-semibold tracking-[0.18em] text-fg-muted uppercase">{t(`types.${type}`)}</h3>
                <ul className="m-0 flex list-none flex-col gap-1.5 p-0">
                  {group.map((o) => {
                    const selected = o === current;
                    return (
                      <li key={`${o.type}:${o.id}`}>
                        <button
                          type="button"
                          aria-pressed={selected}
                          onClick={() => onPick(side, o)}
                          className={cx(
                            "flex min-h-11 w-full items-center justify-between gap-3 rounded-button border px-3 py-2 text-left transition-colors",
                            selected ? "border-accent bg-accent/10" : "border-line hover:border-line-strong hover:bg-fg/5",
                          )}
                          data-testid="compare-option"
                        >
                          <span className="min-w-0">
                            <span className="block truncate text-15 font-medium">{tr(o.title)}</span>
                            <span className="block text-13 text-fg-muted">
                              {o.years}
                              {o === other ? ` · ${t("other")}` : null}
                            </span>
                          </span>
                          {selected ? (
                            <span className="flex shrink-0 items-center gap-1 text-13 text-accent">
                              <Check size={16} aria-hidden />
                              {t("current")}
                            </span>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </div>
    </div>,
    document.body,
  );
}
