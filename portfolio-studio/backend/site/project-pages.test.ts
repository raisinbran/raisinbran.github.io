import { readFileSync } from "node:fs";
import path from "node:path";
import { _electron as electron, type Page } from "playwright";
import { describe, expect, it } from "vitest";
import { loadPortfolio } from "../storage/portfolio";
import { homePage } from "./generate";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");
const indexFile = path.join(repositoryDir, "index.html");

/** The default one second is too short for photos that still load on a busy Mac runner. */
const settled = <T>(read: () => T) => expect.poll(read, { timeout: 10_000 });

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

/** Opens a project and waits until the row is at rest and all photos have their place. */
async function open(page: Page, id: string) {
  await page.evaluate((id) => (location.hash = id), id);
  await page.waitForFunction((id) => document.getElementById(id)!.matches("[open]"), id);
  await settled(() =>
    page.evaluate(
      () =>
        document
          .getAnimations()
          .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
    ),
  ).toBe(0);
  await settled(() =>
    page
      .locator(`#${id} .project-gallery img`)
      .evaluateAll((all) => all.every((one) => (one as HTMLImageElement).naturalWidth > 0)),
  ).toBe(true);
  await settled(() =>
    page
      .locator(`#${id} .project-gallery video`)
      .evaluateAll((all) => all.every((one) => (one as HTMLVideoElement).videoWidth > 0)),
  ).toBe(true);
  await page.evaluate(() => new Promise((done) => requestAnimationFrame(() => setTimeout(done))));
}

describe("project pages on the main page", () => {
  // The facts move into a list of their own, and no word of them may get lost on the way.
  it("keeps every word of a project's text", async () => {
    const { catalogs } = await loadPortfolio(repositoryDir);
    const html = homePage(
      readFileSync(indexFile, "utf8"),
      catalogs.home,
      catalogs.photography,
      catalogs.projects,
    );
    const words = (markup: string) =>
      markup
        .replace(/<[^>]*>|&rtrif;|▸/g, " ")
        .split(/\s+/)
        .filter(Boolean)
        .sort();
    for (const project of catalogs.projects.projects) {
      const from = html.indexOf('<div class="project-card">', html.indexOf(`id="${project.id}"`));
      const card = html.slice(from, html.indexOf('<div class="project-gallery"', from));
      const escaped = [project.heading, project.context].map((text) =>
        (text ?? "").replace(/&/g, "&amp;"),
      );
      expect(words(card), project.id).toEqual(words([...escaped, project.bodyHtml].join(" ")));
    }
  });

  it("keeps the text beside the photos while the page scrolls", async () => {
    await withHome({ width: 1440, height: 900 }, async (page) => {
      await open(page, "collapseFiltran");
      await page.evaluate(() => scrollTo(0, 600));
      await settled(() => page.locator(".bookmark-bar").isVisible()).toBe(true);
      const places = () =>
        page.evaluate(() => {
          const box = (selector: string) =>
            document.querySelector(selector)!.getBoundingClientRect();
          const [bar, card] = [box(".bookmark-bar"), box("[open] .project-card")];
          const gallery = box("[open] .project-gallery");
          return { underBar: card.top - bar.bottom, gap: gallery.left - card.right };
        });
      await settled(places).toEqual({ underBar: 16, gap: 12 });
      await page.evaluate(() => scrollTo(0, 900));
      await settled(places).toEqual({ underBar: 16, gap: 12 });
    });
  }, 60_000);

  // A scroll bar inside the card would be hard to find, and text that never shows worse.
  it("shows the last line of a text that is taller than the window", async () => {
    await withHome({ width: 1366, height: 625 }, async (page) => {
      await open(page, "collapseBolt");
      const card = page.locator("[open] .project-card");
      const place = () => card.evaluate((one) => one.getBoundingClientRect().toJSON());
      const first = await place();
      expect(first.height).toBeGreaterThan(625);
      expect(first.top).toBeLessThan(625);
      await page.evaluate(() => scrollTo(0, 1200));
      await settled(async () => Math.round((await place()).bottom)).toBe(625 - 16);
    });
  }, 60_000);

  it.each([
    { width: 1440, height: 900 },
    { width: 844, height: 390 },
    { width: 390, height: 844 },
  ])(
    "shows every photo and clip in the saved order at $width px",
    async (size) => {
      const { catalogs } = await loadPortfolio(repositoryDir);
      await withHome(size, async (page) => {
        for (const project of catalogs.projects.projects.filter((one) => one.visible)) {
          await open(page, project.id);
          const look = () =>
            page.evaluate(() => {
              const gallery = document.querySelector("[open] .project-gallery")!;
              const edge = gallery.getBoundingClientRect();
              const lead = document.querySelector<HTMLElement>("[open] .project-lead")!;
              const rows = [...gallery.children].map((row) => [...row.children]);
              const source = (one: Element) =>
                one.querySelector("img, source")!.getAttribute("src")!;
              return {
                lead: lead.checkVisibility() ? source(lead) : "",
                sources: rows.flat().map(source),
                // Rows that end before the others. Only a last photo on its own may.
                short: rows
                  .filter((row) => row !== rows.at(-1) || row.length > 1)
                  .filter(
                    (row) => Math.abs(row.at(-1)!.getBoundingClientRect().right - edge.right) > 1,
                  ).length,
                scrolls: document.scrollingElement!.scrollWidth > innerWidth,
              };
            });
          const seen = await look();
          const saved = project.media.flatMap((media) =>
            media.kind === "text" ? [] : [media.src],
          );
          expect(seen.sources, project.id).toEqual(saved.filter((src) => src !== seen.lead));
          expect(seen, project.id).toMatchObject({ short: 0, scrolls: false });
        }
      });
    },
    90_000,
  );

  it("gives the photos the whole width where a project has no text", async () => {
    await withHome({ width: 1440, height: 900 }, async (page) => {
      await open(page, "collapseArt");
      const width = (selector: string) =>
        page.locator(selector).evaluate((one) => one.getBoundingClientRect().width);
      expect(await width("[open] .project-gallery")).toBe(await width(".bookmarks--page"));
      expect(await width("[open] .project-card")).toBe(await width(".bookmarks--page"));
    });
  }, 60_000);

  it("puts the first photo, the text and the other photos below each other on a phone", async () => {
    await withHome({ width: 390, height: 844 }, async (page) => {
      await open(page, "collapseBolt");
      const edges = await page.evaluate(() =>
        [".project-lead", ".project-card", ".project-gallery"].map((part) => {
          const { top, bottom, left, right } = document
            .querySelector(`[open] ${part}`)!
            .getBoundingClientRect();
          return { top, bottom, left, right };
        }),
      );
      const [lead, card, gallery] = edges;
      expect(card.top).toBeGreaterThanOrEqual(lead.bottom);
      expect(gallery.top).toBeGreaterThanOrEqual(card.bottom);
      expect([card.left, card.right]).toEqual([gallery.left, gallery.right]);
      await page.evaluate(() => scrollTo(0, 2500));
      const place = page.locator("[open] .project-card");
      expect((await place.boundingBox())!.y).toBeLessThan(0);
    });
  }, 60_000);
});
