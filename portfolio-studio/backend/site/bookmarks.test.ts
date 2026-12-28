import path from "node:path";
import { _electron as electron } from "playwright";
import { describe, expect, it } from "vitest";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");

const openHome = () =>
  electron.launch({
    // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
    chromiumSandbox: true,
    args: [
      path.join(import.meta.dirname, "fixtures/open-page.js"),
      path.join(repositoryDir, "index.html"),
    ],
  });

describe("project bookmarks on the Home page", () => {
  // The row is the page's menu: a choice must open that project alone, and Back must undo it
  // instead of leaving the site.
  it("starts with nothing open, opens the chosen project and follows Back and the logo", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      // Wide enough for the logo bookmark, which the test window is not by default.
      await page.setViewportSize({ width: 1200, height: 800 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const open = () =>
        page
          .locator("#pilot-projects details[open]")
          .evaluateAll((items) => items.map((item) => item.id));
      expect(await open()).toEqual([]);
      // The load bloom hides the titles for a moment; they must all come back.
      // The default one second is shorter than the bloom.
      await expect
        .poll(
          () =>
            page
              .locator(".bookmarks")
              .first()
              .evaluate((row) =>
                [...row.querySelectorAll(".bookmark-text, .bookmark-text span")].every(
                  (title) => getComputedStyle(title).color === "rgb(255, 255, 255)",
                ),
              ),
          { timeout: 10_000 },
        )
        .toBe(true);
      const second = page.locator(".bookmarks a.bookmark").nth(1);
      const id = (await second.getAttribute("href"))!.split("#")[1];

      await second.click();
      await expect.poll(open).toEqual([id]);
      expect(page.url()).toContain(`index.html#${id}`);
      expect(await second.getAttribute("aria-current")).toBe("true");

      // A link within the page is not a choice of project.
      await page.evaluate(() => (location.hash = "main"));
      await expect.poll(open).toEqual([id]);
      await page.evaluate(() => history.back());

      await page.evaluate(() => history.back());
      await expect.poll(open).toEqual([]);

      await second.click();
      await page.locator(".bookmarks .bookmark--logo").first().click();
      await expect.poll(open).toEqual([]);
      expect(page.url()).not.toContain("#");
    } finally {
      await browser.close();
    }
  }, 60_000);

  // The grown row covers the page, so it must never push the page or hide a project just chosen.
  it("grows the shortened row under the pointer and settles it after a choice", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1200, height: 800 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      await page.locator(".bookmarks--page a.bookmark:not(.bookmark--logo)").first().click();
      await page.mouse.move(600, 700);
      await page.evaluate(() => scrollTo(0, 700));
      const strip = page.locator(".bookmark-bar > .bookmarks");
      const tall = (part: typeof strip) =>
        part.evaluate((element) => (element as HTMLElement).offsetHeight);
      const height = () => tall(strip);
      const open = strip.locator("[aria-current]");
      const closed = strip.locator("a.bookmark:not([aria-current], .bookmark--logo)").first();
      const slow = { timeout: 15_000 };
      await expect.poll(height, slow).toBe(200);
      const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
      const before = await pageHeight();

      // A hand is never quite still. Photos that load late move the page, and Chromium then
      // forgets a pointer that does not move again.
      let step = 0;
      const pointing = async (part: typeof strip) => {
        await page.mouse.move(600 + (step = 1 - step), 100);
        return tall(part);
      };
      await expect.poll(() => pointing(strip), slow).toBe(274);
      await expect.poll(() => pointing(open), slow).toBe(262);
      await expect.poll(() => pointing(closed), slow).toBe(232);
      expect(await pageHeight()).toBe(before);

      const link = await closed.boundingBox();
      await page.mouse.click(link!.x + link!.width / 2, 100);
      await expect.poll(height, slow).toBe(200);
      const top = await page
        .locator("#pilot-projects")
        .evaluate((element) => element.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(200);

      await page.evaluate(() =>
        addEventListener("pointermove", (event) =>
          Object.assign(window, { pointerAt: event.clientY }),
        ),
      );
      await page.mouse.move(600, 700);
      // Two moves within one frame would count as one, and the pointer would never leave.
      await expect.poll(() => page.evaluate("window.pointerAt"), slow).toBe(700);
      await expect.poll(() => pointing(strip), slow).toBe(274);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // On a phone the full list would push the chosen project off the screen.
  it.each([
    { name: "upright", width: 390, height: 844 },
    { name: "sideways", width: 844, height: 390 },
  ])(
    "gives a phone held $name one line that opens the list over the page",
    async ({ width, height }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const row = page.locator(".bookmarks--page");
        const bar = page.locator(".bookmark-bar");
        const line = bar.locator("button");
        const projects = page.locator("#pilot-projects");
        const place = () => projects.evaluate((element) => element.getBoundingClientRect().top);
        expect(await row.isVisible()).toBe(true);
        expect(await line.isVisible()).toBe(false);

        const second = row.locator("a.bookmark:not(.bookmark--logo)").nth(1);
        const title = await second.locator(".bookmark-text").textContent();
        await second.click();
        await expect.poll(() => row.isVisible()).toBe(false);
        expect(await line.textContent()).toBe(title);
        // The project starts right below the line, not under it.
        const lineEnd = await bar.evaluate((element) => element.getBoundingClientRect().bottom);
        expect((await place()) - lineEnd).toBeGreaterThanOrEqual(0);
        expect((await place()) - lineEnd).toBeLessThan(40);

        const before = await place();
        await line.click();
        const list = bar.locator(".bookmarks");
        expect(await list.isVisible()).toBe(true);
        expect(await list.textContent()).toContain("Archival Work");
        expect(await place()).toBe(before);
        await page.keyboard.press("Escape");
        expect(await list.isVisible()).toBe(false);

        await line.click();
        await list.locator("a.bookmark:not(.bookmark--logo)").nth(2).click();
        await expect.poll(() => projects.locator("details[open]").count()).toBe(1);
        expect(await list.isVisible()).toBe(false);
        expect(await line.textContent()).not.toBe(title);

        // Back twice returns to the first load, with the list in the page again.
        await page.evaluate(() => history.back());
        await expect.poll(() => line.textContent()).toBe(title);
        await page.evaluate(() => history.back());
        await expect.poll(() => row.isVisible()).toBe(true);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );
});
