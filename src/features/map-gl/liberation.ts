import type { ExpressionSpecification, Map as MlMap, Marker } from "maplibre-gl";
import type { ShellSettlement } from "@/features/simulation-shell/types";
import { STATIC_TOKENS } from "@/theme/tokens";

type MapLib = typeof import("maplibre-gl");

/** Map paint cannot read CSS variables: the flag colours of tokens.css. */
const GREEN = STATIC_TOKENS["flag-green"];
const BLUE = STATIC_TOKENS["flag-blue"];
/** Not yet liberated on the day shown (WarDay artboard: "Hələ işğal altında"). */
const GREY = STATIC_TOKENS["map-occupied"];
const GREY_EDGE = STATIC_TOKENS["map-occupied-edge"];
/** Share of the wave each settlement's ring takes; the farthest one starts at 1 − RING. */
const RING = 0.4;
/** Names drawn for the day: towns first, then villages, as many as fit without overlapping. */
const MAX_LABELS = 10;
/** Rough size of a label on screen (12 px semibold), enough to keep two from overlapping. */
const labelBox = (name: string, [x, y]: [number, number]) => ({ x0: x - name.length * 3.6 - 4, x1: x + name.length * 3.6 + 4, y0: y + 5, y1: y + 23 });
type Box = ReturnType<typeof labelBox>;
const overlaps = (a: Box, b: Box) => a.x0 < b.x1 && b.x0 < a.x1 && a.y0 < b.y1 && b.y0 < a.y1;

/**
 * Liberation template (§5.2, §6.6) on the MapLibre stage. Every settlement
 * named in the official statements of the war is a dot: grey until its day,
 * then the flag's green with a blue ring. On the day itself the dots turn
 * green one after another, from the day's place outwards, each with an
 * expanding ring, and the names of the day appear. No front line is drawn:
 * there is no reliable open data for it.
 */
export class LiberationLayers {
  private order: number | null = null;
  /** The day's own place: its marker and name stay clear of the settlement names. */
  private place: [number, number] | null = null;
  private labels: Marker[] = [];
  private seq = 0;

  constructor(
    private readonly map: MlMap,
    private readonly lib: MapLib,
    private readonly settlements: readonly ShellSettlement[],
    beforeLayer: string,
  ) {
    map.addSource("liberation", {
      type: "geojson",
      data: {
        type: "FeatureCollection",
        features: settlements.map((s) => ({
          type: "Feature",
          properties: { id: s.id, at: s.at, big: s.big ? 1 : 0, start: s.wave * (1 - RING) },
          geometry: { type: "Point", coordinates: s.center },
        })),
      },
    });
    // Zoom must be the top-level input in MapLibre; the size class is decided inside each stop.
    const big: ExpressionSpecification = ["==", ["get", "big"], 1];
    map.addLayer(
      {
        id: "lib-dots",
        type: "circle",
        source: "liberation",
        layout: { visibility: "none" },
        paint: {
          "circle-radius": ["interpolate", ["linear"], ["zoom"], 6, ["case", big, 4.5, 2.8], 10, ["case", big, 9, 5.5]],
          "circle-color": GREY,
          "circle-stroke-color": GREY_EDGE,
          "circle-stroke-width": 1,
          "circle-opacity": 0.95,
        },
      },
      beforeLayer,
    );
    map.addLayer(
      {
        id: "lib-wave",
        type: "circle",
        source: "liberation",
        layout: { visibility: "none" },
        filter: ["==", ["get", "at"], -1],
        paint: { "circle-radius": 0, "circle-color": "rgba(0,0,0,0)", "circle-stroke-color": BLUE, "circle-stroke-width": 2, "circle-stroke-opacity": 0 },
      },
      beforeLayer,
    );
  }

