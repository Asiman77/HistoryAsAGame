import type { GeoJSONSource, Map as MlMap, Marker } from "maplibre-gl";
import type { TerritorySnapshot } from "@/domain/schema";
import { loadSnapshot } from "@/features/map/territories";
import { easeInOutCubic } from "@/features/simulation-shell/map/SvgMap";
import type { LngLat, ShellCampaign } from "@/features/simulation-shell/types";
import { mix } from "@/theme/color";
import type { MapPalette } from "@/theme/mapPalettes";

type MapLib = typeof import("maplibre-gl");

const EMPTY: GeoJSON.FeatureCollection = { type: "FeatureCollection", features: [] };
const FILL_OPACITY = 0.34;
const LINE_OPACITY = 0.9;
const PREV_OPACITY = 0.75;
const CAMPAIGN_OPACITY = 0.85;
const HEAD = "campaign-head";

export interface FocusTarget {
  snapshotId: string;
  polityId: string;
}

/** Initial bearing in degrees (clockwise from north) from a to b. */
export function bearing([lng1, lat1]: LngLat, [lng2, lat2]: LngLat): number {
  const rad = Math.PI / 180;
  const y = Math.sin((lng2 - lng1) * rad) * Math.cos(lat2 * rad);
  const x = Math.cos(lat1 * rad) * Math.sin(lat2 * rad) - Math.sin(lat1 * rad) * Math.cos(lat2 * rad) * Math.cos((lng2 - lng1) * rad);
  return ((Math.atan2(y, x) / rad) + 360) % 360;
}

const polityOf = (snap: TerritorySnapshot, id: string) => snap.polities.find((p) => p.id === id) ?? null;

/**
 * Territory template (§6.5) on the MapLibre stage: the polity a step is
 * about fills in over its previous extent, which stays as a dashed line; its
 * capital marker flies to the new capital; campaign arrows (dotted, with a
 * head) show the marches of the step. Colours come from the polity's data colour.
 */
export class FocusLayers {
  private capital: Marker;
  private capitalLabel: HTMLElement;
  private capitalAt: LngLat | null = null;
  private labels: Marker[] = [];
  private seq = 0;
  private target: { center: LngLat; name: string } | null = null;
  private campaigns: ShellCampaign[] = [];

  constructor(
    private readonly map: MlMap,
    private readonly lib: MapLib,
    private palette: MapPalette,
    beforeLayer: string,
  ) {
    map.addSource("focus", { type: "geojson", data: EMPTY });
    map.addSource("focus-prev", { type: "geojson", data: EMPTY });
    map.addSource("campaigns", { type: "geojson", data: EMPTY });
    map.addSource("campaign-heads", { type: "geojson", data: EMPTY });
    const fade = { duration: 0, delay: 0 };
    map.addLayer({ id: "focus-fill", type: "fill", source: "focus", paint: { "fill-color": ["get", "fill"], "fill-opacity": 0, "fill-opacity-transition": fade } }, beforeLayer);
    map.addLayer(
      { id: "focus-line", type: "line", source: "focus", layout: { "line-join": "round" }, paint: { "line-color": ["get", "edge"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.6, 8, 3], "line-opacity": 0, "line-opacity-transition": fade } },
      beforeLayer,
    );
    map.addLayer(
      {
        id: "focus-prev",
        type: "line",
        source: "focus-prev",
        layout: { "line-join": "round" },
        paint: { "line-color": ["get", "edge"], "line-width": ["interpolate", ["linear"], ["zoom"], 3, 1.2, 8, 2.2], "line-dasharray": [3, 2.5], "line-opacity": 0 },
      },
      beforeLayer,
    );
    map.addLayer(
      {
        id: "campaigns",
        type: "line",
        source: "campaigns",
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": ["get", "color"], "line-width": 2.4, "line-dasharray": [0.2, 2.2], "line-opacity": 0, "line-opacity-transition": fade },
      },
      beforeLayer,
    );
    map.addLayer(
      {
        id: "campaign-heads",
        type: "symbol",
        source: "campaign-heads",
        layout: { "icon-image": HEAD, "icon-rotate": ["get", "bearing"], "icon-rotation-alignment": "map", "icon-allow-overlap": true, "icon-size": 0.6 },
        paint: { "icon-color": ["get", "color"], "icon-opacity": 0, "icon-opacity-transition": fade },
      },
      beforeLayer,
    );
    if (!map.hasImage(HEAD)) map.addImage(HEAD, arrowHead(), { sdf: true });

    const el = document.createElement("div");
    el.className = "gl-capital";
    el.setAttribute("data-testid", "map-capital");
    el.innerHTML = `<span class="gl-capital-ring"></span><span class="gl-capital-label"></span>`;
    this.capitalLabel = el.querySelector(".gl-capital-label")!;
    const host = document.createElement("div");
    host.appendChild(el);
    this.capital = new lib.Marker({ element: host, anchor: "center" }).setLngLat([0, 0]);
  }

  setPalette(palette: MapPalette) {
    this.palette = palette;
  }

