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
        // As on a computer, there is no navigation bar: its logo is beside the name.
        expect(await page.locator(".site-nav-2026").isVisible()).toBe(false);
        expect(await page.locator(".home-logo").isVisible()).toBe(true);
        const name = page.getByRole("heading", { level: 1 });
        expect((await name.boundingBox())!.height).toBeGreaterThan(20);

        const second = row.locator("a.bookmark:not(.bookmark--logo)").nth(1);
        const title = await second.locator(".bookmark-text").textContent();
        await second.click();
        await expect.poll(() => row.isVisible()).toBe(false);
        expect(await line.textContent()).toBe(title);
        // The logo is in the line, once, and the links of the old navigation bar are in the list.
        const logo = bar.locator(".bookmark-bar-logo");
        expect(await logo.isVisible()).toBe(true);
        // The project starts right below the line, not under it.
        const lineEnd = await bar.evaluate((element) => element.getBoundingClientRect().bottom);
        expect((await place()) - lineEnd).toBeGreaterThanOrEqual(0);
        expect((await place()) - lineEnd).toBeLessThan(40);

        const before = await place();
        await line.click();
        const list = bar.locator(".bookmarks");
        expect(await list.isVisible()).toBe(true);
        expect(await list.textContent()).toContain("Archival Work");
        for (const link of ["photography.html", "creativedesign.html"])
          expect(await list.locator(`a[href^="${link}"]`).first().isVisible()).toBe(true);
        expect(await place()).toBe(before);
        await page.keyboard.press("Escape");
        expect(await list.isVisible()).toBe(false);

        // A tap on the dimmed page closes the list and chooses nothing.
        await line.click();
        await page.mouse.click(width / 2, height - 2);
        expect(await list.isVisible()).toBe(false);
        expect(await line.textContent()).toBe(title);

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

        await second.click();
        await logo.click();
        await expect.poll(() => row.isVisible()).toBe(true);
        expect(page.url()).not.toContain("#");
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // The title lies on the picture, so a long one must make its button taller, not run out of it.
  it("puts the picture across each phone button, with room for a long title", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 320, height: 640 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const spill = (container: string) =>
        page.locator(`${container} .bookmark:not(.bookmark--logo)`).evaluateAll((buttons) =>
          buttons.map((button) => {
            const edge = button.getBoundingClientRect();
            const picture = button.querySelector("img")!.getBoundingClientRect();
            const text = button.querySelector(".bookmark-text")!;
            // The even part of the shade.
            const shade = text.getBoundingClientRect();
            const range = document.createRange();
            range.selectNodeContents(text);
            const title = range.getBoundingClientRect();
            return [
              Math.round(edge.width - picture.width),
              Math.round(edge.height - picture.height),
              Math.max(0, edge.top - title.top, title.bottom - edge.bottom),
              Math.max(0, title.right - shade.right, shade.right - edge.right),
            ];
          }),
        );
      await page.locator(".bookmarks .bookmark-text").evaluateAll((titles) => {
        for (const title of titles)
          title.innerHTML =
            "Positive Train Control and Signal Systems X<small>San Francisco</small>";
      });
      expect(new Set((await spill(".bookmarks--page")).flat())).toEqual(new Set([0]));

      await page.locator(".bookmarks--page a.bookmark:not(.bookmark--logo)").nth(1).click();
      await page.locator(".bookmark-bar button").click();
      expect(new Set((await spill(".bookmark-bar")).flat())).toEqual(new Set([0]));
    } finally {
      await browser.close();
    }
  }, 60_000);

  // The list has to stay short, and still have room between its bookmarks.
  it.each([320, 360, 390, 430])(
    "keeps every title on one line, in one size, on a %i px wide phone",
    async (width) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height: 800 });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const measure = (container: string) =>
          page.locator(`${container} .bookmark:not(.bookmark--logo)`).evaluateAll((buttons) => {
            const boxes = buttons.map((button) => button.getBoundingClientRect());
            return {
              lines: buttons.map((button) => {
                const range = document.createRange();
                range.selectNodeContents(button.querySelector(".bookmark-text")!.firstChild!);
                return range.getClientRects().length;
              }),
              sizes: new Set(
                buttons.map(
                  (button) => getComputedStyle(button.querySelector(".bookmark-text")!).fontSize,
                ),
              ).size,
              gap: Math.min(...boxes.slice(1).map((box, at) => box.top - boxes[at].bottom)),
            };
          });
        const check = async (container: string) => {
          const { lines, sizes, gap } = await measure(container);
          expect(new Set(lines)).toEqual(new Set([1]));
          expect(sizes).toBe(1);
          expect(gap).toBeGreaterThanOrEqual(6);
        };
        await check(".bookmarks--page");
        await page.locator(".bookmarks--page a.bookmark:not(.bookmark--logo)").nth(1).click();
        await page.locator(".bookmark-bar button").click();
        await check(".bookmark-bar");
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // On a computer the last row runs the full width; on a phone it used to stop short of it.
  it("ends a project's photos in a full row on a phone", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const projects = page.locator(".bookmarks--page a.bookmark[href^='engineeringdesign']");
      for (let at = 0; at < (await projects.count()); at++) {
        await page.evaluate(() => (location.hash = ""));
        await page.locator(".bookmark-bar-logo").evaluate((logo) => (logo as HTMLElement).click());
        await projects.nth(at).click();
        // The gallery is laid out again as its pictures load.
        await expect
          .poll(
            () =>
              page.locator("details[open] .project-row").evaluateAll((rows) => {
                const row = rows[rows.length - 1];
                return Math.round(
                  row.getBoundingClientRect().right -
                    row.lastElementChild!.getBoundingClientRect().right,
                );
              }),
            { timeout: 10_000 },
          )
          .toBeLessThanOrEqual(1);
      }
    } finally {
      await browser.close();
    }
  }, 60_000);

  // A tablet's bookmarks are narrow, and a title that sticks out of one is cut off.
  it.each([
    { width: 721, height: 501 },
    { width: 768, height: 1024 },
    { width: 991, height: 800 },
  ])(
    "gives a $width px wide tablet the logo bookmark, and room for every title",
    async ({ width, height }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const row = page.locator(".bookmarks--page");
        /** The least room between a title and the edge of its bookmark. */
        const room = (container: typeof row) =>
          container.locator(".bookmark-text").evaluateAll((titles) =>
            Math.min(
              ...titles.flatMap((title) => {
                const edge = title.closest("a")!.getBoundingClientRect();
                const range = document.createRange();
                range.selectNodeContents(title);
                return [...range.getClientRects()].flatMap((line) => [
                  line.left - edge.left,
                  edge.right - line.right,
                  line.top - edge.top,
                  edge.bottom - line.bottom,
                ]);
              }),
            ),
          );
        expect(await page.locator(".site-nav-2026").isVisible()).toBe(false);
        expect(await row.locator(".bookmark--logo").isVisible()).toBe(true);
        // The logo bookmark shows the name, so the heading is there for screen readers only.
        const name = page.getByRole("heading", { level: 1 });
        expect(await name.textContent()).toBe("Brandon J. Chen");
        expect((await name.boundingBox())!.height).toBeLessThanOrEqual(1);
        const left = (selector: string) =>
          page.locator(selector).evaluate((element) => element.getBoundingClientRect().left);
        expect(await left(".site-section-description")).toBe(await left(".bookmarks--page"));
        expect(await left(".footer-2026-identity")).toBe(await left(".bookmarks--page"));
        await expect.poll(() => room(row), { timeout: 10_000 }).toBeGreaterThan(1);

        await row.locator("a.bookmark:not(.bookmark--logo)").nth(1).click();
        await expect.poll(() => room(row), { timeout: 10_000 }).toBeGreaterThan(1);
        await page.evaluate(() => scrollBy(0, 700));
        const bar = page.locator(".bookmark-bar");
        await expect.poll(() => bar.isVisible()).toBe(true);
        expect(await room(bar)).toBeGreaterThan(1);

        await bar.locator(".bookmark--logo").click();
        await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
        expect(page.url()).not.toContain("#");
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // The scrolled copy is short, so the open bookmark needs its own share of height, not a few pixels.
  it("keeps the open bookmark clearly larger once the page is scrolled", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1200, height: 800 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      await page.locator(".bookmarks--page a.bookmark:not(.bookmark--logo)").first().click();
      await page.evaluate(() => scrollBy(0, 700));
      const bar = page.locator(".bookmark-bar");
      const height = (selector: string) =>
        bar
          .locator(selector)
          .first()
          .evaluate((link) => (link as HTMLElement).offsetHeight);
      await expect
        .poll(
          async () =>
            (await height("[aria-current]")) / (await height("a.bookmark:not([aria-current])")),
          { timeout: 5000 },
        )
        .toBeGreaterThan(1.1);
    } finally {
      await browser.close();
    }
  }, 30_000);
});
