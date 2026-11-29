import type { ClaimType, MAP_STYLE_VARIANTS, Mood, PlaceType, StepTemplate } from "@/domain/schema";
import type { PanelPolitical } from "@/features/ruler-panel/data";

/** Base-map look of a period (data/themes: mapStyleVariant). */
export type MapVariant = (typeof MAP_STYLE_VARIANTS)[number];

/** [lng, lat] */
export type LngLat = [number, number];

/** Step templates (FRONTEND_SPEC §5.2): how the map behaves for a step. Defined with the data (B1). */
export { STEP_TEMPLATES as TEMPLATES } from "@/domain/schema";
export type Template = StepTemplate;

export interface ShellSource {
  title: string;
  author?: string;
  url?: string;
  note?: string;
}

/** Result card of a battle step (sides, commanders, forces with their source, result, significance). */
export interface ShellBattle {
  own: string;
  enemy: string;
  /** Polities of the sides, for the ruler panel ("the enemy in this step"). */
  ownPolityId: string | null;
  enemyPolityId: string | null;
  commanders: { own: string[]; enemy: string[] };
  /** Ranges as the sources give them; null when unknown. */
  forces: { own: string | null; enemy: string | null };
  forcesSource: ShellSource | null;
  result: "victory" | "defeat" | "inconclusive";
  context: string;
}

/** A classified statement of a step (§5.5): its kind, why, competing versions, first record, sources. */
export interface ShellClaim {
  id: string;
  type: ClaimType;
  text: string;
  why: string | null;
  versions: { text: string; sources: ShellSource[] }[];
  firstRecorded: { source: ShellSource; year: number | null; note: string | null } | null;
  sources: ShellSource[];
}

/** The "Ətraflı" section (Q6): what the legacy story panel had besides the main text. */
export interface ShellMore {
  /** Why the date is uncertain and the other dates the sources give; null when exact and plain. */
  date: { help: string; note: string | null; alternatives: { date: string; note: string }[] } | null;
  primary: {
    original: string | null;
    text: string;
    attribution: string;
    translator: string | null;
    license: string;
    note: string | null;
    source: ShellSource;
  } | null;
  /** Glossary terms used in the step's text. */
  terms: { id: string; term: string; definition: string }[];
  /** "Bu zaman dünyada": a few events elsewhere around the step year. */
  world: { id: string; years: string; title: string; description: string; region: string; when: string; source: ShellSource | null }[];
}

export interface ShellChoice {
  prompt: string;
  options: { text: string; explanation: string }[];
  historical: number;
  why: string;
}

/**
 * The portrait for the age of a step (spec 2): a work of the person's time,
 * a later artwork or an AI illustration. Without a file the card shows a
 * respectful silhouette and says the portrait is being prepared.
 */
export interface ShellPortrait {
  /** Stable key of the age range ("23-37"): the card crossfades when it changes. */
  key: string;
  src: string | null;
  alt: string;
  /** null: the person's single portrait (no age portraits in the data), kind unknown. */
  kind: "historical" | "artwork" | "ai_illustration" | null;
  ages: { from: number; to: number } | null;
  caption: string | null;
  credit: { author: string | null; license: string | null; url: string | null };
}

/**
 * One step of any simulation, with every string resolved at build time for
 * the page's locale. The shell (map, panel, timeline, choreography) reads
 * only these fields; adapters build them from persons, wars or states.
 */
