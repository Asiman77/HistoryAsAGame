import { expect, test } from "@playwright/test";
import { collectErrors } from "./helpers";

test.beforeEach(async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
});

test("the site menu opens each collection and the logo returns home", async ({ page, viewport }) => {
  const errors = collectErrors(page);
  await page.goto("/az/");
  const narrow = (viewport?.width ?? 0) < 1024;
  for (const [link, url, heading] of [
    ["Şəxsiyyətlər", "/az/sexsiyyetler/", "Tarixi şəxsiyyətlər"],
    ["Döyüşlər", "/az/doyusler/", "Döyüşlər və müharibələr"],
    ["Dövlətlər", "/az/dovletler/", "Dövlətlər"],
  ] as const) {
    if (narrow) await page.getByRole("button", { name: "Menyunu aç" }).click();
    await page.getByRole("navigation", { name: "Əsas menyu" }).getByRole("link", { name: link, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${url}$`));
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await page.getByTestId("site-header").getByRole("link", { name: "Tarixin İçində" }).click();
    await expect(page).toHaveURL(/\/az\/$/);
  }
  expect(errors).toEqual([]);
});

test("built simulations are listed on their collection pages", async ({ page }) => {
  await page.goto("/az/doyusler/");
  await expect(page.getByTestId("war-card")).toHaveAttribute("href", /\/doyusler\/karabakh-war-2020\/$/);
  await expect(page.getByTestId("war-card")).toContainText("Şanlı Zəfər tariximiz");
  await page.goto("/az/dovletler/");
  await expect(page.getByTestId("state-card")).toContainText("Əfşarlar dövləti");
});

test("legacy list URLs move to the new collections", async ({ page }) => {
  for (const [from, to] of [
    ["/az/persons/", "/az/sexsiyyetler/"],
    ["/az/conflicts/", "/az/doyusler/"],
    ["/az/states/", "/az/dovletler/"],
    ["/az/places/", "/az/mekanlar/"],
  ] as const) {
    await page.goto(from);
    await expect(page).toHaveURL(new RegExp(`${to}$`));
  }
});

test("old person URLs redirect to the new simulation and keep the deep link", async ({ page }) => {
  for (const old of ["/az/person/shah-ismayil/?step=ismayil-chaldiran", "/az/persons/shah-ismayil/?step=ismayil-chaldiran"]) {
    await page.goto(old);
    await expect(page).toHaveURL(/\/az\/sexsiyyetler\/shah-ismayil\/\?step=ismayil-chaldiran/);
    await expect(page.getByTestId("step-content").getByRole("heading", { level: 2 })).toHaveText("Çaldıran döyüşü");
  }
});

test("refs to entities without a simulation are passive", async ({ page }) => {
  await page.goto("/az/sexsiyyetler/shah-ismayil/?step=ismayil-chaldiran");
  const content = page.getByTestId("step-content");
  // Çaldıran döyüşü and Osmanlı dövləti have no simulation yet.
  await expect(content.getByText(/Çaldıran döyüşü/).filter({ hasText: "tezliklə" }).first()).toBeVisible();
  await expect(content.getByRole("link", { name: /Çaldıran döyüşü/ })).toHaveCount(0);
});

test("ruler panel on the simulation map: who rules the clicked state in the step's year", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the map is checked where WebGL runs on the GPU");
  await page.goto("/az/sexsiyyetler/shah-ismayil/?step=ismayil-coronation");
  await expect(page.getByTestId("gl-map")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  const safavid = page.locator('.gl-polity[data-polity="safavid"]');
  await expect(safavid).toHaveCount(1, { timeout: 15_000 });
  await safavid.dispatchEvent("click");
  const panel = page.getByTestId("polity-panel");
  await expect(panel.getByTestId("ruler-name")).toContainText("İsmayıl");
  await expect(panel).toContainText("Bu dövlətin hökmdarı sənsən.");
  // The open simulation does not offer itself again.
  await expect(panel.getByTestId("ruler-live")).toHaveCount(0);
  await panel.getByRole("button", { name: "Hökmdar panelini bağla" }).click();
  await expect(panel).toHaveCount(0);
});

test("states without data say so instead of staying empty", async ({ page }, info) => {
  test.skip(info.project.name !== "desktop", "the map is checked where WebGL runs on the GPU");
  await page.goto("/az/sexsiyyetler/uzun-hasan/?step=uzun-hasan-sara-khatun");
  await expect(page.getByTestId("gl-map")).toHaveAttribute("data-ready", "true", { timeout: 20_000 });
  const trebizond = page.locator('.gl-polity[data-polity="trebizond"]');
  await expect(trebizond).toHaveCount(1, { timeout: 15_000 });
  await trebizond.dispatchEvent("click");
  await expect(page.getByTestId("polity-no-data")).toBeVisible();
});

test("state simulation: Əfşarlar from the Safavid crisis to the end, with facts, dynasty strip and final", async ({ page }, info) => {
  test.slow(); // 15 animated stages
  const errors = collectErrors(page);
  await page.goto("/az/dovletler/");
  await page.getByRole("link", { name: /Əfşarlar dövləti/ }).click();
  await expect(page).toHaveURL(/\/az\/dovletler\/afshar\/$/);
  const shell = page.getByTestId("simulation-shell");
  await expect(shell).toHaveAttribute("data-step", "1722-isfahan");
  await expect(page.getByRole("heading", { level: 2, name: "Səfəvi böhranı: İsfahanın süqutu" })).toBeVisible();
  await expect(page.getByTestId("step-facts")).toContainText("Paytaxt");
  await expect(page.getByTestId("step-events")).toBeVisible();
  // The dynasty strip sits over the stages on the desktop timeline.
  if (info.project.name === "desktop") await expect(page.getByTestId("dynasty-strip")).toBeVisible();
  for (let i = 0; i < 14; i++) await page.getByTestId("step-next").click();
  await expect(shell).toHaveAttribute("data-step", "1796-end");
  await page.getByTestId("step-final").click();
  await expect(page).toHaveURL(/\/az\/dovletler\/afshar\/final\/$/);
  await expect(page.getByTestId("state-final")).toHaveAttribute("data-completed", "true");
  await expect(page.getByTestId("state-final")).toContainText("Nadir");
  expect(errors).toEqual([]);
});

test("Nadir Şah's coronation links to the state simulation and back", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/az/sexsiyyetler/nadir-shah/?step=nadir-mughan");
  await page.getByTestId("step-content").getByRole("link", { name: /Əfşarlar dövləti/ }).click();
  await expect(page).toHaveURL(/\/az\/dovletler\/afshar\/\?step=1736-mughan/);
  await expect(page.getByRole("heading", { level: 2, name: "Muğan qurultayı: Əfşarlar dövləti" })).toBeVisible();
  await page.getByTestId("return-link").click();
  await expect(page).toHaveURL(/\/az\/sexsiyyetler\/nadir-shah\/\?step=nadir-mughan/);
});

test("war section plays its own music: march, the triumph only on the culmination, lament on memorial days and in the memorial", async ({ page }) => {
  const heard = new Set<string>();
  page.on("request", (r) => {
    const m = /music-(march|anthem|lament|triumph).(webm|mp3)/.exec(r.url());
    if (m) heard.add(m[1]!);
  });
  // Audio starts on the first gesture (autoplay rule); Shift is a key the shell ignores.
  const open = async (day: string) => {
    await page.goto(`/az/doyusler/karabakh-war-2020/gun/?day=${day}`);
    await expect(page.getByTestId("step-content")).toHaveAttribute("data-step", day);
    await page.keyboard.press("Shift");
  };
  await open("2020-09-27");
  await expect.poll(() => heard.has("march")).toBe(true);
  await open("2020-10-04");
  await expect.poll(() => heard.has("anthem")).toBe(true);
  expect(heard.has("triumph")).toBe(false);
  await open("2020-11-08");
  await expect.poll(() => heard.has("triumph")).toBe(true);
  await open("2020-10-11-ganja");
  await expect.poll(() => heard.has("lament")).toBe(true);
});

test("war intro: the flag opens, the title appears, a tap skips it; Victory Day, heroes and key days lead in", async ({ page }) => {
  const errors = collectErrors(page);
  // The intro animates only without reduced motion (the other tests reduce it).
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/az/doyusler/karabakh-war-2020/");
  const intro = page.getByTestId("victory-intro");
  await expect(intro).toHaveAttribute("data-phase", "play");
  await page.getByTestId("intro-skip").click();
  await expect(intro).toHaveAttribute("data-phase", "done");
  await expect(page.getByRole("heading", { level: 1, name: "Şanlı Zəfər tariximiz" })).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "muasir-zefer");
  const day = page.getByTestId("victory-day");
  await expect(day.getByRole("heading", { level: 2, name: "Şuşa azad olundu" })).toBeVisible();
  await expect(day).toContainText("Zəfər Günü");
  await expect(day.getByRole("link", { name: /Bu günə keç/ })).toHaveAttribute("href", /\/az\/doyusler\/karabakh-war-2020\/gun\/\?day=2020-11-08$/);
  await expect(page.getByRole("navigation", { name: "Müharibənin əsas günləri" }).getByRole("listitem")).toHaveCount(10);
  await expect(page.getByTestId("intro-start")).toHaveAttribute("href", /\/gun\/\?day=2020-09-27$/);

  await page.getByTestId("open-memorial").click();
  const memorial = page.getByTestId("memorial");
  await expect(memorial.getByRole("heading", { name: "Vətən Müharibəsi Qəhrəmanları" })).toBeVisible();
  await expect(memorial.getByText("Mirzəyev Hikmət İzzət oğlu")).toBeVisible();
  await expect(memorial.getByTestId("remembrance")).toContainText("Anım Günü");
  await page.keyboard.press("Escape");
  await expect(memorial).toHaveCount(0);

  // Once per visit: coming back shows the intro's end at once.
  await page.reload();
  await expect(intro).toHaveAttribute("data-phase", "done");
  expect(errors).toEqual([]);
});

test("war day view: day counter, liberated settlements, commanders, the statement, Şuşa's dawn, the memorial, the final", async ({ page }, info) => {
  test.slow();
  const errors = collectErrors(page);
  const desktop = info.project.name === "desktop";
  await page.goto("/az/doyusler/");
  await page.getByTestId("war-card").click();
  await expect(page).toHaveURL(/\/az\/doyusler\/karabakh-war-2020\/$/);
  await page.getByTestId("intro-start").click();
  await expect(page).toHaveURL(/\/az\/doyusler\/karabakh-war-2020\/gun\/\?day=2020-09-27$/);
  const panel = page.getByTestId("step-content");
  await expect(panel.getByRole("heading", { level: 2, name: "Əks-hücum əməliyyatının başlanması" })).toBeVisible();
  await expect(page.getByTestId(desktop ? "day-counter" : "mobile-year")).toContainText("1-ci günü");
  if (desktop) await expect(page.getByTestId("liberation-legend")).toBeVisible();

  await page.goto("/az/doyusler/karabakh-war-2020/gun/?day=2020-10-04");
  await expect(panel.getByRole("heading", { level: 2, name: "Cəbrayıl şəhəri" })).toBeVisible();
  await expect(panel.getByTestId("liberated-today")).toContainText("Karxulu");
  await expect(panel.getByTestId("liberated-total")).toBeVisible();
  await expect(panel.getByRole("link", { name: /Prezident İlham Əliyevin xalqa müraciəti/ })).toBeVisible();
  if (desktop) await expect(page.getByTestId("day-counter")).toContainText("8-ci günü");

  // 8 Noyabr: the war's Victory Day, a slow dawn, the flag.
  await page.goto("/az/doyusler/karabakh-war-2020/gun/?day=2020-11-08");
  await expect(panel.getByTestId("culmination")).toContainText("Zəfər Günü");
  await expect(page.getByTestId("culmination-dawn")).toBeAttached();
  await expect(panel.getByTestId("day-commanders")).toContainText("Hikmət Mirzəyev");
  await panel.getByTestId("day-open-memorial").click();
  const memorial = page.getByTestId("memorial");
  await expect(memorial.getByText("Mirzəyev Hikmət İzzət oğlu")).toBeVisible();
  await memorial.getByTestId("memorial-close").click();
  await expect(memorial).toHaveCount(0);

  // After the last day the war ends in its final: legacy, memorial days, the quiz.
  await page.goto("/az/doyusler/karabakh-war-2020/gun/?day=2020-12-01");
  await expect(panel).toHaveAttribute("data-step", "2020-12-01");
  await page.getByTestId("step-final").click();
  await expect(page).toHaveURL(/\/az\/doyusler\/karabakh-war-2020\/final\/$/);
  const final = page.getByTestId("war-final");
  await expect(final).toHaveAttribute("data-completed", "true");
  await expect(final).toContainText("Anım Günü");
  await expect(final).toContainText("Hikmət Mirzəyev");
  expect(errors).toEqual([]);
});

test("the old war address keeps working: the intro, or the day of a deep link", async ({ page }) => {
  await page.goto("/az/conflicts/karabakh-war-2020/");
  await expect(page).toHaveURL(/\/az\/doyusler\/karabakh-war-2020\/$/);
  await page.goto("/az/conflicts/karabakh-war-2020/?step=2020-11-08");
  await expect(page).toHaveURL(/\/az\/doyusler\/karabakh-war-2020\/gun\/\?day=2020-11-08$/);
  await expect(page.getByTestId("step-content")).toHaveAttribute("data-step", "2020-11-08");
});

test("the Şuşa battle links to its war day", async ({ page }) => {
  await page.goto("/az/doyusler/karabakh-war-2020/gun/?day=2020-11-08");
  await expect(page.getByTestId("step-content").getByRole("link", { name: /Şuşa əməliyyatı/ })).toHaveAttribute("href", /\/az\/doyusler\/karabakh-war-2020\/gun\/\?day=2020-11-08$/);
});
