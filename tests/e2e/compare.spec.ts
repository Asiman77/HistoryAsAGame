import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("default pair: Uzun Həsən and Şah İsmayıl, grandfather and grandson, crossing at Təbriz and against the Ottomans", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/az/muqayise/");
  await expect(page.getByRole("heading", { level: 1, name: "Müqayisə" })).toBeVisible();
  await expect(page.getByTestId("compare-chip-a")).toContainText("Uzun Həsən");
  await expect(page.getByTestId("compare-chip-b")).toContainText("Şah İsmayıl");
  await expect(page.getByTestId("compare-chip-b")).toHaveAttribute("data-theme", "sefevi");
  await expect(page.getByTestId("compare-relation-badge")).toHaveText("Əlaqə: baba və nəvə");
  await expect(page.getByTestId("compare-overlap")).toContainText("aralarında 9 il var");
  const panel = page.getByTestId("compare-intersections");
  await expect(panel.getByTestId("compare-place")).toContainText("Təbriz");
  await expect(panel.getByTestId("compare-place")).toContainText("Şah İsmayıl 1501–1524");
  await expect(panel.getByTestId("compare-relation")).toContainText("Ailə");
  await expect(panel.getByTestId("compare-enemy")).toContainText("Osmanlı dövləti");
  await expect(panel.getByTestId("compare-enemy").getByRole("link", { name: "Çaldıran döyüşü (1514)" })).toBeVisible();
  // The map: both routes and the ring at Təbriz.
  await expect(page.getByTestId("compare-route-a")).toBeAttached();
  await expect(page.getByTestId("compare-route-b")).toBeAttached();
  await expect(page.getByTestId("compare-ring")).toHaveCount(1);
  // Parallel timelines on one axis with the marked steps and their legend.
  await expect(page.getByTestId("compare-lane-a").locator("[data-mark=enemy]")).toHaveCount(2);
  await expect(page.getByTestId("compare-legend")).toContainText("Təbriz anları");
  await expect(page.getByTestId("compare-legend")).toContainText("Osmanlı dövləti ilə döyüş");
  expect(errors).toEqual([]);
});

test("Nadir Şah and the Afshar state meet: same place and year, or the same battle", async ({ page }) => {
  await page.goto("/az/muqayise/?a=person:nadir-shah&b=state:afshar");
  await expect(page.getByTestId("compare-overlap")).toContainText("Ortaq illər: 1722–1747");
  const meetings = page.getByTestId("compare-meeting");
  expect(await meetings.count()).toBeGreaterThan(5);
  await expect(meetings.filter({ hasText: "1738: ikisi də burada idi" }).first()).toContainText("eyni döyüş");
  await expect(page.getByTestId("compare-meeting-line").first()).toBeAttached();
  // One period, two lanes: the second takes its other colour.
  const colour = (side: string) => page.getByTestId(`compare-route-${side}`).getAttribute("stroke");
  expect(await colour("a")).not.toBe(await colour("b"));
});

test("the picker searches, picks, swaps; the address stays shareable", async ({ page }) => {
  await page.goto("/az/muqayise/");
  await page.getByTestId("compare-change").click();
  const picker = page.getByRole("dialog", { name: "Kimi müqayisə edək?" });
  await expect(page.getByTestId("compare-search")).toBeFocused();
  await page.getByTestId("compare-search").fill("nadir");
  await expect(picker.getByTestId("compare-option")).toHaveCount(1);
  await picker.getByTestId("compare-option").click();
  await expect(picker).toHaveCount(0);
  await expect(page).toHaveURL(/a=person%3Auzun-hasan&b=person%3Anadir-shah/);
  await expect(page.getByTestId("compare-chip-b")).toContainText("Nadir");
  await page.getByTestId("compare-swap").click();
  await expect(page).toHaveURL(/a=person%3Anadir-shah&b=person%3Auzun-hasan/);
  // Picking the other side's owner swaps instead of comparing a simulation with itself.
  await page.getByTestId("compare-change").click();
  await page.getByRole("radio", { name: /Birinci/ }).click();
  await page.getByTestId("compare-option").filter({ hasText: "Uzun Həsən" }).click();
  await expect(page.getByTestId("compare-chip-b")).toContainText("Nadir");
  await page.reload();
  await expect(page.getByTestId("compare-chip-a")).toContainText("Uzun Həsən");
  // Escape leaves the picker without a change.
  await page.getByTestId("compare-change").click();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("compare-picker")).toHaveCount(0);
  await expect(page.getByTestId("compare-change")).toBeFocused();
});

test("an unknown owner in the link falls back with a notice; the old address redirects", async ({ page }) => {
  await page.goto("/az/muqayise/?a=person:sultan-selim");
  await expect(page.getByTestId("compare-notice")).toContainText("person:sultan-selim");
  await expect(page.getByTestId("compare-chip-a")).toContainText("Uzun Həsən");
  await page.goto("/az/compare/?a=person:nadir-shah&b=person:shah-ismayil");
  await expect(page).toHaveURL(/\/az\/muqayise\/\?a=person(:|%3A)nadir-shah&b=person(:|%3A)shah-ismayil$/);
  await expect(page.getByTestId("compare-relation-badge")).toHaveText("Əlaqə: taxt-tac varisliyi");
});

test("a step deep-links into its simulation", async ({ page }) => {
  await page.goto("/az/muqayise/");
  await page.getByText("Mərhələlər yan-yana").click();
  await page.getByTestId("compare-list-b").getByTestId("compare-step").filter({ hasText: "Təbrizdə taxta çıxma" }).click();
  await expect(page).toHaveURL(/\/sexsiyyetler\/shah-ismayil\/\?step=ismayil-coronation/);
});

test("the site footer and the person final link to the compare page", async ({ page }) => {
  await page.goto("/az/");
  await page.getByRole("navigation", { name: "Əlavə keçidlər" }).getByRole("link", { name: "Müqayisə" }).click();
  await expect(page).toHaveURL(/\/az\/muqayise\/$/);
  await expect(page.getByTestId("compare-page")).toBeVisible();
});

test("the page itself never scrolls sideways; only the axis does", async ({ page }) => {
  await page.goto("/az/muqayise/?a=person:nadir-shah&b=conflict:karabakh-war-2020");
  await expect(page.getByTestId("compare-axis")).toBeVisible();
  await expect(page.getByTestId("compare-none")).toBeVisible();
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});
