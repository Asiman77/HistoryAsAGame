"use client";

import { ArrowLeftRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { Fragment, Suspense, useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { ThemeScope } from "@/components/layout/ThemeScope";
import type { CompareData, CompareOwner, LaneColor } from "@/data/compare";
import type { LocalizedText } from "@/domain/schema";
import { Link } from "@/i18n/navigation";
import { withBasePath } from "@/lib/basePath";
import { ownerKey, type LaneEvent } from "@/lib/compare";
import { cx } from "@/lib/cx";
import { CompareMap } from "./CompareMap";
import { EntityPicker } from "./EntityPicker";
import type { LayoutLabel, LayoutRing } from "./mapLayout";
import { pairView, pick, resolvePair, yearSpan, type Intersection, type Pair, type PairView } from "./model";
import { ParallelTimelines, type Legend } from "./ParallelTimelines";
import { useTr } from "./useTr";

const FAMILY = new Set(["parent", "grandparent", "spouse", "sibling"]);
const WIDE = "(min-width: 1024px)";
const subscribeWide = (fn: () => void) => {
  const mq = window.matchMedia(WIDE);
  mq.addEventListener("change", fn);
  return () => mq.removeEventListener("change", fn);
};
/** Px of the map the panel covers on wide screens: 380 px panel, 24 px margin, some air. */
const PANEL_COVER = 440;

export interface CompareScreenProps {
  data: CompareData;
  land: string;
}

/**
 * Compare mode (§6.8, artboard "Müqayisə rejimi"): two persons, states or
 * wars side by side. The header names both with their relation, the map
 * draws both routes with the places where they cross, the panel lists the
 * intersections, and two parallel timelines share one year axis.
 */
export function CompareScreen(props: CompareScreenProps) {
  return (
    // The static HTML cannot know ?a=&b=, so it shows a light placeholder until the browser reads them.
    <Suspense fallback={<div className="min-h-[80vh] animate-pulse bg-fg/[0.02]" aria-busy="true" />}>
      <WithPair {...props} />
    </Suspense>
  );
}

function WithPair({ data, land }: CompareScreenProps) {
  const t = useTranslations("pages.compare");
  const tr = useTr();
  const params = useSearchParams();
  // Only the first address matters; then the page owns the pair and mirrors it into the address.
  const [pair, setPair] = useState<Pair>(() => resolvePair(data.owners, params.get("a"), params.get("b")));
  const [picker, setPicker] = useState<"a" | "b" | null>(null);
  const wide = useSyncExternalStore(subscribeWide, () => window.matchMedia(WIDE).matches, () => true);
  const { a, b } = pair;
  const view = useMemo(() => pairView(a, b, data.relations), [a, b, data.relations]);

  const update = useCallback((next: { a: CompareOwner; b: CompareOwner }) => {
    setPair({ ...next, notices: [] });
    const url = new URL(window.location.href);
    url.searchParams.set("a", ownerKey(next.a.type, next.a.id));
    url.searchParams.set("b", ownerKey(next.b.type, next.b.id));
    window.history.replaceState(window.history.state, "", url);
  }, []);
  const closePicker = useCallback(() => setPicker(null), []);

  const relation = view.intersections.find((i) => i.kind === "relation");
  const bothPersons = a.type === "person" && b.type === "person";

  const map = useMemo(
    () => mapInput(a, b, view, data, tr, { place: t("ringPlace"), meeting: (year) => t("ringMeeting", { year }) }),
    [a, b, view, data, tr, t],
  );
  const legend = useMemo<Legend>(() => {
    const places = view.intersections.filter((i) => i.kind === "place");
    const meetings = view.intersections.some((i) => i.kind === "meeting");
    const enemies = view.intersections.flatMap((i) => (i.kind === "enemy" ? [i.enemy.polityId] : []));
    return {
      place:
        meetings || places.length > 1
          ? t("legend.places")
          : places[0]?.kind === "place" && data.places[places[0].place.placeId]
            ? t("legend.place", { name: tr(data.places[places[0].place.placeId]!.name) })
            : null,
      enemy: enemies.length === 1 ? t("legend.enemy", { name: data.polities[enemies[0]!] ? tr(data.polities[enemies[0]!]!) : enemies[0]! }) : enemies.length > 1 ? t("legend.enemies") : null,
    };
  }, [view, data, t, tr]);

  return (
    <div className="flex flex-col" data-testid="compare-page">
      {pair.notices.length ? (
        <p role="status" className="m-0 border-b border-accent/30 bg-accent/10 px-4 py-2 text-14 text-fg md:px-7" data-testid="compare-notice">
          {pair.notices.map((n) => (n.kind === "same" ? t("same") : t("unknown", { value: n.value }))).join(" ")}
        </p>
      ) : null}

      <header className="flex flex-wrap items-center justify-between gap-x-5 gap-y-4 border-b border-accent/15 px-4 py-4 md:px-7">
        <div className="flex flex-col gap-2">
          <h1 className="m-0 text-12 font-medium tracking-eyebrow-wide text-eyebrow uppercase">{t("title")}</h1>
          <div className="flex flex-wrap items-center gap-x-[18px] gap-y-2">
            <OwnerChip owner={a} color={view.colors.a} side="a" />
            <span className="font-heading text-22 text-fg-muted italic">{t("and")}</span>
            <OwnerChip owner={b} color={view.colors.b} side="b" />
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2.5">
          {relation?.kind === "relation" ? (
            <span className="rounded-full border border-accent/35 px-3.5 py-2.5 text-14 text-fg-secondary" data-testid="compare-relation-badge">
              {t("relation", { relation: t(`relations.${relation.relation.type}`) })}
            </span>
          ) : null}
          <button
            type="button"
            onClick={() => update({ a: b, b: a })}
            aria-label={t("swap")}
            title={t("swap")}
            className="inline-flex size-11 items-center justify-center rounded-full border border-accent/50 text-accent hover:bg-accent/10"
            data-testid="compare-swap"
          >
            <ArrowLeftRight size={18} aria-hidden />
          </button>
          <button
            type="button"
            onClick={() => setPicker("b")}
            className="min-h-11 rounded-full border border-accent/50 px-4 text-14 text-accent hover:bg-accent/10"
            data-testid="compare-change"
          >
            {bothPersons ? t("changePerson") : t("change")}
          </button>
        </div>
      </header>

      <div className="relative flex flex-col lg:block">
        <div className="relative h-[320px] sm:h-[420px] lg:h-[min(62vh,560px)]">
          <CompareMap
            title={t("mapTitle", { a: tr(a.title), b: tr(b.title) })}
            land={land}
            lanes={map.lanes}
            rings={map.rings}
            labels={map.labels}
            coverRight={wide ? PANEL_COVER : 0}
            note={t("mapNote")}
          />
        </div>
        <IntersectionsPanel a={a} b={b} view={view} data={data} />
      </div>

      <footer className="flex flex-col gap-5 border-t border-accent/20 bg-surface-panel px-4 pt-[18px] pb-6 md:px-7">
        <ParallelTimelines a={a} b={b} view={view} legend={legend} />
        <details className="group rounded-panel border border-line">
          <summary className="flex min-h-11 cursor-pointer items-center px-4 text-14 font-medium text-fg-secondary hover:text-fg">{t("steps")}</summary>
          <div className="grid gap-6 border-t border-line p-4 md:grid-cols-2">
            {([["a", a, view.colors.a], ["b", b, view.colors.b]] as const).map(([side, owner, color]) => (
              <div key={side} data-testid={`compare-list-${side}`}>
                <h3 className="m-0 font-heading text-19 font-medium" style={{ color: color.ui }}>
                  {tr(owner.title)}
                </h3>
                <p className="m-0 text-13 text-fg-muted">
                  {owner.years} · {t("stepsCount", { n: owner.events.length })}
                </p>
                <ol className="m-0 mt-3 flex list-none flex-col gap-1 border-l-2 p-0 pl-3" style={{ borderColor: color.ui }}>
                  {owner.events.map((e) => (
                    <li key={e.key}>
                      <Link href={e.href} className="flex min-h-11 flex-col justify-center rounded-button px-2 py-1 hover:bg-fg/5" data-testid="compare-step">
                        <span className="text-12 text-fg-muted tabular-nums">{e.date.year}</span>
                        <span className="text-14 leading-snug text-fg">{tr(e.title)}</span>
                      </Link>
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </div>
        </details>
      </footer>

      {picker ? <EntityPicker owners={data.owners} a={a} b={b} initialSide={picker} onPick={(side, owner) => (update(pick(pair, side, owner)), closePicker())} onClose={closePicker} /> : null}
    </div>
  );
}

function OwnerChip({ owner, color, side }: { owner: CompareOwner; color: LaneColor; side: "a" | "b" }) {
  const tr = useTr();
  return (
    <ThemeScope
      themeId={owner.themeId}
      className="flex items-center gap-2.5 rounded-full border bg-secondary/30 py-2.5 pr-4 pl-2.5"
      style={{ borderColor: color.ui }}
      data-testid={`compare-chip-${side}`}
    >
      {owner.image ? (
        // eslint-disable-next-line @next/next/no-img-element -- static export: images are served as they are
        <img src={withBasePath(owner.image.src)} alt="" className="size-10 rounded-full object-cover object-top" />
      ) : (
        <span aria-hidden className="size-10 rounded-full" style={{ background: `radial-gradient(circle, ${color.map}, var(--bg-base))` }} />
      )}
      <span className="flex flex-col">
        <span className="font-semibold text-fg">{tr(owner.title)}</span>
        <span className="text-12 text-fg-secondary">{owner.years}</span>
      </span>
    </ThemeScope>
  );
}

/** The panel of intersections (artboard "Kəsişmələr"): over the map on wide screens, under it on phones. */
function IntersectionsPanel({ a, b, view, data }: { a: CompareOwner; b: CompareOwner; view: PairView; data: CompareData }) {
  const t = useTranslations("pages.compare");
  const tr = useTr();
  const { overlap } = view.comparison;
  const place = (id: string | null) => (id && data.places[id] ? tr(data.places[id].name) : null);
  const step = (e: LaneEvent) => (
    <Link key={e.key} href={e.href} className="font-medium text-accent underline-offset-2 hover:underline">
      {tr(e.title).includes(String(e.date.year)) ? tr(e.title) : `${tr(e.title)} (${e.date.year})`}
    </Link>
  );
  const join = (nodes: React.ReactNode[], sep: string) => nodes.map((n, i) => <Fragment key={i}>{i > 0 ? sep : null}{n}</Fragment>);

  const item = (x: Intersection) => {
    switch (x.kind) {
      case "meeting": {
        const m = x.meeting;
        const battle = m.battle && data.battles[m.battle] ? tr(data.battles[m.battle]!.name) : null;
        const atPlace = m.reasons.includes("place");
        // A meeting in one place is named by the place, a meeting in one battle by the battle.
        const where = place(m.placeId) ?? (x.a.placeName ? tr(x.a.placeName).replace(/\s*\(.*\)\s*$/, "") : null);
        const name = (atPlace ? (where ?? battle) : (battle ?? where)) ?? tr(x.a.title);
        const parts = [
          atPlace ? (m.placeId || m.distanceKm < 1 ? t("meetingPlace", { year: m.year }) : t("meetingNear", { year: m.year, km: m.distanceKm })) : null,
          battle ? (battle === name ? t("sameBattle") : t("meetingBattle", { battle })) : null,
        ].filter(Boolean);
        return (
          <>
            <strong className="font-semibold">{name}</strong> — {parts.join(", ")}. {step(x.a)} · {step(x.b)}
          </>
        );
      }
      case "place": {
        const p = x.place;
        return (
          <>
            {p.placeId ? (
              <Link href={`/mekanlar/${p.placeId}/`} className="font-semibold text-fg underline-offset-2 hover:underline">
                {place(p.placeId) ?? p.placeId}
              </Link>
            ) : null}{" "}
            — {t("place", { a: tr(a.title), aYears: yearSpan(p.a.map((v) => v.year)), b: tr(b.title), bYears: yearSpan(p.b.map((v) => v.year)) })}
          </>
        );
      }
      case "relation": {
        const r = x.relation;
        const head = FAMILY.has(r.type) ? "family" : r.type === "successor" ? "successor" : r.type === "ally" ? "ally" : r.type === "rival" ? "rival" : "contemporary";
        return (
          <>
            <strong className="font-semibold">{t(`relationHeads.${head}`)}</strong> — {r.note ? tr(r.note) : t(`relations.${r.type}`)}
          </>
        );
      }
      case "enemy": {
        const e = x.enemy;
        const name = data.polities[e.polityId] ? tr(data.polities[e.polityId]!) : e.polityId;
        return (
          <>
            <strong className="font-semibold">{name}</strong> — {t("enemy")} {join(e.a.map(step), ", ")} {t("andWord")} {join(e.b.map(step), ", ")}.
          </>
        );
      }
    }
  };

  return (
    <aside
      aria-labelledby="compare-intersections"
      className="z-10 m-4 flex flex-col gap-3 rounded-[20px] border border-accent/35 bg-surface/[0.92] p-[22px] lg:absolute lg:top-6 lg:right-6 lg:m-0 lg:max-h-[calc(100%-48px)] lg:w-[380px]"
      data-testid="compare-intersections"
    >
      <h2 id="compare-intersections" className="m-0 text-12 font-medium tracking-[0.18em] text-accent uppercase">
        {t("intersections")}
      </h2>
      <p className="m-0 text-13 text-fg-muted" data-testid="compare-overlap">
        {overlap ? t("overlap", { from: overlap.from, to: overlap.to }) : t("noOverlap", { gap: view.gap })}
      </p>
      {view.intersections.length === 0 ? (
        <p className="m-0 text-15 text-fg-secondary" data-testid="compare-none">
          {t("none")}
        </p>
      ) : (
        <ul className="m-0 flex min-h-0 list-none flex-col gap-3 overflow-y-auto p-0" tabIndex={0} aria-label={t("intersections")}>
          {view.intersections.map((x) => (
            <li key={x.id} className="flex items-start gap-3" data-testid={`compare-${x.kind}`}>
              <span aria-hidden className={cx("mt-[7px] size-2.5 flex-none rounded-full", x.kind === "enemy" ? "bg-negative" : "bg-accent")} />
              <span className="text-15 leading-normal text-fg">{item(x)}</span>
            </li>
          ))}
        </ul>
      )}
    </aside>
  );
}

/** What the map draws: both routes, their steps, rings where the stories cross and a few names. */
function mapInput(
  a: CompareOwner,
  b: CompareOwner,
  view: PairView,
  data: CompareData,
  tr: (x: LocalizedText) => string,
  text: { place: string; meeting: (year: number) => string },
): { lanes: Parameters<typeof CompareMap>[0]["lanes"]; rings: LayoutRing[]; labels: LayoutLabel[] } {
  const short = (s: string) => s.replace(/\s*\(.*\)\s*$/, "").split(":")[0]!.trim();
  const lane = (o: CompareOwner, marks: Record<string, unknown>, color: string) => ({
    path: o.path,
    color,
    points: o.events.map((e) => ({ key: e.key, at: [e.lng, e.lat] as [number, number], big: !!marks[e.stepId] || e.icon === "coronation" })),
  });
  const rings: LayoutRing[] = [];
  const ringed = new Set<string>();
  for (const x of view.intersections) {
    if (x.kind === "place") {
      const p = data.places[x.place.placeId];
      if (!p || ringed.has(x.place.placeId)) continue;
      ringed.add(x.place.placeId);
      rings.push({ key: `place:${x.place.placeId}`, at: [p.lng, p.lat], label: tr(p.name), sub: text.place });
    } else if (x.kind === "meeting" && x.meeting.reasons.includes("place")) {
      const id = x.meeting.placeId ?? `${x.a.lng},${x.a.lat}`;
      if (ringed.has(id)) continue;
      ringed.add(id);
      const name = x.meeting.placeId && data.places[x.meeting.placeId] ? tr(data.places[x.meeting.placeId]!.name) : short(tr(x.a.placeName ?? x.a.title));
      rings.push({ key: `meeting:${id}`, at: [x.a.lng, x.a.lat], label: name, sub: text.meeting(x.meeting.year) });
    }
  }
  // Names: where each story starts, the battles against a common enemy.
  const labels: LayoutLabel[] = [];
  // A catalogue place goes by its own name ("Otluqbeli" for the battle on the Euphrates nearby).
  const label = (e: LaneEvent, priority: number) => {
    const name = e.placeId && data.places[e.placeId] ? tr(data.places[e.placeId]!.name) : e.placeName ? short(tr(e.placeName)) : null;
    if (name) labels.push({ key: `${e.key}:label`, at: [e.lng, e.lat], text: name, priority });
  };
  for (const x of view.intersections) if (x.kind === "enemy") [...x.enemy.a, ...x.enemy.b].forEach((e) => label(e, 2));
  for (const o of [a, b]) if (o.events[0]) label(o.events[0], 1);
  return { lanes: [lane(a, view.marks.a, view.colors.a.map), lane(b, view.marks.b, view.colors.b.map)], rings, labels };
}