export interface ShellStep {
  id: string;
  index: number;
  year: number;
  /** "1501" or "9 iyul 1501", approximate prefix included. */
  dateLabel: string;
  title: string;
  /** Kind of step for the header: "Taxta çıxma", "Döyüş"… */
  kind: string;
  /** Short label under the timeline node and in the step buttons. */
  nodeLabel: string;
  /** Date on the timeline node instead of the year, when the steps share one (war days: "27.09"). */
  timeLabel?: string;
  /** The step on its neighbours' buttons, when "place, year" says little (war days: "21 oktyabr"). */
  navLabel?: string;
  template: Template;
  mood: Mood;
  themeId: string;
  claimType: ClaimType;
  center: LngLat;
  zoom: number;
  placeName: string;
  /** Catalogue place (data/places.json) of the step, for the city card. */
  placeId: string | null;
  /** Passport stamp the step earns (src/features/passport/stamps.ts); null for battlefields. */
  stampId: string | null;
  /** Where the movement of the step starts ("Ərdəbil → Lahican"). */
  from: string | null;
  modernName: string | null;
  approximatePlace: boolean;
  /** Smoothed movement path ending at `center`; null when nothing moves. */
  route: LngLat[] | null;
  distanceKm: number;
  /** Political map of the step (public/data/territories/<id>.json), null when none covers the year. */
  snapshotId: string | null;
  mapVariant: MapVariant;
  /** First-person literary text (story mode); null when the step has none. */
  narrative: string | null;
  /** Verified facts only. */
  summary: string;
  sources: ShellSource[];
  related: { label: string; href: string | null }[];
  choice: ShellChoice | null;
  battle: ShellBattle | null;
  claims: ShellClaim[];
  more: ShellMore;
  /** Music theme of the step's period (data/themes musicThemeId); null = the shared mood map. */
  musicThemeId: string | null;
  age: { years: number; approximate: boolean } | null;
  portrait: ShellPortrait | null;
  /**
   * The simulation the step belongs to, when the shell tells steps of several
   * (a curriculum topic): its name in the step header, a link to the full
   * simulation at this step, and the owner of the step's learning events.
   */
  owner?: ShellOwner;
  /** Territory template: the polity the step is about, filled on the map; its previous extent stays dashed. */
  focusPolityId?: string;
  /** Capital of that polity in this step: its marker flies when the capital moves. */
  capital?: { id: string; name: string; center: LngLat } | null;
  /** Campaign arrows of the step (dotted, arrowhead at the end): the routes of the person steps it links to. */
  campaigns?: ShellCampaign[];
  /** Facts grid (state stages): only what the data gives (ruler, capital, status, key facts). */
  facts?: { key: string; label: string; value: string }[];
  /** Dated items inside the stage. */
  events?: { date: string; text: string }[];
  /** A day of a war (liberation template, day counter, day panel). */
  war?: ShellWarDay;
}

/** What a day of a war adds to a step (§6.6: day counter, day panel). */
export interface ShellWarDay {
  conflictId: string;
  /** Position of the day in its war: settlements announced on it carry the same number (ShellSettlement.at). */
  order: number;
  kind: "operation" | "liberation" | "memorial" | "statement" | "epilogue";
  /** "Müharibənin N-ci günü"; null after the war (statement, epilogue). */
  dayNumber: number | null;
  /** Day counter (WarDay artboard): "Müharibənin" · "24-cü günü" · "20 oktyabr 2020"; after the war the kind and the date. */
  counter: { eyebrow: string; value: string; date: string };
  /** The day the war's victory is commemorated (8 Noyabr, data/commemorations.json): its own scene. */
  culmination: boolean;
  /** Settlements named today, by district. */
  liberated: { district: string; places: { name: string; kind: string | null; repeated: boolean; located: boolean }[] }[];
  /** Named today for the first time. */
  liberatedNew: number;
  /** Named so far (each once), plus places announced only as a number. */
  liberatedTotal: number;
  /** "Bundan əlavə adları sadalanmadan: …" */
  extra: string | null;
  commanders: { id: string; name: string; position: string }[];
  /** Heroes who fell on this day: only when an official source gives the date. */
  fallen: { id: string; name: string; rank: string }[];
  statement: { title: string; url: string } | null;
}

/** A hero of a war's memorial (official decree). */
export interface ShellHero {
  id: string;
  name: string;
  rank: string;
  posthumous: boolean;
  birthPlace: string | null;
  /** Only an official photo with permission (schema: HeroPhoto); never generated. Otherwise a silhouette. */
  photo: { src: string; credit: string } | null;
}

/** The memorial section of a war: heroes from the official decree and the war's day of remembrance. */
export interface ShellMemorial {
  heroes: ShellHero[];
  remembrance: { title: string; text: string; sources: ShellSource[] } | null;
}

/** Liberation template: a settlement named as liberated in the official statements of a war. */
export interface ShellSettlement {
  id: string;
  name: string;
  center: LngLat;
  /** Order of the war day that first announced it (ShellWarDay.order). */
  at: number;
  /** City, town or district: a larger dot. */
  big: boolean;
  /** Place in that day's wave: 0 nearest the day's place, 1 farthest. */
  wave: number;
}

export interface ShellCampaign {
  label: string;
  route: LngLat[];
}

