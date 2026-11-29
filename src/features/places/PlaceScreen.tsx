"use client";

import { ArrowLeft, ArrowRight } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { ClaimBadge } from "@/components/claims/ClaimBadge";
import { Container } from "@/components/layout/Container";
import { Eyebrow } from "@/components/ui/Eyebrow";
import { Stat } from "@/components/ui/Stat";
import { Link } from "@/i18n/navigation";
import { cx } from "@/lib/cx";
import { ROUTES } from "@/lib/routes";
import { usePeriodTheme } from "@/stores/theme";
import { PlaceSilhouette } from "./PlaceSilhouette";
import type { PlaceItem, PlaceView } from "./view";

/**
 * Place page (§6.7, artboard "Məkan səhifəsi — Təbriz"): a hero with the
 * place's skyline, names, description and counts, then one vertical timeline
 * of everything that happened there. Every item wears its own period's
 * colours, and the page's theme follows the item crossing the middle of the
 * screen, so scrolling moves from century to century.
 */
export function PlaceScreen({ view }: { view: PlaceView }) {
  const t = useTranslations("pages.place");
  const [active, setActive] = useState(view.themeId);
  usePeriodTheme(active);
  const list = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const items = list.current?.querySelectorAll<HTMLElement>("[data-item-theme]");
    if (!items?.length) return;
    const io = new IntersectionObserver(
      (entries) => {
        const id = entries.filter((x) => x.isIntersecting).at(-1)?.target.getAttribute("data-item-theme");
        if (id) setActive(id);
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    items.forEach((el) => io.observe(el));
    // The last items may never reach the middle of the screen: at the bottom of the page the last one wins.
    const onScroll = () => {
      if (window.innerHeight + window.scrollY < document.documentElement.scrollHeight - 4) return;
      const id = items[items.length - 1]?.getAttribute("data-item-theme");
      if (id) setActive(id);
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      io.disconnect();
      window.removeEventListener("scroll", onScroll);
    };
  }, []);

  return (
    <div data-testid="place-page">
      <section
        className="relative overflow-hidden pt-7 pb-14"
        style={{
          background:
            "linear-gradient(180deg, color-mix(in oklab, var(--bg-base) 20%, transparent) 0%, var(--bg-base) 100%), radial-gradient(ellipse 60% 80% at 75% 30%, color-mix(in oklab, var(--secondary-2) 25%, transparent), transparent 70%), var(--bg-raised)",
        }}
      >
        <PlaceSilhouette type={view.type} className="absolute inset-x-0 bottom-0 h-[220px] w-full opacity-55 [mask-image:linear-gradient(to_bottom,black_40%,transparent_92%)] md:h-[360px]" />
        <Container className="relative flex flex-col gap-10 md:gap-[60px]">
          <Link href={`${ROUTES.timeline}?year=${view.firstYear}`} className="inline-flex min-h-11 items-center gap-2 self-start text-14 text-fg-secondary hover:text-accent">
            <ArrowLeft size={18} aria-hidden />
            {t("backToMap")}
          </Link>
          <div className="flex flex-wrap items-end justify-between gap-8">
            <div className="flex max-w-[640px] flex-col gap-3.5">
              <Eyebrow as="span" className="text-tint">
                {t("eyebrow", { type: t(`types.${view.type}`) })}
              </Eyebrow>
              <h1 className="m-0 font-heading text-60 leading-none font-medium text-fg sm:text-76 lg:text-88">{view.name}</h1>
              {view.modern ? (
                <p className="m-0 text-15 text-fg-secondary" data-testid="place-modern">
                  {t("modern", { name: view.modern })}
                </p>
              ) : null}
              <p className="m-0 text-19 leading-relaxed text-fg-secondary">{view.description}</p>
              {view.sources.length ? (
                <p className="m-0 text-13 text-fg-muted">
                  {t("sources")}:{" "}
                  {view.sources.map((s, i) => (
                    <span key={s.title}>
                      {i > 0 ? "; " : null}
                      {s.url ? (
                        <a href={s.url} target="_blank" rel="noreferrer" className="underline decoration-dotted underline-offset-2 hover:text-accent">
                          {s.title}
                        </a>
                      ) : (
                        s.title
                      )}
                    </span>
                  ))}
                </p>
              ) : null}
            </div>
            <div className="flex flex-wrap gap-3" data-testid="place-stats">
              <Stat label={t("stats.steps")} value={view.stats.steps} className="bg-surface/70" />
              {view.stats.capitals > 0 ? <Stat label={t("stats.capitals")} value={view.stats.capitals} className="bg-surface/70" /> : null}
            </div>
          </div>
        </Container>
      </section>

      <section aria-labelledby="place-timeline-title" className="mx-auto max-w-[1000px] px-4 pt-10 pb-16 sm:px-5 md:px-10">
        <h2 id="place-timeline-title" className="sr-only">
          {t("timeline")}
        </h2>
        <ol ref={list} className="relative m-0 flex list-none flex-col gap-[22px] p-0" data-testid="place-timeline">
          {view.items.map((item) => (
            <TimelineItem key={item.id} item={item} />
          ))}
          <li className="relative grid grid-cols-[28px_minmax(0,1fr)] items-start md:grid-cols-[112px_40px_minmax(0,1fr)]" data-testid="place-more">
            <span aria-hidden className="hidden pt-[18px] font-heading text-19 text-fg-muted md:block">
              …
            </span>
            <span aria-hidden className="mt-[22px] ml-1.5 size-4 rounded-full border-2 border-line-strong bg-surface md:ml-3" />
            <p className="m-0 rounded-[18px] border border-dashed border-line px-5 py-[18px] text-15 text-fg-muted">{view.items.length ? t("more") : t("empty")}</p>
          </li>
        </ol>
      </section>

      {view.membership.length ? (
        <section aria-labelledby="place-membership-title" className="mx-auto max-w-[1000px] px-4 pb-24 sm:px-5 md:px-10">
          <h2 id="place-membership-title" className="m-0 font-heading text-26 font-medium text-fg">
            {t("membership")}
          </h2>
          <p className="mt-1 mb-4 text-13 text-fg-muted">{t("membershipNote")}</p>
          <ol className="m-0 flex list-none flex-wrap gap-2 p-0" data-testid="membership">
            {view.membership.map((s) =>
              s.kind === "gap" ? (
                <li key={`gap-${s.from}`} className="rounded-button border border-dashed border-line px-3 py-1.5 text-13 text-fg-muted">
                  {s.from}–{s.to}: {t("gap")}
                </li>
              ) : (
                <li key={`${s.polityId}-${s.from}`} className="flex items-center gap-2 rounded-button border border-line bg-surface-raised/60 px-3 py-1.5 text-14" data-polity={s.polityId}>
                  {/* The polity's own colour from the map data. */}
                  <span aria-hidden className="size-3 rounded-full border border-fg/30" style={{ background: s.color }} />
                  <span className="text-fg-muted tabular-nums">{s.from === s.to ? s.from : `${s.from}–${s.to}`}</span>
                  <span className="font-medium text-fg">{s.name}</span>
                  {s.capital ? <span className="rounded-sm bg-accent/15 px-1.5 text-12 font-semibold text-accent uppercase">{t("capital")}</span> : null}
                  {s.vassalOf ? <span className="text-13 text-fg-muted">({t("vassal", { name: s.vassalOf })})</span> : null}
                </li>
              ),
            )}
          </ol>
        </section>
      ) : null}
    </div>
  );
}

