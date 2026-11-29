"use client";

import { useEffect, useRef } from "react";
import { getAudioEngine } from "@/features/audio/engine";
import { CULMINATION_SOUND, MEMORIAL_SOUND, musicThemeSound } from "@/features/audio/manifest";
import type { Settings } from "@/lib/settings";
import type { ShellStep } from "./types";

const soundOf = (s: ShellStep) => (s.war?.culmination ? CULMINATION_SOUND : (musicThemeSound(s.musicThemeId ?? undefined, s.mood) ?? null));

/** Effect on arrival: none on a memorial day, victory on the culmination, a drum for battles and operations. */
function sfxOf(s: ShellStep): "victory" | "drum" | "whoosh" | null {
  if (s.war?.kind === "memorial") return null;
  if (s.war?.culmination) return "victory";
  return s.battle || s.war?.kind === "operation" || (s.war && s.mood === "battle") ? "drum" : "whoosh";
}

/**
 * Mood music of the shell with the existing audio engine (§8): starts on the
 * first gesture (autoplay rule), follows the step's mood with a crossfade,
 * warms up the next step's sound, plays a short effect on arrival, stops when
 * the simulation is left. `memorial` softens the music to the lament while
 * a war's memorial is open. Channels, levels and the full mood map are phase 12.
 */
export function useShellAudio(step: ShellStep, next: ShellStep | null, settings: Settings, memorial = false) {
  const engine = getAudioEngine();
  const current = useRef({ step, settings, memorial });
  useEffect(() => {
    current.current = { step, settings, memorial };
  });

  useEffect(() => {
    engine.applySettings(settings);
  }, [engine, settings]);

  // The first click, tap or key press unlocks audio.
  useEffect(() => {
    if (engine.isStarted) return;
    const start = () => {
      remove();
      const { step: s, settings: st, memorial: mem } = current.current;
      void engine.start(st, mem ? "death" : s.mood, mem ? MEMORIAL_SOUND : soundOf(s));
    };
    const remove = () => {
      window.removeEventListener("pointerdown", start);
      window.removeEventListener("keydown", start);
    };
    window.addEventListener("pointerdown", start);
    window.addEventListener("keydown", start);
    return remove;
  }, [engine]);

  const first = useRef(true);
  useEffect(() => {
    if (current.current.memorial) return;
    engine.setMood(step.mood, false, soundOf(step));
    if (next && (next.mood !== step.mood || soundOf(next))) void engine.preload(next.mood, soundOf(next));
    if (first.current) {
      first.current = false;
      return;
    }
    const sfx = sfxOf(step);
    if (sfx) engine.playSfx(sfx);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [step.id]);

  // The memorial opens and closes over the step: lament, then the step's own music again.
  const memorialOpened = useRef(false);
  useEffect(() => {
    if (!memorial && !memorialOpened.current) return;
    memorialOpened.current = true;
    const s = current.current.step;
    engine.setMood(memorial ? "death" : s.mood, false, memorial ? MEMORIAL_SOUND : soundOf(s));
    if (memorial) engine.playSfx("chime");
  }, [engine, memorial]);

  useEffect(() => () => engine.stopAll(), [engine]);
}
