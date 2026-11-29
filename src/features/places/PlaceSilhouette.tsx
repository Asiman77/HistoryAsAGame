import type { PlaceType } from "@/domain/schema";

/*
 * Skylines of the place hero (§6.7), drawn on a 1440 × 360 canvas and
 * anchored to its bottom edge. They are generic shapes of the kind of place
 * (domes and towers, walls, a shrine's dome, hills of a battlefield), never
 * a portrait of the real city.
 */

/** City: the artboard's skyline of domes, towers and a minaret. */
const CITY =
  "M0 360L0 250L120 250L120 200L160 160L200 200L200 250L340 250L340 170C340 120 420 90 460 90C500 90 580 120 580 170L580 250L620 250L620 120L640 100L660 120L660 250L820 250L820 210L900 210L900 140C900 110 960 90 990 90C1020 90 1080 110 1080 140L1080 250L1240 250L1240 190L1280 160L1320 190L1320 250L1440 250L1440 360Z";
const CITY_ARCH = "M380 250L380 190Q460 140 540 190L540 250";

/** A crenellated tower standing on `base`. */
const tower = (x: number, top: number, base = 250, w = 56) => {
  const c = w / 5;
  return `M${x} ${base}L${x} ${top}L${x + c} ${top}L${x + c} ${top - 14}L${x + 2 * c} ${top - 14}L${x + 2 * c} ${top}L${x + 3 * c} ${top}L${x + 3 * c} ${top - 14}L${x + 4 * c} ${top - 14}L${x + 4 * c} ${top}L${x + w} ${top}L${x + w} ${base}Z`;
};
const FORTRESS = [
  "M0 360L0 292C300 252 500 236 720 234C940 236 1140 252 1440 292L1440 360Z",
  "M420 252L420 200L1040 200L1040 252Z",
  tower(390, 150),
  tower(610, 128),
  tower(830, 142),
  tower(1010, 160),
].join("");
const FORTRESS_GATE = "M700 252L700 222Q730 196 760 222L760 252";

const minaret = (x: number, top: number) => `M${x} 250L${x} ${top + 18}L${x + 10} ${top}L${x + 20} ${top + 18}L${x + 20} 250Z`;
const SHRINE = [
  "M0 360L0 250L1440 250L1440 360Z",
  "M820 250L820 196L860 196L860 152C860 102 930 70 1000 70C1070 70 1140 102 1140 152L1140 196L1180 196L1180 250Z",
  minaret(770, 96),
  minaret(1210, 96),
  "M260 250L260 214C260 194 290 182 310 182C330 182 360 194 360 214L360 250Z",
].join("");
const SHRINE_ARCH = "M950 250L950 206Q1000 170 1050 206L1050 250";

const banner = (x: number, base: number) => `M${x} ${base}L${x} ${base - 92}L${x + 4} ${base - 92}L${x + 4} ${base}Z M${x + 4} ${base - 90}L${x + 62} ${base - 78}L${x + 4} ${base - 64}Z`;
const BATTLEFIELD = [
  "M0 360L0 272C200 222 380 232 560 262C760 292 900 212 1100 222C1250 230 1350 252 1440 246L1440 360Z",
  banner(520, 258),
  banner(940, 226),
  banner(1180, 232),
].join("");

const WAVES = "M0 312Q60 300 120 312T240 312T360 312T480 312T600 312T720 312T840 312T960 312T1080 312T1200 312T1320 312T1440 312";

const SHAPES: Record<PlaceType, { body: string; line?: string; waves?: boolean }> = {
  capital: { body: CITY, line: CITY_ARCH },
  city: { body: CITY, line: CITY_ARCH },
  port: { body: CITY, line: CITY_ARCH, waves: true },
  fortress: { body: FORTRESS, line: FORTRESS_GATE },
  shrine: { body: SHRINE, line: SHRINE_ARCH },
  battlefield: { body: BATTLEFIELD },
};

export function PlaceSilhouette({ type, className }: { type: PlaceType; className?: string }) {
  const s = SHAPES[type];
  return (
    <svg aria-hidden="true" viewBox="0 0 1440 360" preserveAspectRatio="xMidYMax slice" className={className} data-silhouette={type}>
      <path d={s.body} className="fill-secondary/40" />
      {s.line ? <path d={s.line} fill="none" className="stroke-secondary-2" strokeWidth={2} opacity={0.7} /> : null}
      {s.waves ? <path d={WAVES} fill="none" className="stroke-secondary-2" strokeWidth={2} opacity={0.45} /> : null}
    </svg>
  );
}
