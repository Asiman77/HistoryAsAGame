import { beforeAll, describe, expect, it } from "vitest";
import { redirectTarget } from "@/components/RootRedirect";
import { FileSystemRepository } from "@/data/fileSystemRepository";
import { buildConflictShell, type ConflictShell } from "@/features/conflicts/shell";
import { keyDays } from "@/features/conflicts/war";

const repo = new FileSystemRepository();
const labels = { back: "Girişə qayıt", final: "Zəfər və xatirə" };

describe("the war in the shell (phase 9)", () => {
  let built: ConflictShell;
  let shell: ConflictShell["shell"];
  beforeAll(async () => {
    built = (await buildConflictShell(repo, "karabakh-war-2020", "az", labels))!;
    shell = built.shell;
  });
  const step = (id: string) => shell.steps.find((s) => s.id === id)!;

  it("is a day view with ?day= in the address, back to the intro and on to the final", async () => {
    expect(shell).toMatchObject({
      key: "conflict:karabakh-war-2020",
      kind: "conflict",
      title: "Şanlı Zəfər tariximiz",
      subtitle: "44 günlük Vətən müharibəsi",
      stepParam: "day",
      back: { href: "/doyusler/karabakh-war-2020/" },
      final: { href: "/doyusler/karabakh-war-2020/final/" },
    });
    expect(shell.steps).toHaveLength(29);
    expect(shell.steps.every((s) => s.template === "liberation")).toBe(true);
    expect(await buildConflictShell(repo, "no-such-war", "az", labels)).toBeNull();
  });

  it("counts the days of the war in Azerbaijani ordinals, and dates the days after it", () => {
    expect(step("2020-10-20").war!.counter).toEqual({ eyebrow: "Müharibənin", value: "24-cü günü", date: "20 oktyabr 2020" });
    expect(step("2020-11-08").war!.counter.value).toBe("43-cü günü");
    expect(step("2020-10-05").war!.counter.value).toBe("9-cu günü");
    expect(step("2020-11-10").war!.counter).toEqual({ eyebrow: "Bəyanat", value: "10 noyabr", date: "2020" });
  });

  it("takes the culmination from the war's Victory Day, not from code", () => {
    expect(built.culminationId).toBe("2020-11-08");
    expect(shell.steps.filter((s) => s.war!.culmination).map((s) => s.id)).toEqual(["2020-11-08"]);
  });

  it("lists the day's settlements by district, counts them once and keeps the total growing", () => {
    const zangilan = step("2020-10-20").war!;
    expect(zangilan.liberated.length).toBeGreaterThan(0);
    expect(zangilan.liberatedNew).toBeLessThanOrEqual(zangilan.liberated.flatMap((d) => d.places).length);
    const totals = shell.steps.map((s) => s.war!.liberatedTotal);
    for (let i = 1; i < totals.length; i++) expect(totals[i]!).toBeGreaterThanOrEqual(totals[i - 1]!);
    expect(step("2020-11-09").war!.extra).toContain("48 kənd");
    expect(step("2020-10-04").war!.statement?.url).toMatch(/^https:/);
    expect(step("2020-11-08").war!.commanders.map((c) => c.id)).toEqual(["ilham-aliyev", "hikmat-mirzayev"]);
  });

  it("has a liberation layer of located settlements, the day's own ones in a wave from its place", () => {
    const { liberation } = shell;
    expect(liberation!.settlements.length).toBe(built.sim.settlements.filter((s) => s.lat !== undefined && built.sim.liberatedAt[s.id] !== undefined).length);
    const day = liberation!.settlements.filter((s) => s.at === step("2020-10-20").war!.order);
    expect(Math.min(...day.map((s) => s.wave))).toBe(0);
    expect(Math.max(...day.map((s) => s.wave))).toBe(1);
  });

  it("puts the first day, the victories and the statement on the intro's line", () => {
    const days = keyDays(shell.steps);
    expect(days.map((d) => d.date)).toEqual(["27.09", "03.10", "04.10", "09.10", "17.10", "20.10", "22.10", "25.10", "08.11", "10.11"]);
    expect(days.filter((d) => d.culmination).map((d) => d.place)).toEqual(["Şuşa"]);
    expect(days[0]!.place).toBe("Cəbhə xətti");
  });

  it("keeps the memorial to the decree's heroes and the war's day of remembrance", () => {
    const { memorial } = built;
    expect(memorial.heroes).toHaveLength(82);
    expect(memorial.heroes.filter((h) => h.posthumous)).toHaveLength(34);
    expect(memorial.remembrance?.title).toBe("Anım Günü");
    expect(memorial.remembrance?.sources.length).toBeGreaterThan(0);
  });
});

/** FRONTEND_SPEC §6.6 rules, checked on the data the war screens show. */
describe("war rules (§6.6)", () => {
  let built: ConflictShell;
  beforeAll(async () => {
    built = (await buildConflictShell(repo, "karabakh-war-2020", "az", labels))!;
  });

  it("every day cites a source", () => {
    for (const s of built.shell.steps) expect(s.sources.length, s.id).toBeGreaterThan(0);
  });

  it("no picture of a real person is generated: heroes have official photos with permission or none, days have no portraits", () => {
    for (const h of built.sim.heroes) if (h.photo) expect(h.photo.permissionNote.length, h.id).toBeGreaterThan(0);
    expect(built.memorial.heroes.every((h) => h.photo === null || !/ai|generated/i.test(h.photo.credit))).toBe(true);
    expect(built.shell.steps.every((s) => s.portrait === null)).toBe(true);
  });

  it("a hero is named on a day only when an official source dates it", () => {
    const dated = new Set(built.sim.steps.flatMap((s) => s.day.fallenHeroes ?? []));
    for (const s of built.shell.steps) for (const f of s.war!.fallen) expect(dated.has(f.id)).toBe(true);
  });
});

describe("old war addresses", () => {
  const step = { to: "/az/doyusler/karabakh-war-2020/gun/", param: "day" };
  it("go to the intro, or with a day to the day view under ?day=", () => {
    expect(redirectTarget("/az/doyusler/karabakh-war-2020/", "", { step })).toBe("/az/doyusler/karabakh-war-2020/");
    expect(redirectTarget("/az/doyusler/karabakh-war-2020/", "?step=2020-11-08", { step })).toBe("/az/doyusler/karabakh-war-2020/gun/?day=2020-11-08");
    expect(redirectTarget("/az/dovletler/afshar/", "?step=1739-india", { keepQuery: true })).toBe("/az/dovletler/afshar/?step=1739-india");
  });
});