  /**
   * Static state of a step: the previous extent dashed, the new one not shown yet, the capital where it was.
   * `reveal` then animates the step in. Steps without a focus polity clear everything.
   */
  async set(current: FocusTarget | null, prev: FocusTarget | null, capital: { center: LngLat; name: string } | null, prevCapital: LngLat | null, campaigns: ShellCampaign[]) {
    const seq = ++this.seq;
    this.setOpacity(0, 0);
    this.clearLabels();
    this.campaigns = campaigns;
    this.target = capital;
    if (!current) {
      this.source("focus").setData(EMPTY);
      this.source("focus-prev").setData(EMPTY);
      this.source("campaigns").setData(EMPTY);
      this.source("campaign-heads").setData(EMPTY);
      this.map.setPaintProperty("focus-prev", "line-opacity", 0);
      this.capital.remove();
      this.capitalAt = null;
      return;
    }
    let snap: TerritorySnapshot;
    let before: TerritorySnapshot | null = null;
    try {
      snap = await loadSnapshot(current.snapshotId);
      if (prev && (prev.snapshotId !== current.snapshotId || prev.polityId !== current.polityId)) before = await loadSnapshot(prev.snapshotId);
    } catch {
      return; // offline or missing: the story goes on without borders
    }
    if (seq !== this.seq) return;
    const now = polityOf(snap, current.polityId);
    const was = before && prev ? polityOf(before, prev.polityId) : null;
    const edge = (color: string) => mix(color, this.palette.ink, 0.45);
    this.source("focus").setData(
      now ? { type: "FeatureCollection", features: [{ type: "Feature", properties: { fill: now.color, edge: edge(now.color) }, geometry: now.geometry as GeoJSON.Geometry }] } : EMPTY,
    );
    this.source("focus-prev").setData(
      was ? { type: "FeatureCollection", features: [{ type: "Feature", properties: { edge: edge(was.color) }, geometry: was.geometry as GeoJSON.Geometry }] } : EMPTY,
    );
    this.map.setPaintProperty("focus-prev", "line-opacity", was ? PREV_OPACITY : 0);
    const color = edge(now?.color ?? this.palette.ink);
    this.source("campaigns").setData({
      type: "FeatureCollection",
      features: campaigns.map((c) => ({ type: "Feature", properties: { color }, geometry: { type: "LineString", coordinates: c.route } })),
    });
    this.source("campaign-heads").setData({
      type: "FeatureCollection",
      features: campaigns.map((c) => ({
        type: "Feature",
        properties: { color, bearing: bearing(c.route.at(-2)!, c.route.at(-1)!) },
        geometry: { type: "Point", coordinates: c.route.at(-1)! },
      })),
    });
    // The capital waits where it was; with no earlier capital it appears at its place.
    this.placeCapital(prevCapital ?? capital?.center ?? null, capital?.name ?? "");
  }

  /** Animates the step in: fill and outline, campaign arrows and their names, the capital's flight. */
  reveal(duration: number, signal: AbortSignal): Promise<void> {
    const seq = this.seq;
    this.setOpacity(1, duration);
    this.showLabels();
    const to = this.target?.center ?? null;
    const from = this.capitalAt;
    if (!to || !from || duration <= 0 || signal.aborted || (from[0] === to[0] && from[1] === to[1])) {
      this.placeCapital(to, this.target?.name ?? "");
      return Promise.resolve();
    }
    return new Promise<void>((resolve) => {
      const t0 = performance.now();
      let raf = 0;
      const end = () => {
        cancelAnimationFrame(raf);
        if (seq === this.seq) this.placeCapital(to, this.target?.name ?? "");
        resolve();
      };
      const frame = (now: number) => {
        if (seq !== this.seq) return end();
        const t = Math.min(1, (now - t0) / duration);
        const k = easeInOutCubic(t);
        this.capital.setLngLat([from[0] + (to[0] - from[0]) * k, from[1] + (to[1] - from[1]) * k]);
        if (t < 1) raf = requestAnimationFrame(frame);
        else end();
      };
      signal.addEventListener("abort", end, { once: true });
      raf = requestAnimationFrame(frame);
    });
  }

  private source(id: string) {
    return this.map.getSource(id) as GeoJSONSource;
  }

  private setOpacity(on: 0 | 1, duration: number) {
    const tr = { duration, delay: 0 };
    for (const [layer, prop, value] of [
      ["focus-fill", "fill-opacity", FILL_OPACITY],
      ["focus-line", "line-opacity", LINE_OPACITY],
      ["campaigns", "line-opacity", CAMPAIGN_OPACITY],
      ["campaign-heads", "icon-opacity", CAMPAIGN_OPACITY],
    ] as const) {
      this.map.setPaintProperty(layer, `${prop}-transition`, tr);
      this.map.setPaintProperty(layer, prop, on ? value : 0);
    }
  }

  private placeCapital(at: LngLat | null, name: string) {
    this.capitalAt = at;
    if (!at) {
      this.capital.remove();
      return;
    }
    this.capitalLabel.textContent = name;
    this.capital.setLngLat(at).addTo(this.map);
  }

  /** Campaign names as HTML at the arrow heads (the app font, no glyph server). */
  private showLabels() {
    this.clearLabels();
    this.labels = this.campaigns.map((c) => {
      const el = document.createElement("div");
      el.className = "gl-campaign";
      el.textContent = c.label;
      const host = document.createElement("div");
      host.appendChild(el);
      return new this.lib.Marker({ element: host, anchor: "bottom-left", offset: [6, -6] }).setLngLat(c.route.at(-1)!).addTo(this.map);
    });
  }

  private clearLabels() {
    for (const m of this.labels) m.remove();
    this.labels = [];
  }
}

/** A filled triangle pointing north, drawn once as an SDF icon so the layer can colour it. */
function arrowHead(): ImageData {
  const size = 32;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  ctx.beginPath();
  ctx.moveTo(size / 2, 3);
  ctx.lineTo(size - 5, size - 5);
  ctx.lineTo(size / 2, size - 11);
  ctx.lineTo(5, size - 5);
  ctx.closePath();
  ctx.fillStyle = "black";
  ctx.fill();
  return ctx.getImageData(0, 0, size, size);
}