function TimelineItem({ item }: { item: PlaceItem }) {
  const t = useTranslations("pages.place");
  const titleId = `place-item-${item.id.replace(/[^a-z0-9-]/gi, "-")}`;
  const action =
    item.kind === "upcoming" ? null : item.kind === "capital" ? "state" : item.major ? "simulation" : item.kind === "war" || item.kind === "battle" ? "day" : "step";
  return (
    <li
      data-theme={item.themeId}
      data-item-theme={item.themeId}
      data-kind={item.kind}
      className="relative grid grid-cols-[28px_minmax(0,1fr)] items-start text-fg md:grid-cols-[112px_40px_minmax(0,1fr)]"
      data-testid="place-item"
    >
      {/* The line down to the next item, in this item's period colour. */}
      <span aria-hidden className={cx("absolute -bottom-[44px] left-[13px] w-0.5 bg-secondary md:left-[131px]", item.major ? "top-[42px]" : "top-[38px]")} />
      <span className={cx("hidden flex-col pt-[18px] font-heading leading-tight md:flex", item.major ? "text-26 text-tint" : "text-19 text-tint")}>
        {item.when}
        {item.whenDetail ? <span className="font-ui text-13 text-fg-muted">{item.whenDetail}</span> : null}
      </span>
      <span
        aria-hidden
        className={cx(
          "rounded-full",
          item.kind === "upcoming"
            ? "mt-[22px] ml-1.5 size-4 border-2 border-secondary bg-surface md:ml-3"
            : item.major
              ? "mt-5 ml-[3px] size-[22px] border-4 border-surface bg-accent shadow-[0_0_0_2px_var(--accent)] md:ml-[9px]"
              : "mt-[22px] ml-1.5 size-4 border-[3px] border-surface bg-secondary md:ml-3",
        )}
      />
      <div
        className={cx(
          "flex flex-wrap items-center justify-between gap-4 rounded-[18px] border",
          item.kind === "upcoming" ? "border-dashed border-tint/40 px-5 py-[18px]" : item.major ? "border-accent/50 px-6 py-[22px]" : "border-tint/30 px-5 py-[18px] md:px-[22px]",
        )}
        style={
          item.kind === "upcoming"
            ? undefined
            : { background: `linear-gradient(120deg, color-mix(in oklab, var(--secondary) ${item.major ? 55 : 40}%, transparent), color-mix(in oklab, var(--bg-raised) 90%, transparent))` }
        }
      >
        <div className="flex min-w-0 flex-col gap-2">
          <span className="text-13 text-tint md:hidden">
            {item.when}
            {item.whenDetail ? ` · ${item.whenDetail}` : null}
          </span>
          <span className="flex flex-wrap items-center gap-2 text-12 font-medium tracking-[0.12em] text-tint uppercase">
            {t(`kinds.${item.kind}`)}
            {item.subject ? ` · ${item.subject}` : null}
            {item.claimType !== "fact" ? <ClaimBadge type={item.claimType} explain={false} className="tracking-normal normal-case" /> : null}
          </span>
          <h3 id={titleId} className={cx("m-0 font-heading font-medium text-fg", item.major ? "text-26" : "text-22")}>
            {item.title}
          </h3>
        </div>
        {item.kind === "upcoming" ? (
          <span className="text-13 text-fg-muted">{t("soon")}</span>
        ) : item.href && action ? (
          <Link
            href={item.href}
            aria-describedby={titleId}
            className={cx(
              "inline-flex min-h-11 shrink-0 items-center gap-1.5 text-14 font-semibold",
              action === "simulation" ? "rounded-full bg-accent px-[18px] text-accent-ink hover:bg-accent-hover" : "text-accent hover:text-accent-hover",
            )}
          >
            {t(`actions.${action}`)}
            <ArrowRight size={16} aria-hidden />
          </Link>
        ) : null}
      </div>
    </li>
  );
}
