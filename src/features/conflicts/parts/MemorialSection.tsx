"use client";

import { X } from "lucide-react";
import { motion, useReducedMotion } from "motion/react";
import { useTranslations } from "next-intl";
import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { Carnation } from "@/components/icons";
import type { WarHero, WarMemorial } from "../war";
import { HeroAvatar } from "./FlagArt";

/**
 * The memorial (§6.6): the heroes of the official decree, the fallen first,
 * and the war's day of remembrance. Memorial tone: a slow fade, no motion
 * besides it, the carnation; the page softens its music while it is open.
 * Silhouettes stand in for photos until official, licensed ones are added.
 */
export function MemorialSection({ memorial, onClose }: { memorial: WarMemorial; onClose: () => void }) {
  const t = useTranslations("pages.memorial");
  const reduced = useReducedMotion();
  const close = useRef<HTMLButtonElement>(null);
  const fallen = memorial.heroes.filter((h) => h.posthumous);
  const living = memorial.heroes.filter((h) => !h.posthumous);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    close.current?.focus();
    // Keys belong to the dialog while it is open: Esc closes it, the page behind does not step on.
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Tab") return;
      e.stopPropagation();
      if (e.key === "Escape") onClose();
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

  const group = (title: string, list: WarHero[], posthumous: boolean) =>
    list.length ? (
      <section aria-label={`${title} (${list.length})`}>
        <h3 className="m-0 mb-3 flex items-center gap-2 text-12 font-semibold uppercase tracking-[0.18em] text-fg-secondary">
          {posthumous ? <Carnation size={16} className="text-flag-red" /> : null}
          {title} · {list.length}
        </h3>
        <ul className="m-0 grid list-none gap-2.5 p-0 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((h) => (
            <li key={h.id} className="flex items-center gap-3 rounded-button border border-fg/10 bg-fg/[0.03] p-3">
              <HeroAvatar photo={h.photo} name={h.name} className="size-12 shrink-0 rounded-full" />
              <div className="min-w-0">
                <p className="m-0 text-14 font-semibold leading-snug text-fg">{h.name}</p>
                <p className="m-0 text-12 text-fg-muted">
                  {h.rank}
                  {h.posthumous ? ` · ${t("posthumous")}` : ""}
                  {h.birthPlace ? ` · ${h.birthPlace}` : ""}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </section>
    ) : null;

  return createPortal(
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-labelledby="memorial-title"
      className="fixed inset-0 z-[70] overflow-y-auto bg-surface/[0.97] px-4 py-6 text-fg sm:px-8 sm:py-10"
      initial={reduced ? false : { opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 1.2, ease: "easeOut" }}
      data-testid="memorial"
    >
      {/* A low, warm light like a candle, never a flash. */}
      <div aria-hidden className="pointer-events-none fixed inset-x-0 top-0 h-[60vh]" style={{ background: "radial-gradient(ellipse 50% 60% at 50% 0%, color-mix(in srgb, var(--dawn-glow) 12%, transparent), transparent 70%)" }} />
      <div className="relative mx-auto flex max-w-5xl flex-col gap-8">
        <header className="flex items-start justify-between gap-4">
          <div className="flex max-w-2xl flex-col gap-2">
            <p className="m-0 flex items-center gap-2 text-12 uppercase tracking-[0.3em] text-fg-secondary">
              <Carnation size={18} className="text-flag-red" /> {t("kicker")}
            </p>
            <h2 id="memorial-title" className="m-0 font-heading text-38 font-medium leading-tight">
              {t("title")}
            </h2>
            <p className="m-0 text-15 text-fg-secondary">{t("lead")}</p>
          </div>
          <button
            ref={close}
            type="button"
            onClick={onClose}
            aria-label={t("close")}
            className="inline-flex size-11 shrink-0 items-center justify-center rounded-button border border-fg/20 text-fg hover:bg-fg/10"
            data-testid="memorial-close"
          >
            <X size={18} aria-hidden />
          </button>
        </header>

        {memorial.remembrance ? (
          <section className="flex flex-col gap-2 rounded-panel border border-flag-red/30 bg-flag-red/[0.06] p-5" data-testid="remembrance">
            <h3 className="m-0 font-heading text-22 font-medium">{memorial.remembrance.title}</h3>
            <p className="m-0 text-15 leading-relaxed text-fg-secondary">{memorial.remembrance.text}</p>
            <p className="m-0 text-12 text-fg-muted">
              {t("sources")}:{" "}
              {memorial.remembrance.sources.map((s, i) => (
                <span key={s.title}>
                  {i > 0 ? ", " : ""}
                  {s.url ? (
                    <a href={s.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-fg">
                      {s.title}
                    </a>
                  ) : (
                    s.title
                  )}
                </span>
              ))}
            </p>
          </section>
        ) : null}

        {group(t("fallen"), fallen, true)}
        {group(t("living"), living, false)}
        <p className="m-0 text-12 text-fg-muted">{t("source")}</p>
      </div>
    </motion.div>,
    document.body,
  );
}
