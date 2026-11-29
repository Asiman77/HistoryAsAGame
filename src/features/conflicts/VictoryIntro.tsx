"use client";

import { ArrowLeft, Volume2, VolumeX } from "lucide-react";
import { motion } from "motion/react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AtmosphereBackground } from "@/components/atmosphere/AtmosphereBackground";
import { Carnation } from "@/components/icons";
import { getAudioEngine } from "@/features/audio/engine";
import type { ShellSource } from "@/features/simulation-shell/types";
import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";
import { ordinalSuffix } from "@/lib/ordinal";
import { useProgress } from "@/lib/progress";
import { updateSettings, useSettings } from "@/lib/settings";
import { CrescentStarArt, HeroAvatar, TricolorBand } from "./parts/FlagArt";
import { MemorialSection } from "./parts/MemorialSection";
import type { KeyDay, WarMemorial } from "./war";

export interface VictoryIntroData {
  id: string;
  /** Progress key of the day view ("conflict:<id>"). */
  key: string;
  /** "Şanlı Zəfər tariximiz" */
  heading: string;
  /** "44 günlük Vətən müharibəsi" */
  name: string;
  years: string;
  back: { href: string; label: string };
  dayPath: string;
  firstDayId: string;
  stepCount: number;
  /** The war's Victory Day (8 Noyabr) as the card of the intro; null when the data names none. */
  culmination: {
    id: string;
    dayNumber: number | null;
    /** "8 noyabr" */
    dayMonth: string;
    /** "Zəfər Günü" (data/commemorations.json) */
    commemoration: string;
    title: string;
    summary: string;
    source: ShellSource | null;
  } | null;
  keyDays: KeyDay[];
  memorial: WarMemorial;
}

/** The whole intro animation (§6.6: ≈3 s, can be skipped). */
const INTRO_MS = 3200;
const seenKey = (id: string) => `tarix:war-intro:${id}`;
const noopSubscribe = () => () => {};
function readSeen(id: string): boolean {
  try {
    return sessionStorage.getItem(seenKey(id)) === "1";
  } catch {
    return false;
  }
}
const RISE = { duration: 1, ease: [0.2, 0.7, 0.2, 1] as const };

const REDUCED = "(prefers-reduced-motion: reduce)";
const subscribeReduced = (fn: () => void) => {
  const mq = window.matchMedia(REDUCED);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};
/**
 * Reduced motion without a hydration mismatch: the page is prerendered, so the
 * first client render must match the server's (the intro's first frame); the
 * real preference applies right after.
 */
const useReducedMotionAfterHydration = () => useSyncExternalStore(subscribeReduced, () => window.matchMedia(REDUCED).matches, () => false);

/** Flag colour of a key day before the culmination: the war's way told in thirds (Victory artboard). */
const DOT = ["bg-flag-blue", "bg-flag-red", "bg-flag-green"] as const;

/**
 * "Şanlı Zəfər tariximiz" (Victory artboard): a sky from night to dawn, the
 * tricolour, the crescent and star, Şuşa's cliffs. From darkness the stripes
 * open left to right, the crescent rises, the title appears letter by
 * letter; a tap, a key or "Keç" skips it, and it plays once per visit. Then
 * the Victory Day card, the heroes and the war's key days lead into the day view.
 */
