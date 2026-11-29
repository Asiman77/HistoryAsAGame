"use client";

import { ScrollText } from "lucide-react";
import { AnimatePresence, motion, type Variants } from "motion/react";
import { useTranslations } from "next-intl";
import { AnimatedNumber } from "@/components/AnimatedNumber";
import { Carnation } from "@/components/icons";
import { HeroAvatar, WavingFlag } from "@/features/conflicts/parts/FlagArt";
import { cx } from "@/lib/cx";
import type { ShellStep, ShellWarDay } from "../types";

const item: Variants = {
  hidden: { opacity: 0, y: 8 },
  show: { opacity: 1, y: 0, transition: { duration: 0.3, ease: [0.22, 1, 0.36, 1] } },
};

/** Day counter over the map (WarDay artboard): "Müharibənin · 24-cü günü · 20 oktyabr 2020". */
export function DayCounter({ war, compact = false }: { war: ShellWarDay; compact?: boolean }) {
  return (
    <div
      className={cx("flex flex-col gap-1 rounded-panel border border-flag-blue/35 bg-surface/85 backdrop-blur-sm", compact ? "px-4 py-2.5" : "px-[22px] py-[18px]")}
      data-testid="day-counter"
    >
      <span className="text-12 uppercase tracking-[0.16em] text-eyebrow">{war.counter.eyebrow}</span>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={war.counter.value}
          className={cx("font-heading font-bold leading-none text-fg", compact ? "text-26" : "text-60")}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          transition={{ duration: 0.4 }}
        >
          {war.counter.value}
        </motion.span>
      </AnimatePresence>
      <span className={cx("text-fg-secondary", compact ? "text-13" : "text-15")}>{war.counter.date}</span>
    </div>
  );
}

/** Legend of the liberation template (WarDay artboard). */
export function LiberationLegend() {
  const t = useTranslations("shell.war");
  return (
    <div className="flex flex-wrap gap-4 rounded-panel border border-fg/12 bg-surface/85 px-4 py-3 text-13 text-fg-secondary backdrop-blur-sm" data-testid="liberation-legend">
      <span className="flex items-center gap-2">
        <span aria-hidden className="size-3.5 rounded-full border-2 border-flag-blue bg-flag-green" />
        {t("legendFree")}
      </span>
      <span className="flex items-center gap-2">
        <span aria-hidden className="size-3.5 rounded-full border border-map-occupied-edge bg-map-occupied" />
        {t("legendOccupied")}
      </span>
    </div>
  );
}

/**
 * The culmination (§6.6, 8 Noyabr): no burst of light, a slow dawn over the
 * map. Rendered over the map while the day is shown; replays on arrival.
 */
export function CulminationDawn() {
  return (
    <div
      aria-hidden
      className="ds-dawn-rise pointer-events-none absolute inset-0 z-[1]"
      // Multiply warms the light schematic map like early sun; it never brightens to a flash.
      style={{ background: "radial-gradient(ellipse 110% 85% at 45% 115%, color-mix(in srgb, var(--dawn-glow) 55%, transparent), transparent 70%)", mixBlendMode: "multiply" }}
      data-testid="culmination-dawn"
    />
  );
}

/**
 * What a war day adds to the story panel (WarDay artboard, §6.6): the flag on
 * the culmination, the settlements liberated so far and today, the
 * commanders of the day, the heroes who fell on it (only when an official
 * source dates it), the official statement, and the way into the memorial.
 */