/** A reign on the dynasty strip under a state simulation. */
export interface ShellReign {
  rulerId: string;
  name: string;
  polityId: string;
  color: string;
  /** Text colour on `color` (light or dark, whichever contrasts more), chosen at build time. */
  ink: string;
  from: number;
  to: number;
}

export interface ShellOwner {
  type: "person" | "state" | "conflict";
  id: string;
  name: string;
  /** The step's id in that simulation (the topic may prefix it when two simulations clash). */
  stepKey: string;
  /** The full simulation at this step. */
  href: string;
}

export interface ShellPlace {
  key: string;
  name: string;
  center: LngLat;
  /** First step that reveals the place on the map. */
  firstStep: number;
  /** Catalogue place it matches, for the city card. */
  placeId: string | null;
}

/** A catalogue place drawn on the map in the years it existed (§7: markers by importance). */
export interface ShellLandmark {
  id: string;
  type: PlaceType;
  /** 1 always visible, 2 regional, 3 only zoomed in. */
  importance: 1 | 2 | 3;
  center: LngLat;
  /** Name per period: the name of the step year is used, the modern one shows on hover. */
  periods: { from: number; to: number; name: string }[];
  modern: string | null;
  /** City card (Q6): short description, first source, place page. */
  description: string;
  source: ShellSource | null;
  href: string | null;
}

export interface ShellData {
  /** Progress key ("shah-ismayil", "state:afshar", "topic:<slug>"…). */
  key: string;
  kind: "person" | "state" | "conflict" | "topic";
  title: string;
  /** "Səfəvi dövləti · 1487 — 1524" */
  subtitle: string;
  back: { href: string; label: string };
  /** Link shown after the last step (final screen). */
  final: { href: string; label: string } | null;
  /** Query parameter of the step in the address: "step" (default), "day" for the days of a war (?day=2020-10-20). */
  stepParam?: string;
  steps: ShellStep[];
  places: ShellPlace[];
  /** Projected land outline for the schematic map (src/features/simulation-shell/map/projection.ts). */
  land: string;
  landmarks: ShellLandmark[];
  /** Capitals (place ids) of each snapshot the steps use. */
  capitals: Record<string, string[]>;
  /** Ruler panel (a click on a state): polities, rulers and reigns of the years of the story. */
  political: PanelPolitical;
  /** The snapshots the steps use, with their polities' names, capitals and overlords. */
  snapshots: { id: string; polities: { id: string; name: string; capitalId?: string; vassalOf?: string }[] }[];
  /** War-wide parts of a war's day view: the memorial and the name of the war's Victory Day (the culmination). */
  war?: { memorial: ShellMemorial | null; victoryTitle: string | null };
  /** Liberated settlements of the war the steps tell (liberation template), grey until their day, then green. */
  liberation?: { conflictId: string; settlements: ShellSettlement[] };
  /** Dynasty strip (state simulations): reigns of the state's polities over the years of the steps, on a true year scale. */
  dynasty?: { from: number; to: number; reigns: ShellReign[] };
}

export interface CameraView {
  center: LngLat;
  zoom: number;
}

/**
 * What the choreography asks of a map. The SVG map implements it now; the
 * MapLibre stage (phase 4) implements the same interface, so the step
 * choreography does not depend on the map library and is tested with a mock.
 */
export interface MapController {
  /** Static state of a step, no animation: places revealed up to it, past trails, the current route not yet drawn. */
  showStep(index: number): void;
  /** Camera to a view. `duration` 0 jumps. An aborted signal ends the move at its target at once. */
  flyTo(view: CameraView, duration: number, signal: AbortSignal): Promise<void>;
  /** Draws the route of a step with a marker riding it. `duration` 0 draws it at once; abort completes it. */
  drawRoute(index: number, duration: number, signal: AbortSignal): Promise<void>;
  /**
   * Territory template (§6.5): the focus polity fills in over its previous extent (dashed), the capital
   * marker flies to its new place, campaign arrows appear. Optional: the SVG fallback has no borders.
   */
  showTerritory?(index: number, duration: number, signal: AbortSignal): Promise<void>;
  /**
   * Liberation template (§5.2): the settlements of the day turn from grey to green in a wave
   * spreading from the day's place, each with an expanding ring and its name. Optional like borders.
   */
  showLiberation?(index: number, duration: number, signal: AbortSignal): Promise<void>;
}
