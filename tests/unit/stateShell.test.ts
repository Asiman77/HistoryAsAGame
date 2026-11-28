import { beforeAll, describe, expect, it } from "vitest";
import { FileSystemRepository } from "@/data/fileSystemRepository";
import { bearing } from "@/features/map-gl/focus";
import { buildStateShell, type StateShell } from "@/features/states/shell";

const repo = new FileSystemRepository();
const labels = { back: "Dövlətlər", final: "İrs və nəticə", kind: "Dövlət simulyasiyası" };

describe("state simulation in the shell (phase 8)", () => {
  let built: StateShell;
  let shell: StateShell["shell"];
  beforeAll(async () => {
    built = (await buildStateShell(repo, "afshar", "az", labels))!;
    shell = built.shell;
  });
  const step = (id: string) => shell.steps.find((s) => s.id === id)!;

  it("is a state shell with its own final and the subtitle of the artboard", async () => {
    expect(shell).toMatchObject({ key: "state:afshar", kind: "state", subtitle: "Dövlət simulyasiyası · 1736–1796", back: { href: "/dovletler/" }, final: { href: "/dovletler/afshar/final/" } });
    expect(shell.steps).toHaveLength(15);
    expect(shell.steps.every((s) => s.template === "territory")).toBe(true);
    expect(await buildStateShell(repo, "no-such-state", "az", labels)).toBeNull();
  });

  it("outlines the polity each stage is about and names its capital", () => {
    expect(step("1722-isfahan").focusPolityId).toBe("safavid");
    expect(step("1736-mughan").focusPolityId).toBe("afsharid");
    expect(step("1736-mughan").capital).toMatchObject({ id: "meshed", name: "Məşhəd" });
    expect(step("1748-khanates").capital).toBeNull();
  });

  it("shows only the facts the data gives, and names stages by their mood", () => {
    const facts = Object.fromEntries(step("1736-mughan").facts!.map((f) => [f.key, f.value]));
    expect(facts.ruler).toContain("Nadir");
    expect(facts.capital).toBe("Məşhəd");
    expect(facts.religion).toBeTruthy();
    expect(facts.area).toBeUndefined();
    expect(step("1748-fragmentation").kind).toBe("Tənəzzül");
    expect(step("1722-isfahan").events).toHaveLength(4);
  });

  it("draws campaign arrows from the routes of the battles and marches the stages link to", () => {
    expect(step("1739-india").campaigns!.map((c) => c.label)).toEqual(["Karnal döyüşü · 1739"]);
    expect(step("1739-india").campaigns![0]!.route.length).toBeGreaterThan(1);
    // A coronation is not a campaign, even when the person travelled to it.
    expect(step("1736-mughan").campaigns).toEqual([]);
  });

  it("puts the rulers of the state's dynasties on a strip over the years of the story", () => {
    const { dynasty } = shell;
    expect(dynasty).toMatchObject({ from: 1722, to: 1796 });
    const nadir = dynasty!.reigns.find((r) => r.name.startsWith("Nadir"))!;
    expect(nadir.polityId).toBe("afsharid");
    expect(nadir.from).toBe(1736);
    for (const r of dynasty!.reigns) expect(r.from >= 1722 && r.to <= 1796 && r.from <= r.to).toBe(true);
    expect(built.rulers).toContainEqual(expect.objectContaining({ href: "/sexsiyyetler/nadir-shah/" }));
    expect(built.deck.length).toBeGreaterThan(0);
  });
});

describe("campaign arrow heads", () => {
  it("point along the last leg of the route", () => {
    expect(bearing([0, 0], [0, 10])).toBeCloseTo(0);
    expect(bearing([0, 0], [10, 0])).toBeCloseTo(90);
    expect(bearing([0, 0], [-10, 0])).toBeCloseTo(270);
  });
});