  /** Paints the dots for wave progress `p` (0: the day's settlements still grey, 1: all green). */
  private paint(p: number) {
    const order = this.order;
    if (order === null) return;
    const freed: ExpressionSpecification = ["any", ["<", ["get", "at"], order], ["all", ["==", ["get", "at"], order], [">=", p, ["get", "start"]]]];
    this.map.setPaintProperty("lib-dots", "circle-color", ["case", freed, GREEN, GREY]);
    this.map.setPaintProperty("lib-dots", "circle-stroke-color", ["case", freed, BLUE, GREY_EDGE]);
    this.map.setPaintProperty("lib-dots", "circle-stroke-width", ["case", freed, 1.6, 1]);
    // Each ring grows and fades over its own share of the wave, starting when its dot turns.
    const local: ExpressionSpecification = ["min", 1, ["max", 0, ["/", ["-", p, ["get", "start"]], RING]]];
    this.map.setPaintProperty("lib-wave", "circle-radius", ["let", "t", local, ["+", 4, ["*", 22, ["var", "t"]]]]);
    this.map.setPaintProperty("lib-wave", "circle-stroke-opacity", ["let", "t", local, ["case", ["<=", ["var", "t"], 0], 0, ["*", 0.9, ["-", 1, ["var", "t"]]]]]);
  }

  private clearLabels() {
    for (const l of this.labels) l.remove();
    this.labels = [];
  }

  /**
   * Static state of a step: settlements of earlier days green, the day's own still grey until
   * reveal(). `order` null (a step that is not a war day) hides the layer.
   */
  set(order: number | null, place: [number, number] | null = null) {
    this.seq++;
    this.order = order;
    this.place = place;
    this.clearLabels();
    const visibility = order === null ? "none" : "visible";
    this.map.setLayoutProperty("lib-dots", "visibility", visibility);
    this.map.setLayoutProperty("lib-wave", "visibility", visibility);
    if (order === null) return;
    this.map.setFilter("lib-wave", ["==", ["get", "at"], order]);
    this.paint(0);
  }

  /** The day's wave over `duration` ms; 0 or an aborted signal shows its end at once. */
  reveal(duration: number, signal: AbortSignal): Promise<void> {
    const order = this.order;
    if (order === null) return Promise.resolve();
    const seq = this.seq;
    const today = this.settlements.filter((s) => s.at === order);
    // Towns first, then the nearest villages; a name that would overlap one already placed (or the day's own) is left out.
    const taken: Box[] = [];
    if (this.place) {
      const p = this.map.project(this.place);
      taken.push({ x0: p.x - 12, x1: p.x + 150, y0: p.y - 18, y1: p.y + 18 });
    }
    const named = [...today]
      .sort((a, b) => Number(b.big) - Number(a.big) || a.wave - b.wave)
      .filter((s) => {
        if (taken.length > MAX_LABELS) return false;
        const p = this.map.project(s.center);
        const box = labelBox(s.name, [p.x, p.y]);
        if (taken.some((t) => overlaps(t, box))) return false;
        taken.push(box);
        return true;
      });
    const instant = duration <= 0 || signal.aborted;
    this.labels = named.map((s) => {
      const host = document.createElement("div");
      const el = document.createElement("div");
      host.appendChild(el);
      el.className = "gl-liberation-label";
      el.textContent = s.name;
      if (!instant) el.style.animationDelay = `${Math.round(s.wave * (1 - RING) * duration)}ms`;
      else {
        el.style.animation = "none";
        el.style.opacity = "1";
      }
      return new this.lib.Marker({ element: host, anchor: "top", offset: [0, 7] }).setLngLat(s.center).addTo(this.map);
    });
    if (instant || !today.length) {
      this.paint(1);
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const t0 = performance.now();
      let raf = 0;
      const end = () => {
        cancelAnimationFrame(raf);
        signal.removeEventListener("abort", end);
        if (this.seq === seq) this.paint(1);
        resolve();
      };
      const frame = (now: number) => {
        if (this.seq !== seq) return end();
        const p = Math.min(1, (now - t0) / duration);
        this.paint(p);
        if (p < 1) raf = requestAnimationFrame(frame);
        else end();
      };
      signal.addEventListener("abort", end, { once: true });
      raf = requestAnimationFrame(frame);
    });
  }
}
