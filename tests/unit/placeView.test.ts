import { describe, expect, it } from "vitest";
import { redirectTarget } from "@/components/RootRedirect";
import { FileSystemRepository } from "@/data/fileSystemRepository";
import { buildPlaceView } from "@/features/places/view";

const repo = new FileSystemRepository();
const labels = { capitalOf: "{name} paytaxtı" };

describe("place page (phase 10)", () => {
  it("Təbriz: steps of every simulation and the polities whose capital it was, in one chronological line", async () => {
    const v = (await buildPlaceView(repo, "tebriz", "az", labels))!;
    expect(v).toMatchObject({ name: "Təbriz", modern: "Təbriz (İran)", type: "city", firstYear: 1440 });
    const years = v.items.map((i) => i.year);
    expect(years).toEqual([...years].sort((a, b) => a - b));
    // Capitals come from the drawn maps, with the polity's name in the genitive.
    const capitals = v.items.filter((i) => i.kind === "capital");
    expect(capitals.map((c) => [c.when, c.title])).toEqual([
      ["1440–1467", "Qaraqoyunlunun paytaxtı"],
      ["1472–1500", "Ağqoyunlunun paytaxtı"],
      ["1501–1550", "Səfəvi dövlətinin paytaxtı"],
    ]);
    expect(v.stats).toEqual({ steps: 7, capitals: 3 });
    // Steps deep-link into their simulation; the coronation is the key moment.
    const coronation = v.items.find((i) => i.title === "Təbrizdə taxta çıxma")!;
    expect(coronation).toMatchObject({ kind: "person", subject: "Şah İsmayıl", when: "~1501", href: "/sexsiyyetler/shah-ismayil/?step=ismayil-coronation", major: true, themeId: "sefevi" });
    expect(v.items.filter((i) => i.major)).toHaveLength(1);
    // The membership strip keeps the gaps where no map says anything.
    expect(v.membership.some((s) => s.kind === "gap")).toBe(true);
  });

  it("Şuşa: the state step, the announced chapters and the commemorated war day as a battle", async () => {
    const v = (await buildPlaceView(repo, "shusha", "az", labels))!;
    expect(v.items.map((i) => [i.year, i.kind])).toEqual([
      [1748, "state"],
      [1752, "upcoming"],
      [1822, "upcoming"],
      [2020, "battle"],
    ]);
    expect(v.items[1]).toMatchObject({ subject: "Qarabağ xanlığı", href: null });
    expect(v.items[3]).toMatchObject({ subject: "Şuşa əməliyyatı", whenDetail: "8 noyabr", major: true, href: "/doyusler/karabakh-war-2020/gun/?day=2020-11-08", themeId: "muasir-zefer" });
    expect(v.themeId).toBe("efshar");
    expect(v.stats.capitals).toBe(0);
  });

  it("a place without steps still has a page, with names and who held it", async () => {
    const v = (await buildPlaceView(repo, "mardin", "az", labels))!;
    expect(v.items).toEqual([]);
    expect(v.stats.steps).toBe(0);
    expect(v.membership.length).toBeGreaterThan(0);
    expect(await buildPlaceView(repo, "nowhere", "az", labels)).toBeNull();
  });

  it("the old address goes to the new page", () => {
    expect(redirectTarget("/az/mekanlar/tebriz/", "", {})).toBe("/az/mekanlar/tebriz/");
  });
});