export function VictoryIntro({ data }: { data: VictoryIntroData }) {
  const t = useTranslations("pages.warIntro");
  const reduced = useReducedMotionAfterHydration();
  const settings = useSettings();
  // Plays once per visit (tab); the server renders the first frame of the intro.
  const seen = useSyncExternalStore(noopSubscribe, () => readSeen(data.id), () => false);
  const [skipped, setSkipped] = useState(false);
  const [memorial, setMemorial] = useState(false);
  const saved = useProgress().persons[data.key];
  const resume = saved && !saved.completed && saved.index > 0 ? saved.index : null;
  const play = !(reduced || seen || skipped);
  const phase = play ? "play" : "done";

  const finish = useCallback(() => {
    setSkipped(true);
    try {
      sessionStorage.setItem(seenKey(data.id), "1");
    } catch {
      // Private mode: the intro simply plays again next time.
    }
  }, [data.id]);

  useEffect(() => {
    if (!play) return;
    // Any tap or key skips the intro.
    const timer = setTimeout(finish, INTRO_MS);
    window.addEventListener("pointerdown", finish, { once: true });
    window.addEventListener("keydown", finish, { once: true });
    return () => {
      clearTimeout(timer);
      window.removeEventListener("pointerdown", finish);
      window.removeEventListener("keydown", finish);
    };
  }, [play, finish]);

  useIntroAudio(memorial);

  const letters = [...data.heading.toLocaleUpperCase("az")];
  // Remounting on skip puts every animated part at its end state at once.
  const stage = play ? "play" : "done";

  return (
    <div
      className="relative isolate min-h-dvh overflow-hidden text-fg lg:h-dvh lg:min-h-[760px]"
      data-testid="victory-intro"
      data-phase={phase}
    >
      <AtmosphereBackground sky pattern={false} glow={false} silhouette="cliffs" effects={["stars", "dawn"]} parallax={false} />

      <header className="relative z-10 flex items-center justify-between gap-4 px-5 py-5 lg:px-12 lg:py-7">
        <Link href={data.back.href} className="inline-flex min-h-11 items-center gap-2.5 text-15 text-fg-secondary hover:text-fg">
          <ArrowLeft size={18} aria-hidden /> {data.back.label}
        </Link>
        <span className="hidden text-13 uppercase tracking-[0.24em] text-eyebrow sm:inline">{data.name}</span>
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            updateSettings({ muted: !settings.muted });
          }}
          aria-label={settings.muted ? t("soundOn") : t("soundOff")}
          aria-pressed={!settings.muted}
          className="inline-flex size-11 items-center justify-center rounded-button border border-fg/20 bg-fg/[0.06] text-fg-secondary hover:text-fg"
        >
          {settings.muted ? <VolumeX size={18} aria-hidden /> : <Volume2 size={18} aria-hidden />}
        </button>
      </header>

      <div key={stage} className="relative flex flex-col gap-8 pb-10 lg:static lg:block lg:pb-0">
        {/* Title: letter by letter on the first visit. */}
        <div className="relative z-10 flex flex-col items-center gap-3.5 px-5 text-center lg:absolute lg:inset-x-0 lg:top-28">
          <h1 aria-label={data.heading} className="m-0 font-heading text-44 font-bold leading-none tracking-[0.04em] [text-shadow:0_8px_40px_rgb(0_0_0/0.5)] sm:text-60 xl:text-[84px]">
            {letters.map((ch, i) => (
              <motion.span
                key={i}
                aria-hidden
                className="inline-block whitespace-pre"
                initial={play ? { opacity: 0, y: 10 } : false}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.35, delay: 1.6 + i * 0.045 }}
              >
                {ch}
              </motion.span>
            ))}
          </h1>
          <motion.p
            className="m-0 text-19 tracking-[0.06em] text-fg-secondary"
            initial={play ? { opacity: 0 } : false}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 2.5 }}
          >
            {data.years}
          </motion.p>
        </div>

        {/* The flowing tricolour and the crescent rising over it. */}
        <div aria-hidden className="relative h-28 lg:absolute lg:inset-x-0 lg:top-[330px] lg:h-[150px]">
          <TricolorBand reveal={play} className="absolute -inset-x-28 inset-y-0" />
          <div className="absolute left-1/2 top-[-8%] w-28 -translate-x-1/2 lg:w-[172px]">
            <CrescentStarArt reveal={play} />
          </div>
        </div>

        {play ? (
          <button
            type="button"
            onClick={finish}
            className="absolute right-5 top-20 z-20 rounded-full border border-fg/25 bg-surface/50 px-4 py-2 text-14 font-medium text-fg backdrop-blur-sm hover:bg-surface/70 lg:right-12 lg:top-24"
            data-testid="intro-skip"
          >
            {t("skip")} →
          </button>
        ) : null}

        {/* The Victory Day card and the heroes. */}
        <div className="relative z-10 flex flex-col gap-4 px-5 lg:contents">
          {data.culmination ? (
            <motion.section
              className="flex flex-col gap-3 rounded-card border border-fg/16 bg-surface/75 p-6 shadow-deep backdrop-blur-sm lg:absolute lg:bottom-[156px] lg:left-12 lg:w-[460px] lg:px-7"
              initial={play ? { opacity: 0, y: 18 } : false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ ...RISE, delay: 2.7 }}
              aria-labelledby="victory-day-title"
              data-testid="victory-day"
            >
              <p className="m-0 flex items-baseline gap-3">
                {data.culmination.dayNumber ? (
                  <>
                    <span className="font-heading text-60 font-bold leading-none text-fg">{data.culmination.dayNumber}</span>
                    <span className="text-15 uppercase tracking-[0.1em] text-eyebrow">
                      -{ordinalSuffix(data.culmination.dayNumber)} {t("day")} · {data.culmination.dayMonth}
                    </span>
                  </>
                ) : (
                  <span className="text-15 uppercase tracking-[0.1em] text-eyebrow">{data.culmination.dayMonth}</span>
                )}
              </p>
              <h2 id="victory-day-title" className="m-0 font-heading text-30 font-medium leading-tight sm:text-34">
                {data.culmination.title}
              </h2>
              <p className="m-0 text-13 font-semibold uppercase tracking-[0.16em] text-fg-secondary">{data.culmination.commemoration}</p>
              <p className="m-0 line-clamp-3 text-15 leading-relaxed text-fg-secondary">{data.culmination.summary}</p>
              <div className="flex flex-wrap items-center justify-between gap-3">
                {data.culmination.source ? (
                  <span className="text-12 text-fg-muted">
                    {t("source")}:{" "}
                    {data.culmination.source.url ? (
                      <a href={data.culmination.source.url} target="_blank" rel="noreferrer" className="underline underline-offset-2 hover:text-fg">
                        {data.culmination.source.title}
                      </a>
                    ) : (
                      data.culmination.source.title
                    )}
                  </span>
                ) : null}
                <Link href={`${data.dayPath}?day=${data.culmination.id}`} className="text-14 font-semibold text-eyebrow hover:text-fg">
                  {t("openDay")} →
                </Link>
              </div>
            </motion.section>
          ) : null}

          <motion.section
            className="flex flex-col gap-3.5 rounded-card border border-fg/16 bg-surface/75 p-6 backdrop-blur-sm lg:absolute lg:bottom-[156px] lg:right-12 lg:w-[520px]"
            initial={play ? { opacity: 0, y: 18 } : false}
            animate={{ opacity: 1, y: 0 }}
            transition={{ ...RISE, delay: 2.85 }}
            aria-label={t("heroes")}
            data-testid="victory-heroes"
          >
            <div className="flex items-center justify-between gap-3">
              <h2 className="m-0 text-12 font-semibold uppercase tracking-[0.2em] text-[color-mix(in_srgb,var(--flag-red)_35%,white)]">
                {t("heroes")} · {data.memorial.heroes.filter((h) => h.posthumous).length}
              </h2>
              <Carnation size={22} className="text-flag-red" />
            </div>
            <ul className="m-0 grid list-none grid-cols-3 gap-3 p-0">
              {data.memorial.heroes
                .filter((h) => h.posthumous)
                .slice(0, 3)
                .map((h) => (
                  <li key={h.id} className="flex min-w-0 flex-col gap-2">
                    <HeroAvatar photo={h.photo} name={h.name} className="h-24 rounded-button lg:h-[120px]" />
                    <span className="line-clamp-2 text-13 font-semibold leading-snug sm:text-14">{h.name}</span>
                    <span className="text-12 text-fg-muted">{h.rank}</span>
                  </li>
                ))}
            </ul>
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                setMemorial(true);
              }}
              className="self-end text-14 font-semibold text-eyebrow hover:text-fg"
              data-testid="open-memorial"
            >
              {t("allHeroes", { n: data.memorial.heroes.length })} →
            </button>
          </motion.section>
        </div>

        {/* The war's key days and the way in. */}
        <motion.nav
          aria-label={t("keyDays")}
          className="relative z-10 flex flex-col gap-5 px-5 lg:absolute lg:inset-x-12 lg:bottom-9 lg:flex-row lg:items-center lg:gap-6 lg:px-0"
          initial={play ? { opacity: 0 } : false}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.8, delay: 3 }}
        >
          <KeyDays days={data.keyDays} dayPath={data.dayPath} />
          <Link
            href={resume !== null ? data.dayPath : `${data.dayPath}?day=${data.firstDayId}`}
            className="inline-flex min-h-[54px] items-center justify-center whitespace-nowrap rounded-full bg-accent px-7 text-16 font-semibold text-accent-ink hover:bg-accent-hover"
            data-testid="intro-start"
          >
            {resume !== null ? t("continue", { current: resume + 1, total: data.stepCount }) : t("start")} →
          </Link>
        </motion.nav>
      </div>

      {memorial ? <MemorialSection memorial={data.memorial} onClose={() => setMemorial(false)} /> : null}
    </div>
  );
}