export function WarDayBlocks({ step, war, victoryTitle, onMemorial }: { step: ShellStep; war: ShellWarDay; victoryTitle: string | null; onMemorial: (() => void) | null }) {
  const t = useTranslations("shell.war");
  const memorialDay = war.kind === "memorial";
  return (
    <>
      {war.culmination ? (
        <motion.div variants={item} className="flex items-center gap-4 rounded-panel border border-fg/15 bg-fg/[0.04] p-4" data-testid="culmination">
          <WavingFlag className="w-28 shrink-0" label={t("flag")} />
          <p className="m-0 font-heading text-26 font-medium leading-tight text-fg">{victoryTitle ?? step.title}</p>
        </motion.div>
      ) : null}

      {memorialDay ? (
        <motion.p variants={item} className="m-0 flex items-start gap-2 text-14 italic text-fg-secondary" data-testid="memorial-day">
          <Carnation size={18} className="mt-0.5 shrink-0 text-flag-red" /> {t("memorialNote")}
        </motion.p>
      ) : null}

      {war.liberatedTotal > 0 ? (
        <motion.div variants={item} className="flex items-center justify-between gap-4 rounded-panel border border-flag-green/40 bg-flag-green/12 p-4" data-testid="liberated-total">
          <span className="flex flex-col gap-0.5">
            <span className="text-14 text-fg">{t("liberatedSoFar")}</span>
            <span className="text-12 text-fg-muted">{t("liberatedNote")}</span>
          </span>
          <AnimatedNumber value={war.liberatedTotal} className="font-heading text-30 font-bold text-fg" />
        </motion.div>
      ) : null}

      {war.liberated.length ? (
        <motion.section variants={item} aria-label={t("liberatedToday", { n: war.liberatedNew })} className="flex flex-col gap-1.5" data-testid="liberated-today">
          <h3 className="m-0 text-12 font-semibold uppercase tracking-[0.16em] text-eyebrow">{t("liberatedToday", { n: war.liberatedNew })}</h3>
          {war.liberated.map((d) => (
            <p key={d.district} className="m-0 text-14 leading-relaxed text-fg-secondary">
              <span className="font-semibold text-fg">{d.district}: </span>
              {d.places.map((p, i) => (
                <span key={`${p.name}-${i}`} className={p.located ? undefined : "italic text-fg-muted"} title={p.located ? undefined : t("noCoordinate")}>
                  {i > 0 ? ", " : ""}
                  {p.name}
                  {p.kind ? ` (${p.kind})` : ""}
                  {p.repeated ? ` (${t("repeated")})` : ""}
                </span>
              ))}
            </p>
          ))}
        </motion.section>
      ) : null}
      {war.extra ? (
        <motion.p variants={item} className="m-0 text-14 text-fg-secondary">
          {war.extra}
        </motion.p>
      ) : null}

      {war.commanders.length ? (
        <motion.section variants={item} className="flex flex-col gap-2.5" data-testid="day-commanders">
          <h3 className="m-0 text-12 font-semibold uppercase tracking-[0.16em] text-eyebrow">{t("commanders")}</h3>
          <ul className="m-0 flex list-none flex-wrap gap-2.5 p-0 text-13">
            {war.commanders.map((c) => (
              <li key={c.id} className="rounded-button border border-fg/14 bg-fg/[0.06] px-3 py-2 text-fg">
                <span className="font-semibold">{c.name}</span>
                <span className="text-fg-muted"> · {c.position}</span>
              </li>
            ))}
          </ul>
        </motion.section>
      ) : null}

      {war.statement ? (
        <motion.a
          variants={item}
          href={war.statement.url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-2 self-start rounded-button border border-fg/15 px-3 py-2 text-14 text-accent hover:border-accent"
        >
          <ScrollText size={16} aria-hidden /> {war.statement.title}
        </motion.a>
      ) : null}

      <motion.section variants={item} className="flex flex-col gap-2.5 rounded-panel border border-flag-red/30 bg-flag-red/[0.08] p-4" data-testid="day-heroes">
        <h3 className="m-0 flex items-center gap-2 text-12 font-semibold uppercase tracking-[0.16em] text-[color-mix(in_srgb,var(--flag-red)_35%,white)]">
          <Carnation size={16} className="text-flag-red" /> {t("fallen")}
        </h3>
        {war.fallen.length ? (
          <ul className="m-0 flex list-none flex-col gap-2 p-0">
            {war.fallen.map((h) => (
              <li key={h.id} className="flex items-center gap-3 text-14">
                <HeroAvatar photo={null} name={h.name} className="size-11 shrink-0 rounded-full" />
                <span>
                  <span className="font-semibold text-fg">{h.name}</span>
                  <span className="text-fg-muted"> · {h.rank}</span>
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="m-0 text-13 text-fg-secondary">{t("fallenNone")}</p>
        )}
        {onMemorial ? (
          <button type="button" onClick={onMemorial} className="self-end text-14 font-semibold text-eyebrow hover:text-fg" data-testid="day-open-memorial">
            {t("allHeroes")} →
          </button>
        ) : null}
      </motion.section>
    </>
  );
}
