import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("Təbriz: hero with names and counts, then steps and capitals in one timeline", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/az/mekanlar/tebriz/");
  await expect(page.getByRole("heading", { level: 1, name: "Təbriz" })).toBeVisible();
  await expect(page.getByTestId("place-modern")).toHaveText("Bu gün: Təbriz (İran)");
  const stats = page.getByTestId("place-stats");
  await expect(stats).toContainText("Hadisələr7");
  await expect(stats).toContainText("Paytaxt olduğu dövlətlər3");
  const items = page.getByTestId("place-item");
  await expect(items.and(page.locator("[data-kind=capital]"))).toHaveCount(3);
  await expect(items.filter({ hasText: "Səfəvi dövlətinin paytaxtı" })).toHaveAttribute("data-theme", "sefevi");
  // The key moment carries the simulation button.
  await expect(items.filter({ hasText: "Təbrizdə taxta çıxma" }).getByRole("link", { name: /Simulyasiyaya keç/ })).toBeVisible();
  await expect(page.getByTestId("place-more")).toContainText("avtomatik görünəcək");
  expect(errors).toEqual([]);
});

test("Şuşa: who held it, steps from every category and the coming chapters", async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto("/az/mekanlar/shusha/");
  await expect(page.getByRole("heading", { level: 1, name: "Şuşa" })).toBeVisible();
  const membership = page.getByTestId("membership");
  await expect(membership.locator("[data-polity=karabakh-kh]").first()).toBeVisible();
  await expect(membership).toContainText("Bu dövr üçün məzmun hazırlanır");
  const items = page.getByTestId("place-item");
  await expect(items.filter({ hasText: "Şuşa azad olundu" })).toContainText("Döyüş · Şuşa əməliyyatı");
  await expect(items.and(page.locator("[data-kind=state]"))).toHaveCount(1);
  await expect(items.and(page.locator("[data-kind=upcoming]")).first()).toContainText("Simulyasiya tezliklə");
  expect(errors).toEqual([]);
});

test("scrolling the timeline moves the page from century to century", async ({ page }) => {
  await page.goto("/az/mekanlar/shusha/");
  const theme = () => page.evaluate(() => document.documentElement.getAttribute("data-theme"));
  await expect.poll(theme).toBe("efshar");
  // Scroll to the end: the last (2020) item wins even if it never reaches the middle.
  await page.mouse.wheel(0, 20000);
  await expect.poll(theme).toBe("muasir-zefer");
});

test("a timeline item deep-links into the simulation step, the way back goes to the time map", async ({ page }) => {
  await page.goto("/az/mekanlar/tebriz/");
  await expect(page.getByRole("link", { name: "Xəritəyə qayıt" })).toHaveAttribute("href", "/az/zaman/?year=1440");
  await page.getByTestId("place-item").filter({ hasText: "Təbrizdə taxta çıxma" }).getByRole("link").click();
  await expect(page).toHaveURL(/\/sexsiyyetler\/shah-ismayil\/\?step=ismayil-coronation/);
});

test("the city card in the simulation opens the place page; the old address redirects", async ({ page }) => {
  await page.goto("/az/sexsiyyetler/shah-ismayil/?step=ismayil-coronation");
  await page.getByTestId("place-link").click();
  await page.getByTestId("place-history-link").click();
  await expect(page).toHaveURL(/\/az\/mekanlar\/tebriz\/$/);
  await expect(page.getByTestId("place-page")).toBeVisible();
  await page.goto("/az/places/erdebil/");
  await expect(page).toHaveURL(/\/az\/mekanlar\/erdebil\/$/);
  await expect(page.getByRole("heading", { level: 1, name: "Ərdəbil" })).toBeVisible();
});
