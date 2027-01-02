import { readFileSync } from "node:fs";
import path from "node:path";
import { _electron as electron, type Page } from "playwright";
import { describe, expect, it } from "vitest";
import { PhotoCatalog } from "../catalogs/schema";
import { loadPortfolio } from "../storage/portfolio";
import { homePage } from "./generate";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");
const indexFile = path.join(repositoryDir, "index.html");

/** The default one second is too short for photos that still load on a busy Mac runner. */
const settled = <T>(read: () => T, message?: string) =>
  expect.poll(read, { timeout: 10_000, message });

const TIMES = ["Day", "Dusk", "Dark"];
const ENGINEERING = ["Trains", "Cars", "Fruit", "Outlets", "Heat", "Plastics", "Kitchen"];
const SIZES = [
  { width: 1440, height: 900 },
  { width: 1131, height: 640 },
  { width: 390, height: 844 },
];

async function withHome(size: { width: number; height: number }, run: (page: Page) => unknown) {
  const browser = await electron.launch({
    // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
    chromiumSandbox: true,
    args: [path.join(import.meta.dirname, "fixtures/open-page.js"), indexFile],
  });
  try {
    const page = await browser.firstWindow();
    await page.setViewportSize(size);
    await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
    await run(page);
  } finally {
    await browser.close();
  }
}

/** Opens Photography from its bookmark and waits until nothing moves. */
async function open(page: Page) {
  // On computers Photography is its three times of day; on phones it is one bookmark.
  const one = page.locator(".bookmarks--page .bookmark--photography");
  const bookmark = (await one.isVisible())
    ? one
    : page.locator(".bookmarks--page .bookmark--time").first();
  await bookmark.click();
  // On a phone the first tap only shows it in the large picture.
  if (await page.locator(".bookmark-stage").isVisible())
    await page.locator(".bookmark-stage").click();
  await page.waitForFunction(() => document.querySelector("#photography[open] .photo-tile"));
  await settled(() =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
    ),
  ).toBe(0);
}

/** The bookmarks in view: the row, or its copy in the bar over a scrolled page. */
const row = (page: Page) =>
  page.evaluate(() =>
    document.querySelector<HTMLElement>(".bookmark-bar")!.hidden
      ? ".bookmarks--page"
      : ".bookmark-bar",
  );

const current = (page: Page) =>
  page.evaluate(
    () =>
      document.querySelector(".bookmarks--page .bookmark--time[aria-current] .bookmark-text")
        ?.textContent,
  );

