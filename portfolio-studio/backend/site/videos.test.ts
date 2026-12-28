import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { pathToFileURL } from "node:url";
import { _electron as electron } from "playwright";
import { describe, expect, it } from "vitest";
import type { Catalogs } from "../catalogs/schema";
import { engineeringPage } from "./generate";

const repositoryDir = path.resolve(import.meta.dirname, "../../..");

// `expect.poll` gives up after one second, which a busy runner can need.
const SLOW = { timeout: 15_000 };

const openPage = (file: string) =>
  electron.launch({
    // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
    chromiumSandbox: true,
    args: [path.join(import.meta.dirname, "fixtures/open-page.js"), file],
  });

describe("project videos on the Engineering page", () => {
  // The videos are the heaviest files on the site, so a visitor must not download those of a project
  // they never open, and must be able to stop one that moves beside the text.
  it("loads and plays only the open project's videos, and keeps a paused one paused", async () => {
    const browser = await openPage(path.join(repositoryDir, "engineeringdesign.html"));
    try {
      const page = await browser.firstWindow();
      await page.waitForFunction(() => document.querySelector(".media-toggle"));
      const { first, other } = await page.evaluate(() => ({
        first: document.querySelector("details.project[open]:has(video)")!.id,
        other: document.querySelector("details.project:not([open]):has(video)")!.id,
      }));
      const videos = (id: string) =>
        page.locator(`#${id} video`).evaluateAll((items) =>
          (items as HTMLVideoElement[]).map(({ paused, readyState }) => ({
            playing: !paused,
            loaded: readyState > 0,
          })),
        );
      const playing = (id: string) =>
        expect
          .poll(async () => (await videos(id)).map((video) => video.playing && video.loaded), {
            timeout: 15_000,
          })
          .toSatisfy((states: boolean[]) => states.every(Boolean));

      await playing(first);
      for (const video of await videos(other))
        expect(video).toEqual({ playing: false, loaded: false });

      const toggle = page.locator(`#${first} .media-toggle`).first();
      expect(await toggle.getAttribute("aria-label")).toMatch(/^Pause video/);
      await toggle.click();
      await expect.poll(() => toggle.getAttribute("aria-label")).toMatch(/^Play video/);
      expect((await videos(first))[0].playing).toBe(false);

      await page.locator(`#${other} > summary`).click();
      await playing(other);
      expect((await videos(first)).some((video) => video.playing)).toBe(false);

      await page.locator(`#${first} > summary`).click();
      await expect
        .poll(async () => (await videos(first)).slice(1).every((video) => video.playing))
        .toBe(true);
      expect((await videos(first))[0].playing).toBe(false);
    } finally {
      await browser.close();
    }
  }, 60_000);

  // A page that starts talking on its own is worse than a silent one, and two clips at once are
  // noise.
  it("starts a clip with kept sound silent, and lets one at a time be heard", async () => {
    const read = (file: string) => readFileSync(path.join(repositoryDir, file), "utf8");
    const catalog = JSON.parse(read("data/projects-catalog.json")) as Catalogs["projects"];
    const project = catalog.projects.find(
      (each) =>
        each.place === "main" && each.media.filter((item) => item.kind === "video").length > 2,
    )!;
    const videos = project.media.filter((item) => item.kind === "video");
    videos[0].sound = videos[1].sound = true;
    const folder = mkdtempSync(path.join(os.tmpdir(), "studio-sound-page-"));
    const base = `<head><base href="${pathToFileURL(repositoryDir).href}/">`;
    writeFileSync(
      path.join(folder, "page.html"),
      engineeringPage(read("engineeringdesign.html"), catalog).replace("<head>", base),
    );
    const browser = await openPage(path.join(folder, "page.html"));
    try {
      const page = await browser.firstWindow();
      const part = (selector: string) => page.locator(`#${project.id} ${selector}`);
      const heard = () =>
        part("video").evaluateAll((all) => (all as HTMLVideoElement[]).map((each) => !each.muted));
      const buttons = part(".media-sound");
      await page.waitForFunction(() => document.querySelector(".media-sound"));
      if (!(await page.locator(`#${project.id}`).getAttribute("open")))
        await page.evaluate((id) => {
          (document.getElementById(id) as HTMLDetailsElement).open = true;
        }, project.id);

      expect(await buttons.count()).toBe(2);
      expect(await part(".media-toggle").count()).toBe(videos.length);
      expect(await heard()).toEqual(videos.map(() => false));
      expect(await buttons.first().getAttribute("aria-label")).toMatch(/^Turn sound on/);

      await buttons.first().click();
      await expect
        .poll(() => buttons.first().getAttribute("aria-label"), SLOW)
        .toMatch(/^Turn sound off/);
      await buttons.last().click();
      await expect.poll(heard, SLOW).toEqual(videos.map((_, at) => at === 1));
      await expect
        .poll(() => buttons.first().getAttribute("aria-label"), SLOW)
        .toMatch(/^Turn sound on/);
      await buttons.last().click();
      await expect.poll(heard, SLOW).toEqual(videos.map(() => false));

      await buttons.first().click();
      await part("> summary").click();
      await expect.poll(heard, SLOW).toEqual(videos.map(() => false));
    } finally {
      await browser.close();
      rmSync(folder, { recursive: true, force: true });
    }
  }, 60_000);
});
