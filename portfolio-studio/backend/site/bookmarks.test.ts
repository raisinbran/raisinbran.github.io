import { createReadStream, existsSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import path from "node:path";
import { _electron as electron, type Locator } from "playwright";
import { describe, expect, it } from "vitest";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");

const openHome = (file = "index.html") =>
  electron.launch({
    // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
    chromiumSandbox: true,
    args: [path.join(import.meta.dirname, "fixtures/open-page.js"), path.join(repositoryDir, file)],
  });

/** The default one second is too short for an animation on a busy Mac runner. */
const settled = <T>(read: () => T) => expect.poll(read, { timeout: 10_000 });

/** How many moves js/bookmarks.js has under way. The styles' own transitions don't count. */
const gliding = () =>
  document
    .getAnimations()
    .filter((one) => one.constructor === Animation)
    .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length;

/** The home page's own bookmarks. Photography's times and their two neighbors show only with it. */
const BOOKMARK = "a.bookmark:not(.bookmark--logo, .bookmark--time, .bookmark--group)";
/** Every bookmark of a computer's row: the projects, the times of day and the archive. */
const UNITS = "a.bookmark:not(.bookmark--logo, .bookmark--photography, .bookmark--group)";

/** Waits until nothing in `part` moves any more. */
const atRest = async (part: Locator) => {
  await settled(() =>
    part.evaluate(
      (one) =>
        one
          .getAnimations({ subtree: true })
          .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
    ),
  ).toBe(0);
  // An animation can be over before the frame that shows its end.
  await part.evaluate(
    () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done))),
  );
};