/** Key days on a line (Victory artboard): flag colours up to the culmination, which is large and white. */
function KeyDays({ days, dayPath }: { days: KeyDay[]; dayPath: string }) {
  const peak = days.findIndex((d) => d.culmination);
  const upTo = peak >= 0 ? peak : days.length - 1;
  return (
    <div className="relative min-w-0 flex-1 overflow-x-auto [scrollbar-width:thin]">
      <ol className="relative m-0 grid list-none p-0 text-12 text-fg-secondary" style={{ gridTemplateColumns: `repeat(${days.length}, minmax(64px, 1fr))` }}>
        <span aria-hidden className="absolute inset-x-0 top-[7px] h-0.5 bg-fg/18" />
        <span
          aria-hidden
          className="absolute left-0 top-[7px] h-0.5"
          style={{ width: `${((upTo + 0.5) / days.length) * 100}%`, background: "linear-gradient(90deg, var(--flag-blue), var(--flag-red), var(--flag-green))" }}
        />
        {days.map((d, i) => {
          const edge = i === 0 || i === days.length - 1;
          return (
            <li key={d.id} className="relative flex justify-center">
              <Link href={`${dayPath}?day=${d.id}`} className="group flex min-h-11 flex-col items-center gap-2 px-1 text-center" aria-label={`${d.date} · ${d.place}`}>
                <span
                  aria-hidden
                  className={cx(
                    "rounded-full",
                    d.culmination
                      ? "-mt-[3px] size-[18px] bg-fg shadow-[0_0_0_6px_color-mix(in_srgb,var(--text-primary)_22%,transparent)]"
                      : i <= upTo
                        ? cx("mt-0.5 size-3", DOT[Math.min(2, Math.floor((i / Math.max(1, upTo)) * 3))])
                        : "mt-0.5 size-3 border-2 border-fg-muted",
                  )}
                />
                <span className={cx("line-clamp-1 group-hover:text-fg", d.culmination && "font-bold text-fg")}>{edge && !d.culmination ? d.date : d.place}</span>
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}

/** The anthem on the intro after the first gesture (autoplay rule); the lament while the memorial is open. */
function useIntroAudio(memorial: boolean) {
  const settings = useSettings();
  const engine = getAudioEngine();
  useEffect(() => {
    engine.applySettings(settings);
  }, [engine, settings]);
  useEffect(() => {
    if (engine.isStarted) return;
    const start = () => {
      remove();
      void engine.start(settings, "rise", { music: ["anthem"], ambience: [] });
    };
    const remove = () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return remove;
    // Started once; later settings reach the engine through applySettings.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [engine]);
  useEffect(() => {
    if (!engine.isStarted) return;
    engine.setMood(memorial ? "death" : "rise", false, memorial ? { music: ["lament"], ambience: [] } : { music: ["anthem"], ambience: [] });
  }, [engine, memorial]);
  useEffect(() => () => engine.stopAll(), [engine]);
}
