"use client";

import { motion } from "motion/react";
import { cx } from "@/lib/cx";

const STRIPES = [
  { key: "blue", color: "var(--flag-blue)" },
  { key: "red", color: "var(--flag-red)" },
  { key: "green", color: "var(--flag-green)" },
] as const;

/**
 * The flowing tricolour of the war intro (Victory artboard): three stripes
 * fading out at both ends, waving slowly. `reveal` sweeps them in from the
 * left one after another (§6.6: darkness → the stripes open left to right).
 */
export function TricolorBand({ reveal, delay = 0.2, className }: { reveal: boolean; delay?: number; className?: string }) {
  return (
    <div aria-hidden className={cx("ds-flag-wave flex flex-col opacity-90 drop-shadow-[0_30px_40px_rgb(0_0_0/0.45)]", className)} data-testid="tricolor-band">
      {STRIPES.map((s, i) => (
        <motion.div
          key={s.key}
          className="flex-1 origin-left"
          style={{ background: `linear-gradient(90deg, transparent 0%, ${s.color} 18%, ${s.color} 82%, transparent 100%)` }}
          initial={reveal ? { scaleX: 0 } : false}
          animate={{ scaleX: 1 }}
          transition={{ duration: 0.9, delay: delay + i * 0.25, ease: [0.22, 1, 0.36, 1] }}
        />
      ))}
    </div>
  );
}

/** Crescent and eight-pointed star over the red stripe (Victory artboard geometry). */
export function CrescentStarArt({ reveal, delay = 1.1, className }: { reveal: boolean; delay?: number; className?: string }) {
  return (
    <motion.svg
      aria-hidden
      viewBox="0 0 120 120"
      className={className}
      initial={reveal ? { opacity: 0, y: 36 } : false}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.9, delay, ease: [0.2, 0.7, 0.2, 1] }}
    >
      <circle cx="52" cy="60" r="34" className="fill-white" />
      <circle cx="63" cy="60" r="28" className="fill-flag-red" />
      <polygon points="90,44 93.8,52.8 103,50.8 98.6,59.2 106,65.4 96.6,66.6 95.8,76 90,68.8 84.2,76 83.4,66.6 74,65.4 81.4,59.2 77,50.8 86.2,52.8" className="fill-white" />
    </motion.svg>
  );
}

/** Eight-pointed star as a path, centred at (cx, cy). */
function starPath(cx: number, cy: number, r: number): string {
  const pts: string[] = [];
  for (let i = 0; i < 16; i++) {
    const a = (Math.PI / 8) * i - Math.PI / 2;
    const rr = i % 2 === 0 ? r : r * 0.55;
    pts.push(`${(cx + rr * Math.cos(a)).toFixed(2)},${(cy + rr * Math.sin(a)).toFixed(2)}`);
  }
  return `M${pts.join("L")}Z`;
}

/** The flag of Azerbaijan (1:2), waving gently: the culmination and the final screen. */
export function WavingFlag({ className, label }: { className?: string; label: string }) {
  return (
    <svg viewBox="0 0 120 60" className={cx("ds-flag-ripple rounded-[3px] shadow-deep", className)} role="img" aria-label={label}>
      <rect width="120" height="20" className="fill-flag-blue" />
      <rect y="20" width="120" height="20" className="fill-flag-red" />
      <rect y="40" width="120" height="20" className="fill-flag-green" />
      <circle cx="57" cy="30" r="7.5" className="fill-white" />
      <circle cx="59" cy="30" r="6.25" className="fill-flag-red" />
      <path d={starPath(64.5, 30, 3.75)} className="fill-white" />
    </svg>
  );
}

/**
 * A hero's picture: an official photo with permission when the data has one,
 * otherwise a respectful silhouette (§6.6: no generated images of real people).
 */
export function HeroAvatar({ photo, name, className }: { photo: { src: string; credit: string } | null; name: string; className?: string }) {
  if (photo) {
    // eslint-disable-next-line @next/next/no-img-element -- static export, official photos only
    return <img src={photo.src} alt={name} title={photo.credit} className={cx("object-cover", className)} />;
  }
  // The name is written beside it: the silhouette itself is decorative.
  return (
    <span aria-hidden className={cx("flex items-end justify-center overflow-hidden border border-fg/12 bg-gradient-to-b from-surface-raised to-surface-panel", className)}>
      <svg aria-hidden viewBox="0 0 100 90" className="w-[70%]">
        <circle cx="50" cy="34" r="16" className="fill-fg/15" />
        <path d="M18 90 c4-26 16-38 32-38 s28 12 32 38" className="fill-fg/15" />
      </svg>
    </span>
  );
}