/** Red, green and blue of a CSS color as the relative luminance that contrast is measured with. */
const luminance = (color: string) => {
  const [r, g, b] = color.match(/\d+(\.\d+)?/g)!.map((value) => {
    const part = Number(value) / 255;
    return part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

describe("Photography on the main page", () => {
  it.each(SIZES)(
    "leads from morning to night, and gets darker, at $width px",
    async (size) => {
      await withHome(size, async (page) => {
        await open(page);
        const look = () =>
          page.evaluate(() => {
            const style = getComputedStyle(document.documentElement);
            const isWide = matchMedia("(min-width: 1131px) and (min-height: 501px)").matches;
            const bar = document.querySelector(isWide ? ".bookmark-bar" : ".bookmark-select")!;
            return {
              page: getComputedStyle(document.body).backgroundColor,
              bar: getComputedStyle(bar).backgroundColor,
              // The bar's own night color fades in over the page's.
              night: Number(getComputedStyle(bar, "::before").opacity),
              edge: getComputedStyle(bar.querySelector(".bookmark--time")!, "::after").boxShadow,
              ink: style.getPropertyValue("--page-ink"),
            };
          });
        expect(await current(page)).toBe("Day");
        const first = await look();
        expect(first).toMatchObject({ page: "rgb(255, 255, 255)", night: 0 });

        let before = first;
        for (const time of TIMES.slice(1)) {
          await page
            .locator(`${await row(page)} .bookmark--time`, { hasText: time })
            .evaluate((link) => (link as HTMLElement).click());
          await settled(() => current(page)).toBe(time);
          // The smooth scroll has arrived.
          await settled(async () => {
            const y = await page.evaluate(() => scrollY);
            await page.waitForTimeout(150);
            return (await page.evaluate(() => scrollY)) - y;
          }).toBe(0);
          expect(await current(page)).toBe(time);
          await settled(async () => (await look()).night).toBe(time === "Dark" ? 1 : 0);
          const now = await look();
          // The bar stays white; only its night overlay fades in.
          expect(now.bar).toBe("rgb(255, 255, 255)");
          expect(luminance(now.page)).toBeLessThan(luminance(before.page));
          before = now;
        }
        expect(luminance(before.page)).toBeLessThan(0.02);
        await settled(async () => (await look()).edge).toContain("rgba(255, 255, 255, 0.38)");
        expect(first.edge).not.toContain("rgba(255, 255, 255, 0.38)");

        // One step back leaves Photography, whatever times were chosen in it.
        await page.goBack();
        await settled(() => page.locator("details[open]").count()).toBe(0);
        const home = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
        expect(home).toBe("rgb(255, 255, 255)");
      });
    },
    60_000,
  );

  it("keeps the words on the page readable in every light", async () => {
    await withHome({ width: 1440, height: 900 }, async (page) => {
      await open(page);
      const end = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight);
      for (let y = 0; y <= end; y += 150) {
        const pairs = await page.evaluate(async (y) => {
          scrollTo(0, y);
          await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)));
          const color = (selector: string, name: "color" | "backgroundColor") =>
            getComputedStyle(document.querySelector(selector)!)[name];
          const chosen = '.photo-filter-chip[aria-pressed="true"]';
          return {
            footer: [color(".footer-2026 span", "color"), color("body", "backgroundColor")],
            tag: [
              color(".photo-filter-chip:not([aria-pressed='true'])", "color"),
              color(".photo-filter-bar", "backgroundColor"),
            ],
            // Its brackets and bold type mark it; it keeps the bar's own color.
            "chosen tag": [color(chosen, "color"), color(".photo-filter-bar", "backgroundColor")],
          };
        }, y);
        for (const [part, [ink, back]] of Object.entries(pairs)) {
          const [low, high] = [luminance(ink), luminance(back)].sort((a, b) => a - b);
          const contrast = (high + 0.05) / (low + 0.05);
          expect(contrast, `${part} at ${y} px: ${ink} on ${back}`).toBeGreaterThanOrEqual(4.5);
        }
      }
    });
  }, 60_000);

  it.each(SIZES)(
    "shows every tag whole in its bar at $width px",
    (size) =>
      withHome(size, async (page) => {
        await open(page);
        const cut = await page.locator(".photo-filter-bar").evaluate((bar) => ({
          bar: bar.scrollWidth > bar.clientWidth,
          chips: [...bar.querySelectorAll<HTMLElement>(".photo-filter-chip")].some(
            (chip) => chip.scrollWidth > chip.clientWidth,
          ),
        }));
        expect(cut).toEqual({ bar: false, chips: false });
      }),
    60_000,
  );

  it("fills the row with the times, between each Engineering bookmark and the two archive ones", async () => {
    await withHome({ width: 1440, height: 900 }, async (page) => {
      const marks = () =>
        page.locator(".bookmarks--page .bookmark:not(.bookmark--logo)").evaluateAll((all) =>
          all
            .filter((one) => one.checkVisibility({ visibilityProperty: true }))
            .map((one) => {
              const text = one.querySelector(".bookmark-short")!;
              const { writingMode } = getComputedStyle(text);
              const fits = text.scrollWidth <= one.clientWidth;
              return {
                name: text.textContent,
                level: writingMode === "horizontal-tb",
                fits,
                size: getComputedStyle(text).fontSize,
              };
            }),
        );
      const width = () =>
        page.locator(".bookmarks--page").evaluate((one) => one.getBoundingClientRect().width);
      const [atHome, before] = [await width(), (await marks()).length];
      await open(page);

      const shown = await marks();
      expect(shown.map(({ name, level, fits }) => ({ name, level, fits }))).toEqual(
        [...ENGINEERING, ...TIMES, "Art", "Design"].map((name) => ({
          name,
          level: true,
          fits: true,
        })),
      );
      // Every break between groups is as wide as the one after the logo bookmark.
      const gaps = await page.locator(".bookmarks--page").evaluate((row) => {
        const boxes = [...row.querySelectorAll<HTMLElement>("a.bookmark")]
          .filter((one) => one.checkVisibility({ visibilityProperty: true }))
          .map((one) => one.getBoundingClientRect());
        return boxes.slice(1).map((box, at) => Math.round(box.left - boxes[at].right));
      });
      expect(gaps.filter((gap) => gap > 4)).toEqual([26, 26, 26]);
      // Each group is named above its first and last bookmark.
      const named = await page.locator(".bookmarks--page .group-label").evaluateAll((all) =>
        all.map((label) => {
          const { left, width } = label.getBoundingClientRect();
          return { name: label.textContent, left: Math.round(left), width: Math.round(width) };
        }),
      );
      expect(named.map(({ name }) => name)).toEqual([
        "Engineering",
        "Photography",
        "Archival Work",
      ]);
      expect(named.every(({ width }) => width > 100)).toBe(true);
      // Closed titles have one size, except the archive's two, which may be smaller to fit.
      const typical = shown.filter(({ name }) => name !== "Art" && name !== "Design");
      expect(new Set(typical.map(({ size }) => size)).size).toBe(1);
      shown
        .slice(-2)
        .forEach(({ size }) =>
          expect(parseFloat(size)).toBeLessThanOrEqual(parseFloat(typical[0].size)),
        );
      expect(await width()).toBe(atHome);
      await page
        .locator(
          ".bookmarks--page > a.bookmark:not(.bookmark--logo, .bookmark--group, .bookmark--photography)",
        )
        .first()
        .click();
      await settled(() => page.locator("#collapseSignal").getAttribute("open")).toBe("");
      await settled(async () => (await marks()).length).toBe(before);
    });
  }, 60_000);

  it.each(SIZES)(
    "shows each listed photo once, and a tag only its own, at $width px",
    (size) =>
      withHome(size, async (page) => {
        const { catalogs } = await loadPortfolio(repositoryDir);
        const listed = catalogs.photography.photos.filter((photo) => photo.visible);
        await open(page);
        const shown = () =>
          page.evaluate(() => {
            const gallery = document.getElementById("photo-gallery")!;
            const lead = document.querySelector<HTMLElement>("#photography .project-lead");
            return {
              files: [...gallery.querySelectorAll<HTMLElement>(".photo-tile")].map(
                (tile) => tile.dataset.file!,
              ),
              hasLead: !!lead?.checkVisibility(),
              scrolls: document.scrollingElement!.scrollWidth > innerWidth,
            };
          });
        const all = await shown();
        expect(all.scrolls).toBe(false);
        expect(all.hasLead).toBe(size.width < 1131);
        // On a phone the first photo is the large one at the top.
        expect([...(all.hasLead ? [listed[0].file] : []), ...all.files].sort()).toEqual(
          listed.map((photo) => photo.file).sort(),
        );
        await page.getByRole("button", { name: "Moody" }).click();
        await settled(() =>
          page.evaluate(
            () =>
              document
                .getAnimations()
                .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
          ),
        ).toBe(0);
        const moody = await shown();
        expect(moody.files.sort()).toEqual(
          listed
            .filter((photo) => photo.tags.includes("Moody"))
            .map((photo) => photo.file)
            .sort(),
        );
        expect(moody.hasLead).toBe(false);
        await page.getByRole("button", { name: "All" }).click();
        await settled(() =>
          page.evaluate(
            () =>
              document
                .getAnimations()
                .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
          ),
        ).toBe(0);
        expect(await shown()).toEqual(all);
      }),
    60_000,
  );

  // A time of day is wide while it is in view. Left open, it took the room of the others' bookmarks.
  it.each([
    { width: 1440, height: 900 },
    { width: 1131, height: 640 },
  ])(
    "closes its bookmarks however it is left, at $width px",
    (size) =>
      withHome(size, async (page) => {
        const click = (selector: string) =>
          page.locator(selector).evaluate((link) => (link as HTMLElement).click());
        const ways: Record<string, () => unknown> = {
          "another bookmark": () => click('.bookmarks--page .bookmark[href="#collapseFiltran"]'),
          "another bookmark in the bar": async () => {
            await page.evaluate(() => scrollTo(0, 4500));
            await settled(() => row(page)).toBe(".bookmark-bar");
            await settled(() => current(page)).not.toBe("Day");
            await click('.bookmark-bar .bookmark--archive[href="#collapseArt"]');
          },
          Back: () => page.goBack(),
          "a link": () => page.evaluate(() => (location.hash = "collapseBolt")),
          "the logo": () => click(".bookmarks--page .bookmark--logo"),
          "the keyboard": async () => {
            await page.locator('.bookmarks--page .bookmark[href="#collapseBolt"]').focus();
            await page.keyboard.press("Enter");
            await page.evaluate(() => (document.activeElement as HTMLElement).blur());
          },
        };
        for (const [way, leave] of Object.entries(ways)) {
          await page.evaluate(() => (location.hash = ""));
          await settled(() => page.locator("details[open]").count()).toBe(0);
          await page.evaluate(() => (location.hash = "photography"));
          await settled(() => current(page)).toBe("Day");
          await page.mouse.move(5, 5);
          await leave();
          await settled(() => page.locator("#photography").getAttribute("open")).toBe(null);
          // In the row and in the bar, hidden or not, each time is a closed bookmark like another.
          const wide = () =>
            page
              .locator(".bookmark--time")
              .evaluateAll((all) =>
                all
                  .filter(
                    (one) =>
                      one.hasAttribute("aria-current") ||
                      (one as HTMLElement).style.getPropertyValue("--g") !== "1",
                  )
                  .map((one) => one.textContent),
              );
          await settled(wide, way).toEqual([]);
        }
      }),
    60_000,
  );

  it("opens at a time of day that a link names", async () => {
    await withHome({ width: 1440, height: 900 }, async (page) => {
      await page.goto("about:blank");
      await page.goto(`file://${indexFile}#photography/dusk`);
      await page.waitForFunction(() => document.querySelector("#photography[open] .photo-tile"));
      await settled(() => current(page)).toBe("Dusk");
    });
  }, 60_000);

  // Studio adds photos without a time until it can ask for one.
  it("puts a photo without a time after the photo before it", async () => {
    const { catalogs } = await loadPortfolio(repositoryDir);
    const { photography } = catalogs;
    const at = photography.photos.findIndex((photo) => photo.time === "Dusk");
    const added = { ...photography.photos[at], file: "added.jpg", time: undefined };
    const photos = photography.photos.toSpliced(at + 1, 0, added);
    const html = homePage(
      readFileSync(indexFile, "utf8"),
      catalogs.home,
      { ...photography, photos },
      catalogs.projects,
    );

    expect(html).toContain('data-file="added.jpg" data-time="dusk"');
    photos[0] = { ...photos[0], time: "Noon" };
    expect(PhotoCatalog.safeParse({ ...photography, photos }).error?.issues[0].message).toBe(
      'unknown time "Noon"',
    );
  });
});