describe("project bookmarks on the Home page", () => {
  // The row is the page's menu: a choice must open that project alone, and Back must undo it
  // instead of leaving the site.
  it("starts with nothing open, opens the chosen project and follows Back and the logo", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      // Wide enough for the logo bookmark, which the test window is not by default.
      await page.setViewportSize({ width: 1280, height: 800 });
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
                [
                  ...row.querySelectorAll(
                    ":is(.bookmark-short, .bookmark-text, .bookmark-text span)",
                  ),
                ].every((title) => getComputedStyle(title).color === "rgb(255, 255, 255)"),
              ),
          { timeout: 10_000 },
        )
        .toBe(true);
      const second = page.locator(`.bookmarks ${BOOKMARK}`).nth(1);
      const id = (await second.getAttribute("href"))!.split("#")[1];

      await second.click();
      await settled(open).toEqual([id]);
      expect(page.url()).toContain(`index.html#${id}`);
      expect(await second.getAttribute("aria-current")).toBe("true");

      // A link within the page is not a choice of project.
      await page.evaluate(() => (location.hash = "main"));
      await settled(open).toEqual([id]);
      await page.evaluate(() => history.back());

      await page.evaluate(() => history.back());
      await settled(open).toEqual([]);

      await second.click();
      await page.locator(".bookmarks .bookmark--logo").first().click();
      await settled(open).toEqual([]);
      expect(page.url()).not.toContain("#");
    } finally {
      await browser.close();
    }
  }, 60_000);

  // The archive is part of the same page: its projects may not look or act like a page of their own.
  it("opens an archive project like any other", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const row = page.locator(".bookmarks--page");
      const look = async (link: ReturnType<typeof row.locator>) => {
        const id = (await link.getAttribute("href"))!.slice(1);
        await link.click();
        await settled(() =>
          page
            .locator("#pilot-projects details[open]")
            .evaluateAll((all) => all.map((one) => one.id)),
        ).toEqual([id]);
        expect(page.url()).toContain(`index.html#${id}`);
        // The bookmark has its final size once nothing in the row moves any more.
        await settled(() =>
          row.evaluate(
            (all) =>
              all
                .getAnimations({ subtree: true })
                .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
          ),
        ).toBe(0);
        return page.evaluate((open) => {
          const box = (element: Element) => element.getBoundingClientRect();
          const bookmark = box(document.querySelector(".bookmarks--page [aria-current]")!);
          const body = box(document.getElementById(open)!.querySelector(".project-body")!);
          const { left, width, top } = body;
          return {
            bookmark: { width: bookmark.width, bottom: bookmark.bottom },
            project: { left, width, top },
          };
        }, id);
      };
      const current = await look(row.locator(`${BOOKMARK}`).first());
      for (const link of await row.locator("a.bookmark--archive").all()) {
        const archived = await look(link);
        expect(archived.project).toEqual(current.project);
        expect(archived.bookmark.bottom).toBeCloseTo(current.bookmark.bottom, 0);
        // Three times its own closed width, so two thirds of a project's.
        expect(archived.bookmark.width / current.bookmark.width).toBeCloseTo(2 / 3, 1);
      }
    } finally {
      await browser.close();
    }
  }, 60_000);

  // Links to these pages are out in the world, and Studio can move a project between them.
  it("leads the old project pages to the same project on the main page", async () => {
    const server = createServer((request, response) => {
      const { pathname } = new URL(request.url!, "http://localhost");
      const file = path.join(
        repositoryDir,
        decodeURIComponent(pathname).replace(/\/$/, "/index.html"),
      );
      if (!existsSync(file)) return void response.writeHead(404).end();
      const type = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript" };
      response.setHeader(
        "Content-Type",
        type[path.extname(file) as keyof typeof type] ?? "application/octet-stream",
      );
      createReadStream(file).pipe(response);
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    const site = `http://127.0.0.1:${(server.address() as AddressInfo).port}/`;
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      const open = () =>
        page.locator("details[open]").evaluateAll((items) => items.map((item) => item.id));
      for (const [address, id] of [
        ["engineeringdesign.html#collapseBolt", "collapseBolt"],
        ["creativedesign.html#collapseID", "collapseID"],
        // A project that has moved since the link was made.
        ["engineeringdesign.html#collapseArt", "collapseArt"],
        ["creativedesign.html", ""],
        ["photography.html", "photography"],
      ]) {
        await page.goto("about:blank");
        await page.goto(site + address).catch(() => undefined);
        await settled(() => page.url()).toBe(site + (id && `#${id}`));
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        await settled(open).toEqual(id ? [id] : []);
      }
    } finally {
      await browser.close();
      server.close();
    }
  }, 60_000);

  // The bar never grows under the pointer, and the row of a project's page is the bar as it rests.
  it("keeps the row and the bar at one size under the pointer", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      await page.locator(`.bookmarks--page ${BOOKMARK}`).first().click();
      // The page's height is compared below, so the row must have finished its move.
      await settled(() =>
        page
          .locator(".bookmarks--page")
          .evaluate(
            (row) =>
              row
                .getAnimations()
                .filter((one) => one.effect?.getComputedTiming().iterations !== Infinity).length,
          ),
      ).toBe(0);
      await page.mouse.move(600, 700);
      await atRest(page.locator(".bookmarks--page"));
      await page.evaluate(() => scrollTo(0, 700));
      const strip = page.locator(".bookmark-bar .bookmarks");
      const tall = (part: typeof strip) =>
        part.evaluate((element) => (element as HTMLElement).offsetHeight);
      const height = () => tall(strip);
      const open = strip.locator("[aria-current]");
      const closed = strip
        .locator(
          "a.bookmark:not([aria-current], .bookmark--logo, .bookmark--time, .bookmark--group)",
        )
        .first();
      const slow = { timeout: 15_000 };
      await expect.poll(height, slow).toBe(218);
      const pageHeight = () => page.evaluate(() => document.documentElement.scrollHeight);
      const before = await pageHeight();

      // A hand is never quite still. Photos that load late move the page, and Chromium then
      // forgets a pointer that does not move again.
      let step = 0;
      const pointing = async (part: typeof strip) => {
        await page.mouse.move(600 + (step = 1 - step), 100);
        return tall(part);
      };
      const resting = { open: await tall(open), closed: await tall(closed) };
      await expect.poll(() => pointing(strip), slow).toBe(218);
      await expect.poll(() => pointing(open), slow).toBe(resting.open);
      await expect.poll(() => pointing(closed), slow).toBe(resting.closed);
      expect(await pageHeight()).toBe(before);

      const link = await closed.boundingBox();
      await page.mouse.click(link!.x + link!.width / 2, 100);
      await expect.poll(height, slow).toBe(218);
      const top = await page
        .locator("#pilot-projects")
        .evaluate((element) => element.getBoundingClientRect().top);
      expect(top).toBeGreaterThanOrEqual(218);

      await page.evaluate(() =>
        addEventListener("pointermove", (event) =>
          Object.assign(window, { pointerAt: event.clientY }),
        ),
      );
      await page.mouse.move(600, 700);
      // Two moves within one frame would count as one, and the pointer would never leave.
      await expect.poll(() => page.evaluate("window.pointerAt"), slow).toBe(700);
      await expect.poll(() => pointing(strip), slow).toBe(218);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // At home the small pictures only choose, and the large one opens. With a project open they stay
  // on the screen, and one tap opens another.
  it.each([
    { name: "upright", width: 390, height: 844 },
    { name: "sideways", width: 844, height: 390 },
  ])(
    "lets a phone held $name choose by small pictures and keeps them below an open project",
    async ({ width, height }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const small = page.locator(`.bookmarks--page ${BOOKMARK}`);
        const large = page.locator(".bookmark-stage");
        const logo = page.locator(".bookmark-select-logo");
        const title = async (at: number) => {
          return (await small.nth(at).locator(".bookmark-text").textContent())!;
        };
        const shown = async () =>
          (await page.locator(".bookmark-stage-title").textContent())!.trim();
        const idAt = async (at: number) => (await small.nth(at).getAttribute("href"))!.slice(1);
        const open = () =>
          page
            .locator("#pilot-projects details[open]")
            .evaluateAll((items) => items.map((item) => item.id));
        // Between home and a project the large picture glides to its new place.
        const still = () => settled(() => page.evaluate(gliding)).toBe(0);
        /** The bookmarks at the bottom of the screen, all of them on it. */
        const seen = () =>
          small.evaluateAll((all) =>
            all
              .map((one) => one.getBoundingClientRect())
              .every((box) => {
                const isWide = box.left >= 0 && box.right <= innerWidth;
                return isWide && box.bottom <= innerHeight && box.top > innerHeight - 90;
              }),
          );
        // As on a computer, there is no navigation bar: its logo is beside the name.
        expect(await page.locator(".site-nav-2026").isVisible()).toBe(false);
        expect(await page.locator(".home-logo").isVisible()).toBe(true);
        expect(await logo.isVisible()).toBe(false);
        const name = page.getByRole("heading", { level: 1 });
        expect((await name.boundingBox())!.height).toBeGreaterThan(20);
        const grape = (selector: string) =>
          page.locator(`${selector} img`).evaluate((image) => getComputedStyle(image).width);
        expect(await grape(".bookmark-select-logo")).toBe(await grape(".home-logo"));

        await small.nth(1).click();
        expect(await shown()).toBe(await title(1));
        expect(await open()).toEqual([]);
        await large.click();
        await settled(open).toEqual([await idAt(1)]);
        await still();
        expect(await large.isVisible()).toBe(false);
        expect(await logo.isVisible()).toBe(true);
        await settled(seen).toBe(true);
        // The project starts at the top of the screen, under its bookmark's title.
        const top = () =>
          page.locator("#pilot-projects").evaluate((all) => {
            const lead = all.querySelector("[open] .project-lead")!;
            return [scrollY, lead.checkVisibility() && lead.textContent];
          });
        expect(await top()).toEqual([0, await title(1)]);

        // One tap, from wherever the page is scrolled to.
        await page.evaluate(() => scrollTo(0, 700));
        await settled(seen).toBe(true);
        await small.nth(2).click();
        await settled(open).toEqual([await idAt(2)]);
        expect(await top()).toEqual([0, await title(2)]);

        // The page's end stays clear of the bookmarks.
        const room = () =>
          page.evaluate(() => {
            // Each time again: photos that load late make the page longer.
            scrollTo(0, document.documentElement.scrollHeight);
            const box = (selector: string) =>
              document.querySelector(selector)!.getBoundingClientRect();
            return box(".bookmark-select").top - box(".footer-2026-social").bottom;
          });
        await settled(room).toBeGreaterThanOrEqual(0);

        // Back twice returns to the first load, with the large picture in the page again.
        await page.evaluate(() => history.back());
        await settled(open).toEqual([await idAt(1)]);
        await page.evaluate(() => history.back());
        await settled(() => large.isVisible()).toBe(true);
        expect(await logo.isVisible()).toBe(false);
        await page.evaluate(() => history.forward());
        await settled(open).toEqual([await idAt(1)]);
        await logo.click();
        await settled(() => large.isVisible()).toBe(true);
        await still();
        expect(page.url()).not.toContain("#");

        // From the keyboard there is nothing to try out first: Enter opens.
        await small.nth(3).focus();
        expect(await shown()).toBe(await title(3));
        await page.keyboard.press("Enter");
        await settled(open).toEqual([await idAt(3)]);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  it("follows a finger along the small pictures and across the large one", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 390, height: 844 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const small = page.locator(`.bookmarks--page ${BOOKMARK}`);
      const shown = () =>
        small.evaluateAll((all) => all.findIndex((one) => one.classList.contains("is-shown")));
      const drag = async (from: number, to: number, y: number) => {
        await page.mouse.move(from, y);
        await page.mouse.down();
        await page.mouse.move(to, y, { steps: 10 });
        await page.mouse.up();
      };
      const start = (await small.nth(1).boundingBox())!;
      const end = (await small.nth(6).boundingBox())!;
      await drag(start.x + 5, end.x + 5, start.y + 40);
      expect(await shown()).toBe(6);
      await drag(300, 100, 300);
      expect(await shown()).toBe(7);
      await drag(100, 300, 300);
      expect(await shown()).toBe(6);
      // None of that was a choice.
      expect(page.url()).not.toContain("#");
    } finally {
      await browser.close();
    }
  }, 60_000);

  it.each([true, false])(
    "turns the large picture by itself until the first touch, less motion wanted: %s",
    async (lessMotion) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width: 390, height: 844 });
        await page.emulateMedia({ reducedMotion: lessMotion ? "reduce" : "no-preference" });
        await page.reload();
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const title = page.locator(".bookmark-stage-title").first();
        const first = await title.textContent();
        if (!lessMotion) await settled(() => title.textContent()).not.toBe(first);
        else {
          await page.waitForTimeout(3500);
          expect(await title.textContent()).toBe(first);
        }
        await page.mouse.click(5, 5);
        const touched = await title.textContent();
        await page.waitForTimeout(3500);
        expect(await title.textContent()).toBe(touched);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // Studio can add projects: every one has to stay wide enough to touch, on the smallest phones too.
  it.each([
    { width: 320, height: 568, added: 0 },
    { width: 360, height: 640, added: 0 },
    { width: 430, height: 932, added: 0 },
    { width: 320, height: 568, added: 4 },
    { width: 390, height: 844, added: 4 },
    { width: 844, height: 390, added: 6 },
  ])(
    "fits every small picture on a $width by $height phone with $added more projects",
    async ({ width, height, added }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.addInitScript((count) => {
          document.addEventListener("readystatechange", () => {
            if (document.readyState !== "interactive") return;
            for (const link of [
              ...document.querySelectorAll("a.bookmark:not(.bookmark--group)"),
            ].slice(0, count)) {
              const id = link.getAttribute("href")!.split("#")[1];
              const project = document.getElementById(id)!;
              const copy = project.cloneNode(true) as HTMLElement;
              copy.id = `${id}-more`;
              project.after(copy);
              const more = link.cloneNode(true) as HTMLElement;
              more.setAttribute("href", `#${id}-more`);
              document.querySelector(".bookmark--photography")!.before(more);
            }
          });
        }, added);
        await page.reload();
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const measure = () =>
          page.locator(".bookmark-select").evaluate((element, bookmark) => {
            const small = [...element.querySelectorAll(bookmark)];
            const boxes = small.map((one) => one.getBoundingClientRect());
            const stage = element.querySelector(".bookmark-stage")!.getBoundingClientRect();
            const words = element.querySelector(".bookmark-stage-text")!.getBoundingClientRect();
            const width = (one: Element) => parseFloat(getComputedStyle(one).width);
            const [project] = small.filter(
              (one) => !one.matches(".is-shown, .bookmark--photography, .bookmark--archive"),
            );
            const share = (selector: string) =>
              [...element.querySelectorAll(selector)].map((one) => width(one) / width(project));
            return {
              count: small.length,
              isWithin: boxes.every((box) => box.left >= 0 && box.right <= innerWidth),
              narrowest: Math.min(...boxes.map((box) => box.width)),
              wordsInside: words.top > stage.top - 1 && words.bottom < stage.bottom + 1,
              photography: share(".bookmark--photography")[0],
              archive: share(".bookmark--archive"),
              icons: small.filter((one) => {
                const icon = one.querySelector(".bookmark-icon")!.getBoundingClientRect();
                const edge = one.getBoundingClientRect();
                return icon.width >= 16 && icon.left > edge.left && icon.right < edge.right;
              }).length,
              bottom: Math.max(...boxes.map((box) => box.bottom)),
            };
          }, BOOKMARK);
        const check = async (isOpen: boolean) => {
          const found = await measure();
          expect(found.count).toBe(10 + added);
          expect(found.narrowest).toBeGreaterThanOrEqual(added || isOpen ? 18 : 20);
          // Below a project they stay in one line, which scrolls where there are too many.
          if (!isOpen || !added) expect(found.isWithin).toBe(true);
          expect(found.bottom).toBeLessThanOrEqual(height);
          // One width for all, on a second line too, except Photography: it is another kind of work.
          expect(found.photography).toBeCloseTo(1.5, 1);
          for (const share of found.archive) expect(share).toBeCloseTo(1, 1);
          expect(found.icons).toBe(10 + added);
          if (!isOpen) expect(found.wordsInside).toBe(true);
        };
        await page.waitForFunction(() => innerWidth <= 720 || innerHeight <= 500);
        await check(false);
        await page.locator(".bookmark-stage").click();
        await page.waitForFunction(() => document.querySelector(".has-open-project"));
        await settled(() => page.evaluate(gliding)).toBe(0);
        await check(true);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  it("lists every bookmark as a readable link on a phone without the script", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 320, height: 640 });
      await page.route("**/bookmarks.js*", (route) => route.abort());
      await page.reload();
      const links = page.locator(`.bookmarks ${BOOKMARK}`);
      expect(await links.count()).toBe(10);
      await settled(() => links.last().isVisible()).toBe(true);
      for (const link of await links.all()) {
        const box = (await link.boundingBox())!;
        expect(box.height).toBeGreaterThanOrEqual(48);
        expect(
          await link.locator(".bookmark-text").evaluate((text) => {
            const range = document.createRange();
            range.selectNodeContents(text);
            return range.getClientRects().length;
          }),
        ).toBe(1);
      }
    } finally {
      await browser.close();
    }
  }, 60_000);

  it.each([
    { width: 320, height: 454 },
    { width: 375, height: 553 },
    { width: 390, height: 664 },
    { width: 430, height: 932 },
    { width: 844, height: 390 },
    { width: 744, height: 1059 },
    { width: 820, height: 1106 },
    { width: 1024, height: 692 },
    { width: 1130, height: 760 },
  ])(
    "fills a phone's or tablet's screen of $width x $height px without scrolling",
    async (size) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const look = () =>
          page.evaluate(() => {
            const page = document.scrollingElement!;
            const box = (selector: string) =>
              document.querySelector(selector)!.getBoundingClientRect();
            return {
              scrolls: [page.scrollWidth > innerWidth, page.scrollHeight > innerHeight],
              footerEnd: Math.round(box(".footer-2026").bottom),
              pictureHeight: box(".bookmark-stage").height,
              buttonHeight: box(".footer-2026-social").height,
            };
          });
        const seen = await look();
        expect(seen).toMatchObject({ scrolls: [false, false], footerEnd: size.height });
        expect(seen.pictureHeight).toBeGreaterThanOrEqual(150);
        expect(seen.buttonHeight).toBeGreaterThanOrEqual(42);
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
      const projects = page.locator(`.bookmarks--page ${BOOKMARK}:not(.bookmark--photography)`);
      for (let at = 0; at < (await projects.count()); at++) {
        await page.evaluate(() => (location.hash = ""));
        await page
          .locator(".bookmark-select-logo")
          .evaluate((logo) => (logo as HTMLElement).click());
        await page.waitForFunction(() => !document.querySelector(".has-open-project"));
        await settled(() => page.evaluate(gliding)).toBe(0);
        await projects.nth(at).click();
        await page.locator(".bookmark-stage").click();
        await page.waitForFunction(() => document.querySelector(".has-open-project"));
        await settled(() => page.evaluate(gliding)).toBe(0);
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

  // A title that sticks out of its bookmark is cut off.
  it.each([
    { width: 1131, height: 501 },
    { width: 1366, height: 625 },
    { width: 1400, height: 800 },
  ])(
    "gives a $width px wide screen the logo beside the name, and room for every title",
    async ({ width, height }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const row = page.locator(".bookmarks--page");
        /** The titles in sight with no room at an edge of their bookmark, and how large they are. */
        const tight = (container: typeof row) =>
          container
            .locator(`${BOOKMARK} > :is(.bookmark-short, .bookmark-text)`)
            .evaluateAll((titles) =>
              titles
                .filter((title) => parseFloat(getComputedStyle(title).opacity) > 0)
                .flatMap((title) => {
                  const edge = title.closest("a")!.getBoundingClientRect();
                  const range = document.createRange();
                  range.selectNodeContents(title);
                  const room = Math.min(
                    ...[...range.getClientRects()].flatMap((line) => [
                      line.left - edge.left,
                      edge.right - line.right,
                      line.top - edge.top,
                      edge.bottom - line.bottom,
                    ]),
                  );
                  const { fontSize } = getComputedStyle(title);
                  return room > 1
                    ? []
                    : [`${title.textContent}: ${fontSize}, ${edge.width} px wide, ${room} px free`];
                }),
            );
        expect(await page.locator(".site-nav-2026").isVisible()).toBe(false);
        // At home the logo stands beside the large name, not in the row. The bookmark for it has
        // no name, and is for the pages of projects.
        expect(await row.locator(".bookmark--logo").isVisible()).toBe(false);
        const name = page.getByRole("heading", { level: 1 });
        expect((await name.boundingBox())!.height).toBeGreaterThan(30);
        expect(await row.locator(".bookmark-name").count()).toBe(0);
        const left = (selector: string) =>
          page.locator(selector).evaluate((element) => element.getBoundingClientRect().left);
        expect(await left(".site-section-intro > .home-logo")).toBe(await left(".bookmarks--page"));
        expect(await left(".footer-2026-identity")).toBe(await left(".bookmarks--page"));
        await settled(() => tight(row)).toEqual([]);

        await row.locator(BOOKMARK).nth(1).click();
        await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(true);
        await settled(() => tight(row)).toEqual([]);
        // An open archive bookmark leaves the others the least room.
        await row.locator("a.bookmark--archive").last().click();
        await settled(() => tight(row)).toEqual([]);
        await atRest(page.locator(".bookmarks--page"));
        await page.evaluate(() => scrollBy(0, 700));
        const bar = page.locator(".bookmark-bar");
        await settled(() => bar.isVisible()).toBe(true);
        await settled(() => tight(bar)).toEqual([]);
        // The bar takes over from the row while the page scrolls, so its titles must look the same.
        const lines = (container: typeof row) =>
          container
            .locator(`${BOOKMARK} > :is(.bookmark-short, .bookmark-text)`)
            .evaluateAll((titles) =>
              titles.map((title) => {
                // The load bloom leaves a box around the row's own words.
                let words: Node = title;
                while (words.firstChild) words = words.firstChild;
                const range = document.createRange();
                range.selectNodeContents(words);
                return range.getClientRects().length;
              }),
            );
        expect(await lines(bar)).toEqual(await lines(row));

        await bar.locator(".bookmark--logo").click();
        await settled(() => page.evaluate(() => scrollY)).toBe(0);
        expect(page.url()).not.toContain("#");
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // Home is one screen of very large bookmarks. Opening a project changes the row's height and
  // nothing else about it: the name, the row's place and its width stay.
  it.each([
    { width: 1131, height: 501 },
    { width: 1280, height: 585 },
    { width: 1366, height: 625 },
    { width: 1440, height: 900 },
    { width: 1920, height: 950 },
    { width: 2560, height: 1300 },
  ])(
    "fills a $width x $height px window with bookmarks, without scrolling",
    async (size) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const look = () =>
          page.evaluate(() => {
            const page = document.scrollingElement!;
            const box = (selector: string) =>
              document.querySelector(selector)!.getBoundingClientRect();
            const row = box(".bookmarks--page");
            const name = box("h1");
            return {
              scrolls: [page.scrollWidth > innerWidth, page.scrollHeight > innerHeight],
              footerEnd: Math.round(box(".footer-2026").bottom),
              share: row.height / innerHeight,
              kept: [name.left, name.top, name.height, row.left, row.top, row.width],
              hasByline: document.querySelector(".site-section-description")!.checkVisibility(),
            };
          });
        const home = await look();
        expect(home).toMatchObject({ scrolls: [false, false], footerEnd: size.height });
        expect(home.share).toBeGreaterThan(size.height < 600 ? 0.65 : 0.75);
        expect(home.hasByline).toBe(true);

        await page.locator(`.bookmarks--page ${BOOKMARK}`).first().click();
        await settled(async () => (await look()).share).toBeLessThan(0.5);
        const open = await look();
        expect(open.kept).toEqual(home.kept);
        expect(open.hasByline).toBe(false);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // Uneven bookmarks look like a mistake: every closed one has the same width.
  it.each([
    { width: 1131, height: 501 },
    { width: 1440, height: 900 },
    { width: 1920, height: 1080 },
  ])(
    "gives every closed bookmark the same width on a $width px wide screen",
    async (size) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        // Projects and times of day have one width, and the archive's two bookmarks two thirds of it.
        const widths = (container: string) =>
          page.locator(container).evaluate((row) => {
            const of = (selector: string) =>
              [...row.querySelectorAll(selector)].map((one) =>
                parseFloat(getComputedStyle(one).width),
              );
            const closed =
              "a.bookmark:not([aria-current], .bookmark--logo, .bookmark--photography, .bookmark--group)";
            return {
              same: of(`${closed}:not(.bookmark--archive)`),
              archive: of(`${closed}.bookmark--archive`),
            };
          });
        const check = async (container: string) => {
          const uneven = async () => {
            const { same, archive } = await widths(container);
            return Math.max(
              ...same.map((one) => Math.abs(one - same[0])),
              ...archive.map((one) => Math.abs(one - (same[0] * 2) / 3)),
            );
          };
          await settled(uneven).toBeLessThan(0.5);
        };
        await check(".bookmarks--page");
        await page.locator(`.bookmarks--page ${BOOKMARK}`).first().click();
        await check(".bookmarks--page");
        // On a project's page the logo bookmark is as wide as a closed one.
        const logoGap = () =>
          page.evaluate(() => {
            const width = (selector: string) =>
              parseFloat(
                getComputedStyle(document.querySelector(".bookmarks--page " + selector)!).width,
              );
            return Math.abs(width(".bookmark--logo") - width("a.bookmark--time"));
          });
        await settled(logoGap).toBeLessThan(1);
        // While the row still gets shorter, the page moves up again under a visitor who scrolls.
        await atRest(page.locator(".bookmarks--page"));
        await page.evaluate(() => scrollBy(0, 700));
        await settled(() => page.locator(".bookmark-bar").isVisible()).toBe(true);
        await check(".bookmark-bar .bookmarks");
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // Under the pointer a bookmark grows, and choosing it must not then change any width again.
  it.each([
    { width: 1131, height: 640 },
    { width: 1440, height: 900 },
  ])(
    "gives a hovered bookmark at $width px the width of an open one",
    async (size) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
        const row = page.locator(".bookmarks--page");
        const links = row.locator(UNITS);
        const widths = async (container = row) => {
          await atRest(container);
          return container
            .locator(UNITS)
            .evaluateAll((all) => all.map((one) => Math.round(one.getBoundingClientRect().width)));
        };
        await page.mouse.move(5, 5);
        const rest = await widths();
        for (const at of [0, 3, 6, 8, 10]) {
          await page.evaluate(() => (location.hash = ""));
          // A bookmark that still moves may leave the pointer to the one beside it.
          await atRest(row);
          await links.nth(at).hover();
          await settled(() => links.nth(at).evaluate((one) => one.matches(".is-wide"))).toBe(true);
          // As when another window comes to the front, or this one gets another size.
          await page.evaluate(() => {
            (document.activeElement as HTMLElement).blur();
            dispatchEvent(new Event("resize"));
          });
          const hovered = await widths();
          // Three times its width with none wide.
          const most = 3 * rest[at];
          expect(
            Math.abs(hovered[at] - most),
            `${hovered} at ${at}, ${rest} at rest`,
          ).toBeLessThanOrEqual(2);
          // A time of day opens Photography, where the time in view is the open one.
          if (at === 8) continue;
          await links.nth(at).click();
          await page.mouse.move(5, 5);
          // Choosing it leaves each bookmark its share, though the logo bookmark now takes room.
          const share = (all: number[]) => all.map((one) => one / all.reduce((a, b) => a + b, 0));
          const chosen = share(await widths());
          share(hovered).forEach((one, index) => expect(chosen[index]).toBeCloseTo(one, 2));
          await atRest(page.locator(".bookmarks--page"));
          await page.evaluate(() => scrollTo(0, 700));
          const bar = page.locator(".bookmark-bar");
          await settled(() => bar.isVisible()).toBe(true);
          const barred = share(await widths(bar));
          share(hovered).forEach((one, index) => expect(barred[index]).toBeCloseTo(one, 2));
          await page.evaluate(() => scrollTo(0, 0));
        }
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // The open bookmark and the one under the pointer are both wide, on a page of a project too.
  it("keeps the open bookmark wide while another is hovered, each a quarter of the row", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const row = page.locator(".bookmarks--page");
      const links = row.locator(UNITS);
      await links.nth(0).click();
      // The row gets much shorter now. A pointer that goes to a bookmark before that can end up below
      // the row, and then rightly widens nothing.
      await atRest(row);
      await links.nth(5).hover();
      await atRest(row);
      const read = () =>
        links.evaluateAll((all) => all.map((one) => one.getBoundingClientRect().width));
      // The logo bookmark counts as a closed one. A wide bookmark is three times its share of the row,
      // without the three gaps of 26 px between the groups. With two wide those gaps are 8 px, the
      // archive's two keep the width that they have with one wide, and the other nine share the rest.
      // The widths are polled: a slow machine can start the change after the first check for rest.
      const shares = 12 + 1 / 3;
      const room = 1220 - 3 * 26;
      const wide = (3 / shares) * room;
      const archive = ((2 / 3) * (shares - 3) * room) / (shares * (shares - 1));
      const ratio = wide / ((1220 - 3 * 8 - 2 * wide - 2 * archive) / 9);
      await settled(async () => {
        const all = await read();
        return Math.round((all[0] / all[2]) * 10) / 10;
      }).toBe(Math.round(ratio * 10) / 10);
      const widths = await read();
      expect(widths[5]).toBeCloseTo(widths[0], 0);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // Words that jump to other lines or change size while the widths move are disorienting.
  it.each([
    { width: 1131, height: 640 },
    { width: 1440, height: 900 },
  ])(
    "keeps every title as it is while bookmarks change width at $width px",
    async (size) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
        await page.evaluate(() => document.fonts.ready);
        // The load bloom colors the letters one by one, and ends without a trace.
        await settled(() => page.locator(".bookmarks--page [style*=color]").count()).toBe(0);
        await page.evaluate((titles) => {
          const row = document.querySelector(".bookmarks--page")!;
          /** The number of lines, and whether each stands in the middle of the bookmark. */
          const look = () =>
            [...row.querySelectorAll<HTMLElement>(titles)].map((title) => {
              // The full title is out of sight in a closed bookmark, and may not get other lines there.
              if (title.matches(".bookmark-text"))
                return `${title.textContent}: ${title.offsetWidth}`;
              // A shared word moves on its way to the full title, by design.
              if (title.querySelector(".shared")) return "moves by design";
              const edge = title.closest("a")!.getBoundingClientRect();
              const range = document.createRange();
              range.selectNodeContents(title);
              const lines = [...range.getClientRects()].map((line) =>
                // In half pixels, since the middle of a bookmark is often between two.
                [
                  line.left + line.right - edge.left - edge.right,
                  edge.bottom - line.bottom,
                  line.width,
                ].map((one) => Math.abs(Math.round(one))),
              );
              // A title may get a little smaller, but never moves off the middle or to more lines.
              return JSON.stringify(lines.map(([middle]) => middle > 2));
            });
          const first = look();
          const seen = { frames: 0, widths: new Set<number>(), changed: new Set<string>() };
          const watch = () => {
            seen.frames++;
            seen.widths.add(Math.round(row.querySelector(".bookmark--time")!.clientWidth));
            look().forEach((now, at) => {
              if (now !== first[at]) seen.changed.add(`${first[at]} became ${now}`);
            });
            requestAnimationFrame(watch);
          };
          watch();
          Object.assign(window, { seen });
        }, `${BOOKMARK} > :is(.bookmark-short, .bookmark-text)`);
        const links = page.locator(`.bookmarks--page ${BOOKMARK}`);
        const across = async () => {
          for (const link of await links.all()) {
            // Photography's one bookmark is for phones.
            const box = await link.boundingBox();
            if (!box?.width) continue;
            await page.mouse.move(box.x + box.width / 2, box.y + 60, { steps: 3 });
            await page.waitForTimeout(150);
          }
        };
        await across();
        for (const at of [0, 5, 9, 2]) {
          await links.nth(at).click();
          await page.waitForTimeout(500);
        }
        await across();
        await page.locator(".bookmarks--page .bookmark--logo").click();
        await page.waitForTimeout(500);
        const seen = await page.evaluate(() => {
          const { frames, widths, changed } = (
            window as unknown as {
              seen: { frames: number; widths: Set<number>; changed: Set<string> };
            }
          ).seen;
          return { frames, widths: widths.size, changed: [...changed] };
        });
        expect(seen.changed).toEqual([]);
        // Otherwise nothing was seen on its way.
        expect(seen.frames).toBeGreaterThan(50);
        expect(seen.widths).toBeGreaterThan(5);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // The full title takes the closed one's place, so neither it nor the icon may be seen to move.
  it.each([
    { width: 1131, height: 640 },
    { width: 1440, height: 900 },
  ])(
    "keeps every title and icon at its height and size, closed, hovered and open, at $width px",
    async (size) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize(size);
        await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
        await page.evaluate(() => document.fonts.ready);
        await settled(() => page.locator(".bookmarks--page [style*=color]").count()).toBe(0);
        const row = page.locator(".bookmarks--page");
        const links = row.locator(UNITS);
        /**
         * Of each bookmark: how high its icon, closed title and full title end above its lower edge, how
         * far each is off its middle, and the size of both titles. And the lines of its full title.
         */
        await page.evaluate((units) => {
          const look = () =>
            [...document.querySelectorAll(`.bookmarks--page :is(${units})`)].map((link) => {
              const edge = link.getBoundingClientRect();
              const part = (box: DOMRect) => [
                edge.bottom - box.bottom,
                (box.left + box.right - edge.left - edge.right) / 2,
              ];
              const text = (selector: string) => {
                const title = link.querySelector(selector)!;
                // The load bloom leaves a box around the row's own words.
                let words: Node = title;
                // A title that shares a word with the other is in parts: all of it is measured.
                if (title.querySelector(".shared")) words = title;
                else while (words.firstChild) words = words.firstChild;
                const range = document.createRange();
                range.selectNodeContents(words);
                const whole = document.createRange();
                whole.selectNodeContents(title);
                const size = parseFloat(getComputedStyle(title).fontSize);
                return {
                  place: [...part(range.getBoundingClientRect()), size],
                  lines: title.querySelector(".shared")
                    ? new Set(
                        [...whole.getClientRects()]
                          .filter((box) => box.width > 1)
                          .map((box) => Math.round(box.bottom / 4)),
                      ).size
                    : Math.round(range.getBoundingClientRect().height / size / 1.15),
                };
              };
              const icon = part(link.querySelector(".bookmark-icon")!.getBoundingClientRect());
              const [short, full] = [text(".bookmark-short"), text(".bookmark-text")];
              // A second line may push the icon up.
              const isPushed = full.lines > 1 && link.matches(".is-wide, [aria-current]");
              return {
                icon: isPushed ? [] : icon,
                short: short.place,
                full: full.place,
                moves: link.classList.contains("has-shared"),
              };
            });
          const first = look();
          const seen = { most: 0, size: 0, frames: 0 };
          const watch = () => {
            seen.frames++;
            look().forEach((now, at) => {
              for (const part of ["icon", "short", "full"] as const) {
                // A shared word moves from the closed title to the full one, by design.
                if (part === "short" && now.moves) continue;
                now[part].forEach((one, kind) => {
                  const off = Math.abs(one - first[at][part][kind]);
                  const name = kind === 2 ? "size" : "most";
                  seen[name] = Math.max(seen[name], off);
                });
              }
            });
            requestAnimationFrame(watch);
          };
          watch();
          Object.assign(window, { first, seen });
        }, UNITS);
        type Places = { icon: number[]; short: number[]; full: number[]; moves: boolean }[];
        const first = await page.evaluate(() => (window as unknown as { first: Places }).first);
        // A closed title and the full one that replaces it end at the same height, in one size.
        for (const { short, full, moves } of first) {
          // A title in parts has an inline-block word, whose line box is a pixel or so off.
          expect(Math.abs(short[0] - full[0])).toBeLessThan(moves ? 2 : 0.5);
          expect(short[2]).toBe(full[2]);
        }
        /** The most that anything was off its place in any frame since the start. */
        const seen = () =>
          page.evaluate(
            () =>
              (window as unknown as { seen: { most: number; size: number; frames: number } }).seen,
          );
        const count = await links.count();
        const point = async (at: number) => {
          await atRest(row);
          await links.nth(at).hover();
          await settled(() => links.nth(at).evaluate((one) => one.matches(".is-wide"))).toBe(true);
          await atRest(row);
        };
        for (const at of [0, 4, count - 1]) await point(at);
        // By the keyboard too.
        await page.mouse.move(5, 5);
        await links.nth(1).focus();
        await page.keyboard.press("Tab");
        await atRest(row);
        await links.nth(1).click();
        await atRest(row);
        const { most, size: resized, frames } = await seen();
        expect(frames).toBeGreaterThan(50);
        expect(most).toBeLessThan(0.75);
        expect(resized).toBe(0);
        // With a project open and another bookmark hovered, the closed ones are at their narrowest.
        for (const at of [4, count - 1]) await point(at);
        const later = await seen();
        // Smaller letters end up to 1 px higher. Only a narrow window has no room for the usual size.
        expect(later.most).toBeLessThan(size.width > 1250 ? 0.75 : 1.5);
        if (size.width > 1250) expect(later.size).toBe(0);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // The logo bookmark comes in with the first project. Its room may not appear all at once.
  it("moves no bookmark at once when a project opens or closes", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const row = page.locator(".bookmarks--page");
      await atRest(row);
      /** How far the bookmarks are from where they were, before the first frame after a click. */
      const jump = (selector: string) =>
        row.evaluate(
          (one, { selector, units }) => {
            const lefts = () =>
              [...one.querySelectorAll(units)].map((link) => link.getBoundingClientRect().left);
            const before = lefts();
            one.querySelector<HTMLElement>(selector)!.click();
            return Math.max(...lefts().map((left, at) => Math.abs(left - before[at])));
          },
          { selector, units: UNITS },
        );
      expect(await jump(`${BOOKMARK}[href="#collapseBolt"]`)).toBeLessThan(1);
      await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(true);
      await atRest(row);
      expect(await jump(".bookmark--logo")).toBeLessThan(1);
      await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(false);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // The bar is a copy that takes the row's place on the way down. Nobody may see that happen.
  it.each([
    { width: 1131, height: 501, id: "collapseBolt" },
    { width: 1440, height: 900, id: "photography" },
  ])(
    "hands the row over to the bar without a jump, at $width px in $id",
    async ({ width, height, id }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
        await page.evaluate((id) => (location.hash = id), id);
        await page.mouse.move(5, 5);
        const row = page.locator(".bookmarks--page");
        await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(true);
        await atRest(row);
        const step = 10;
        const walk = (from: number, to: number) =>
          page.evaluate(
            async ({ from, to, step, units }) => {
              const bar = document.querySelector<HTMLElement>(".bookmark-bar")!;
              const content = document.getElementById("pilot-projects")!;
              /** The bookmarks in sight with their titles and icons, and the groups' names. */
              const look = () => {
                const list = bar.hidden ? document.querySelector(".bookmarks--page")! : bar;
                const parts = `:is(${units}), :is(${units}) > :is(.bookmark-short, .bookmark-icon), .group-label`;
                return [...list.querySelectorAll(parts)].map((one) => {
                  const { left, right, top, bottom } = one.getBoundingClientRect();
                  return { across: [left, right], down: [top, bottom] };
                });
              };
              const most = { across: 0, down: 0, content: 0 };
              const states = new Set<boolean>();
              const place = () => content.getBoundingClientRect().top + scrollY;
              const start = place();
              let last: ReturnType<typeof look> | undefined;
              const way = Math.sign(to - from) * step;
              for (let y = from; way > 0 ? y <= to : y >= to; y += way) {
                scrollTo(0, y);
                // The frame after the page has heard of the scroll.
                await new Promise((done) => requestAnimationFrame(() => setTimeout(done)));
                const now = look();
                states.add(bar.hidden);
                now.forEach((one, at) => {
                  for (const kind of ["across", "down"] as const)
                    one[kind].forEach((edge, side) => {
                      const was = last?.[at][kind][side] ?? edge;
                      most[kind] = Math.max(most[kind], Math.abs(edge - was));
                    });
                });
                most.content = Math.max(most.content, Math.abs(place() - start));
                last = now;
              }
              return { ...most, sawBoth: states.size === 2 };
            },
            { from, to, step, units: UNITS },
          );
        for (const [from, to] of [
          [0, 200],
          [200, 0],
        ]) {
          const seen = await walk(from, to);
          expect(seen.sawBoth).toBe(true);
          // Nothing moves sideways, or further than the page does.
          expect(seen.across).toBeLessThan(0.5);
          expect(seen.down).toBeLessThanOrEqual(step + 0.5);
          expect(seen.content).toBeLessThan(0.5);
        }
        // A browser scrolls before the page's scripts hear of it: the row waits where the bar will be.
        const top = await row.evaluate((one) => {
          scrollTo(0, 180);
          return one.getBoundingClientRect().top;
        });
        expect(top).toBe(14);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // A wheel scrolls the page under a pointer that stays on the row.
  it("keeps the bar's height and the wide bookmark as the bar arrives under a still pointer", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const row = page.locator(".bookmarks--page");
      await row.locator(BOOKMARK).first().click();
      await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(true);
      await atRest(row);
      // High enough to be over the bar as well.
      await page.mouse.move(760, 160);
      await settled(() => row.locator(".is-wide").count()).toBe(1);
      await atRest(row);
      const wide = await row.locator(".is-wide .bookmark-short").textContent();
      await page.evaluate(() => {
        const bar = document.querySelector<HTMLElement>(".bookmark-bar")!;
        const seen = { heights: [] as number[] };
        const watch = () => {
          if (!bar.hidden) {
            seen.heights.push(bar.offsetHeight);
          }
          requestAnimationFrame(watch);
        };
        watch();
        Object.assign(window, { seen });
      });
      for (let at = 0; at < 8; at++) {
        await page.mouse.wheel(0, 40);
        await page.waitForTimeout(60);
      }
      await settled(() => page.evaluate(() => scrollY)).toBe(320);
      // The bar would take the pointer for a new one within this time.
      await page.waitForTimeout(800);
      const { heights } = await page.evaluate(
        () => (window as unknown as { seen: { heights: number[] } }).seen,
      );
      expect(heights.length).toBeGreaterThan(5);
      expect(heights).toEqual(heights.toSorted((a, b) => b - a));
      expect(heights.at(-1)).toBe(228);
      // The same bookmark is still wide, and the bar grows once the pointer does move.
      const bar = page.locator(".bookmark-bar");
      expect(await bar.locator(".is-wide .bookmark-short").textContent()).toBe(wide);
      let side = 0;
      await settled(async () => {
        await page.mouse.move(760 + (side = 1 - side), 160);
        return bar.evaluate((one) => (one as HTMLElement).offsetHeight);
      }).toBe(228);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // Short titles are there to be large. A project without one still gets a title that fits.
  it.each([
    { width: 1131, size: 12 },
    { width: 1440, size: 14 },
  ])(
    "shows the short titles in one size of at least $size px at $width px",
    async ({ width, size }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height: 800 });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        // The archive's two, slimmer, may be smaller where their words need it.
        const sizes = (kind: string) =>
          page
            .locator(`.bookmarks--page ${BOOKMARK}:not(.bookmark--archive) > ${kind}`)
            .evaluateAll((all) => [
              ...new Set(all.map((one) => parseFloat(getComputedStyle(one).fontSize))),
            ]);
        await settled(async () => (await sizes(".bookmark-short")).length).toBe(1);
        const [short] = await sizes(".bookmark-short");
        expect(short).toBeGreaterThanOrEqual(size);
        expect(short).toBeLessThanOrEqual(16);

        // As the generator writes a title of several words without a short one.
        const long = page.locator(`.bookmarks--page ${BOOKMARK} > .bookmark-short`).first();
        await long.evaluate((one) => {
          one.textContent = "Positive Train Control and Signal Systems";
          one.classList.add("is-long");
          dispatchEvent(new Event("resize"));
        });
        // Narrower than 13 px where the longest word needs it.
        await settled(
          async () =>
            (await sizes(".bookmark-short.is-long")).length === 1 &&
            (await sizes(".bookmark-short.is-long"))[0] <= 13,
        ).toBe(true);
        expect(await sizes(".bookmark-short:not(.is-long)")).toEqual([short]);
        const cut = () => long.evaluate((one) => one.scrollWidth > one.parentElement!.clientWidth);
        await settled(cut).toBe(false);
      } finally {
        await browser.close();
      }
    },
    30_000,
  );

  // Closed bookmarks show short titles to the eye only: a link is always called by its full title.
  it("names every bookmark by its full title", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const row = page.locator(".bookmarks--page");
      const train = row.getByRole("link", {
        name: "Positive Train Control and Signal Systems",
        exact: true,
      });
      expect(await train.locator(".bookmark-short").textContent()).toBe("Trains");
      const shown = (part: string) =>
        train.locator(part).evaluate((one) => getComputedStyle(one).opacity);
      await settled(() => shown(".bookmark-short")).toBe("1");
      await settled(() => shown(".bookmark-text")).toBe("0");
      await train.click();
      await page.mouse.move(5, 5);
      // "Train" stays on the way to its place in the full title: the rest of the short one is gone.
      await settled(() => shown(".bookmark-short .rest")).toBe("0");
      await settled(() => shown(".bookmark-text")).toBe("1");
    } finally {
      await browser.close();
    }
  }, 30_000);

  // On a phone the picture chosen at home is the project's first photo, so it comes only once.
  it("shows a project's first photo once on a phone, and only in the gallery on a computer", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      const pictures = (id: string) =>
        page.evaluate((id) => {
          const project = document.getElementById(id)!;
          const seen = [...project.querySelectorAll("img")].filter((one) => one.checkVisibility());
          return seen.map((one) => one.getAttribute("src")).sort();
        }, id);
      const open = async (id: string, width: number, height: number) => {
        await page.setViewportSize({ width, height });
        await page.evaluate((id) => (location.hash = id), id);
        await page.waitForFunction((id) => document.getElementById(id)!.matches("[open]"), id);
      };
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const ids = await page
        .locator(`.bookmarks--page ${BOOKMARK}:not(.bookmark--photography)`)
        .evaluateAll((all) => all.map((one) => one.getAttribute("href")!.slice(1)));
      for (const id of ids) {
        await open(id, 1440, 900);
        expect(await page.locator(`#${id} .project-lead`).isVisible()).toBe(false);
        await settled(async () => (await pictures(id)).length).toBeGreaterThan(0);
        const computer = await pictures(id);
        await open(id, 390, 844);
        expect(await page.locator(`#${id} .project-lead`).isVisible()).toBe(true);
        // One project's bookmark has a photo of its own, which then comes first.
        const own = await page.locator(`#${id} .project-lead img`).getAttribute("src");
        const phone = [...new Set([...computer, own])].sort();
        await settled(() => pictures(id)).toEqual(phone);
      }
    } finally {
      await browser.close();
    }
  }, 60_000);

  // Nobody should have to turn their head to read a title.
  it.each([
    { name: "a phone held upright", width: 390, height: 844 },
    { name: "a phone held sideways", width: 844, height: 390 },
    { name: "a small computer", width: 1131, height: 640 },
    { name: "a large computer", width: 1440, height: 900 },
  ])(
    "shows no rotated text on $name",
    async ({ width, height }) => {
      const browser = await openHome();
      try {
        const page = await browser.firstWindow();
        await page.setViewportSize({ width, height });
        await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
        const rotated = () =>
          page.evaluate(() => {
            const turned = (element: Element | null): boolean =>
              !!element &&
              (Math.abs(new DOMMatrix(getComputedStyle(element).transform).b) > 0.01 ||
                turned(element.parentElement));
            // Text for screen readers is cut to one pixel, and so is all that is in it.
            const shown = (element: Element | null): boolean =>
              !element ||
              ((element as HTMLElement).offsetWidth !== 1 && shown(element.parentElement));
            return [...document.querySelectorAll("body *")]
              .filter((element) =>
                [...element.childNodes].some(
                  (node) => node.nodeType === 3 && node.nodeValue!.trim(),
                ),
              )
              .filter((element) => element.checkVisibility() && shown(element))
              .filter(
                (element) =>
                  getComputedStyle(element).writingMode !== "horizontal-tb" || turned(element),
              )
              .map((element) => element.textContent);
          });
        await settled(rotated).toEqual([]);
        await page
          .locator(
            width > 1000 ? ".bookmarks--page a.bookmark--archive >> nth=0" : ".bookmark-stage",
          )
          .click();
        await page.waitForFunction(() => document.querySelector(".has-open-project"));
        await settled(rotated).toEqual([]);
      } finally {
        await browser.close();
      }
    },
    60_000,
  );

  // The scrolled copy is short, so the open bookmark needs its own share of height, not a few pixels.
  // Without an edge a picture with a white side runs into the page. One value, so that phones and
  // computers stay alike.
  it("gives every picture the same thin edge on phones and computers", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const edges = async (width: number, selector: string) => {
        await page.setViewportSize({ width, height: 800 });
        return page
          .locator(selector)
          .evaluateAll((all) => [
            ...new Set(all.map((one) => getComputedStyle(one, "::after").boxShadow)),
          ]);
      };
      const row = `.bookmarks--page ${BOOKMARK}`;
      const computer = await edges(1280, row);
      expect(computer).toEqual([expect.stringMatching(/ 1px inset$/)]);
      expect(await edges(390, `${row}, .bookmark-stage`)).toEqual(computer);
    } finally {
      await browser.close();
    }
  }, 30_000);

  // Behind the row there is only the page. Once scrolled, the bar covers what passes in the gaps.
  it("has no fill or line behind the row, and the page's own color behind the bar", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      const behind = (selector: string) =>
        page.locator(selector).evaluate((element) => {
          const { backgroundColor, backgroundImage, borderBottomWidth } = getComputedStyle(element);
          return [backgroundColor, backgroundImage, borderBottomWidth];
        });
      const nothing = ["rgba(0, 0, 0, 0)", "none", "0px"];
      expect(await behind(".bookmarks--page")).toEqual(nothing);
      await page.locator(`.bookmarks--page ${BOOKMARK}`).first().click();
      expect(await behind(".bookmarks--page")).toEqual(nothing);
      await atRest(page.locator(".bookmarks--page"));
      await page.evaluate(() => scrollBy(0, 700));
      await settled(() => page.locator(".bookmark-bar").isVisible()).toBe(true);
      expect((await behind(".bookmark-bar"))[0]).toBe((await behind("body"))[0]);
      // The line and the shadow set the bar apart. The open bookmark stays clear of the line, and a
      // click in the shadow still reaches the page.
      const edge = await page.locator(".bookmark-bar").evaluate((bar) => {
        const { bottom, width } = bar.getBoundingClientRect();
        const open = bar.querySelector("[aria-current]")!.getBoundingClientRect();
        const hit = document.elementFromPoint(width / 2, bottom + 5);
        return {
          line: getComputedStyle(bar).boxShadow.startsWith("rgb(108, 113, 116) 0px 1px 0px 0px"),
          // 14 px above the group names, and 22 more for them.
          above: Math.round(open.top),
          gap: Math.round(bottom - open.bottom),
          throughToPage: !bar.contains(hit),
        };
      });
      expect(edge).toEqual({ line: true, above: 36, gap: 16, throughToPage: true });
    } finally {
      await browser.close();
    }
  }, 30_000);

  it("marks the open bookmark with corner brackets, and keeps every bookmark as tall as the others", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1280, height: 800 });
      await page.waitForFunction(() => document.querySelector(".has-bookmarks"));
      await page.locator(`.bookmarks--page ${BOOKMARK}`).first().click();
      await atRest(page.locator(".bookmarks--page"));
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
            (await height("[aria-current]")) - (await height(`${BOOKMARK}:not([aria-current])`)),
          { timeout: 5000 },
        )
        .toBe(0);
      const brackets = (selector: string) =>
        bar
          .locator(selector)
          .first()
          .evaluate((link) => getComputedStyle(link, "::after").backgroundImage);
      expect(await brackets("[aria-current]")).toContain("linear-gradient");
      expect(await brackets(`${BOOKMARK}:not([aria-current])`)).toBe("none");
    } finally {
      await browser.close();
    }
  }, 30_000);

  // On a project's page a photo is in colour only for the open project, or for the category pointed at.
  it("lights the pictures of the category pointed at, and keeps the logo as it is", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const row = page.locator(".bookmarks--page");
      await row.locator(UNITS).first().click();
      await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(true);
      await atRest(row);
      const engineering = `${UNITS}:not(.bookmark--time, .bookmark--archive)`;
      const grey = (selector: string) =>
        row
          .locator(selector)
          .evaluateAll((all) =>
            all.map((one) => getComputedStyle(one.querySelector("img")!).filter !== "none"),
          );
      await page.mouse.move(5, 5);
      await settled(() => grey(".bookmark--logo")).toEqual([false]);
      // The open project is in colour, its neighbors are not, and neither are Photography's times.
      await settled(async () => (await grey(UNITS)).filter((one) => !one).length).toBe(1);
      await settled(async () => (await grey(".bookmark--archive")).every(Boolean)).toBe(true);
      await settled(async () => (await grey(".bookmark--time")).every(Boolean)).toBe(true);
      // Pointing at another of the engineering bookmarks lights them all.
      await row.locator(engineering).nth(3).hover();
      await settled(async () => (await grey(engineering)).some(Boolean)).toBe(false);
      await settled(async () => (await grey(".bookmark--time")).every(Boolean)).toBe(true);
      // Photography's times are one project: pointing at one lights all three.
      await row.locator(".bookmark--time").first().hover();
      await settled(async () => (await grey(".bookmark--time")).some(Boolean)).toBe(false);
      await settled(async () => (await grey(engineering)).filter((one) => !one).length).toBe(1);
    } finally {
      await browser.close();
    }
  }, 60_000);

  it("leaves the logo's size alone on hover and gives it the corner brackets", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const row = page.locator(".bookmarks--page");
      await row.locator(UNITS).first().click();
      await settled(() => row.locator(".bookmark--logo").isVisible()).toBe(true);
      await atRest(row);
      const logo = row.locator(".bookmark--logo");
      const look = () =>
        logo.evaluate((one) => ({
          box: one.getBoundingClientRect().width,
          transform: getComputedStyle(one).transform,
          brackets: getComputedStyle(one, "::after").backgroundImage !== "none",
        }));
      const before = await look();
      await logo.hover();
      await atRest(row);
      const after = await look();
      expect(after.box).toBe(before.box);
      expect(after.transform).toBe(before.transform);
      expect(after.brackets).toBe(true);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // A title the same closed and wide doesn't fade out and back in.
  it("keeps a title that is the same closed and wide on the screen", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const art = page.locator(".bookmarks--page a.is-same", { hasText: "Art" }).first();
      await atRest(page.locator(".bookmarks--page"));
      await art.hover();
      const seen = await art.evaluate(
        (one) =>
          new Promise<number[]>((done) => {
            const short = one.querySelector(".bookmark-short")!;
            const opacities: number[] = [];
            const watch = () => {
              opacities.push(parseFloat(getComputedStyle(short).opacity));
              if (opacities.length < 40) requestAnimationFrame(watch);
              else done(opacities);
            };
            watch();
          }),
      );
      expect(Math.min(...seen)).toBe(1);
    } finally {
      await browser.close();
    }
  }, 30_000);

  it("shows the footer's buttons as corner brackets without shading", async () => {
    const browser = await openHome();
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      const button = page.locator(".footer-2026-social").first();
      const look = () =>
        button.evaluate((one) => ({
          shade: getComputedStyle(one).backgroundColor,
          brackets: getComputedStyle(one, "::after").opacity,
        }));
      await page.mouse.move(5, 5);
      await settled(look).toEqual({ shade: "rgba(0, 0, 0, 0)", brackets: "0" });
      await button.hover();
      await settled(look).toEqual({ shade: "rgba(0, 0, 0, 0)", brackets: "1" });
    } finally {
      await browser.close();
    }
  }, 30_000);

  // A subtitle is not part of the title, so sharing a word with it leaves the subtitle alone.
  it("keeps a subtitle when its bookmark's title shares a word with the short one", async () => {
    const file = "index-subtitle-test.html";
    const copy = path.join(repositoryDir, file);
    writeFileSync(
      copy,
      readFileSync(path.join(repositoryDir, "index.html"), "utf8").replace(
        "Redesigned Floor Outlet Covers</span>",
        "Redesigned Floor Outlet Covers<small>With a subtitle</small></span>",
      ),
    );
    const browser = await openHome(file);
    try {
      const page = await browser.firstWindow();
      await page.setViewportSize({ width: 1440, height: 900 });
      await page.waitForFunction(() => document.querySelector(".bookmarks-animate"));
      const row = page.locator(".bookmarks--page");
      const unit = row.locator("a.has-shared", { hasText: "With a subtitle" });
      const small = unit.locator(".bookmark-text > small");
      const look = () =>
        small.evaluate((one) => ({
          text: one.textContent,
          size: getComputedStyle(one).fontSize,
          display: getComputedStyle(one).display,
        }));
      const expected = { text: "With a subtitle", size: "13px", display: "block" };
      await settled(look).toEqual(expected);
      await unit.hover();
      await settled(() => unit.evaluate((one) => one.matches(".is-wide"))).toBe(true);
      await atRest(row);
      expect(await look()).toEqual(expected);
      expect(
        await unit.locator(".bookmark-text").evaluate((one) => getComputedStyle(one).opacity),
      ).toBe("1");
    } finally {
      await browser.close();
      rmSync(copy, { force: true });
    }
  }, 30_000);
});
