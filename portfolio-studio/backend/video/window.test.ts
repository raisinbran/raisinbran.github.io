import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron } from "playwright";
import { afterEach, beforeEach, expect, it } from "vitest";
import type { Recipe } from "../api/api";
import { FFMPEG, makeTestClip } from "./test-clips";
import { probeVideo } from "./encode";

const packageDir = path.resolve(import.meta.dirname, "../..");
const repositoryDir = path.resolve(packageDir, "..");
const CATALOG = "data/projects-catalog.json";

// `expect.poll` gives up after one second, which a busy Mac runner needs to start a video.
const SLOW = { timeout: 15_000 };

let root: string;
const inside = (...names: string[]) => path.join(root, ...names);
beforeEach(() => {
  root = mkdtempSync(path.join(os.tmpdir(), "portfolio-studio-import-"));
  const pages = ["index.html", "engineeringdesign.html", "creativedesign.html"];
  for (const entry of ["assets", "data", "js", ...pages])
    cpSync(path.join(repositoryDir, entry), inside("site", entry), { recursive: true });
  mkdirSync(inside("user"));
  writeFileSync(inside("user/settings.json"), JSON.stringify({ folder: inside("site") }));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

async function openStudio() {
  const studio = await electron.launch({
    // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
    chromiumSandbox: true,
    args: [packageDir, `--user-data-dir=${inside("user")}`],
  });
  return { studio, page: await studio.firstWindow() };
}

/** Imports `files` into the first project; the test answers the file dialog. */
async function importInStudio(files: string[]) {
  const { studio, page } = await openStudio();
  await studio.evaluate(({ dialog }, filePaths) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths });
  }, files);
  await page.getByText("Projects", { exact: true }).click();
  await page.getByRole("button", { name: "Import files" }).click();
  return { studio, page };
}

const catalogMedia = () =>
  JSON.parse(readFileSync(inside("site", CATALOG), "utf8")).projects.flatMap(
    (project: { media: { src: string; sound?: true }[] }) => project.media,
  ) as { src: string; sound?: true }[];

// The window, the video protocol, the page's security policy and the bundled ffmpeg only meet in
// the built app.
it("plays both versions, and puts only the chosen one in the website folder", async () => {
  const loud = makeTestClip(inside("bridge test.mov"), {
    ...{ sound: "tone", seconds: 2, tags: { "com.apple.quicktime.make": "Phone maker" } },
  });
  const quiet = makeTestClip(inside("quiet.mp4"), { seconds: 2 });
  writeFileSync(inside("damaged.mp4"), "not a video");
  const { studio, page } = await importInStudio([loud, inside("damaged.mp4"), quiet]);
  const window = page.getByRole("dialog");
  try {
    await window.getByText("1 of 3").waitFor();
    const keepSound = window.getByLabel("Keep sound");
    await keepSound.waitFor({ timeout: 90_000 });
    expect(existsSync(inside("site/video"))).toBe(false);
    await expect
      .poll(
        () =>
          window
            .locator("video")
            .evaluateAll((videos) =>
              (videos as HTMLVideoElement[]).map((video) => !video.paused && video.videoWidth),
            ),
        SLOW,
      )
      .toEqual([1920, 1280]);
    const row = (label: string) =>
      window.getByRole("row", { name: label }).getByRole("cell").allInnerTexts();
    expect(await row("Resolution")).toEqual([
      ...["Resolution", "1920 × 1080", "1920 × 1080", "1280 × 720"],
    ]);
    expect((await row("Sound")).slice(2)).toEqual(["None", "None"]);
    expect(await keepSound.isChecked()).toBe(false);
    await keepSound.check();
    expect((await row("Sound"))[3]).toMatch(/^AAC, stereo/);
    expect((await row("Hidden data")).slice(1)).toEqual(["Place, camera", "Rights", "Rights"]);
    await window.getByLabel("Camera", { exact: true }).check();
    await expect
      .poll(async () => (await row("Hidden data")).slice(1), SLOW)
      .toEqual(["Place, camera", "Camera, rights", "Camera, rights"]);
    // The smaller size and rate are only where it starts.
    await window.getByRole("combobox", { name: "Resolution" }).selectOption("Original size");
    await expect
      .poll(async () => (await row("Resolution")).slice(3), { timeout: 90_000 })
      .toEqual(["1920 × 1080"]);
    await window.getByRole("combobox", { name: "Resolution" }).selectOption("Up to 1280 px (rec)");
    await expect.poll(async () => (await row("Resolution")).slice(3), SLOW).toEqual(["1280 × 720"]);
    // Moving a visible mark needs a conversion, during which the players make room for its progress.
    await window.getByLabel("Watermark corner").selectOption("Top left");
    await window.getByRole("progressbar").waitFor(SLOW);
    await expect
      .poll(async () => (await row("Protections")).slice(2), { timeout: 90_000 })
      .toEqual(Array(2).fill("Corner and tiled watermark, copyright, AI notice"));
    expect((await row("Hidden data"))[3]).toBe("Camera, rights");
    await window.getByText("Converted again for the watermark").waitFor();
    await window.locator("video").nth(1).waitFor();
    await window.getByRole("button", { name: "Use smaller" }).click();

    await window.getByText("damaged.mp4 could not be read as a video").waitFor();
    await window.getByRole("button", { name: "Close" }).click();

    await window.getByText("3 of 3").waitFor();
    await keepSound.waitFor({ timeout: 90_000 });
    expect(await keepSound.isDisabled()).toBe(true);
    await window.getByRole("button", { name: "Cancel" }).click();
    await window.waitFor({ state: "detached" });

    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });
  } finally {
    await studio.close();
  }

  const added = catalogMedia().filter((item) => item.src.includes("bridge test"));
  expect(added).toMatchObject([{ sound: true }]);
  expect(added[0].src).toMatch(/^video\/\w+\/bridge test\.mp4$/);
  expect(readdirSync(path.dirname(inside("site", added[0].src)))).toEqual(["bridge test.mp4"]);
  expect(await probeVideo(FFMPEG, inside("site", added[0].src))).toMatchObject({
    ...{ hasSound: true, hidden: ["camera", "rights"] },
    protections: ["corner", "tiled", "copyright", "ai"],
    corner: "top-left",
  });
  expect(readFileSync(inside("site/engineeringdesign.html"), "utf8")).toContain(
    `data-sound><source src="${added[0].src}"`,
  );
  expect(existsSync(inside("user/clips"))).toBe(false);
}, 240_000);

it("stops converting and deletes its files when Studio closes", async () => {
  const { studio, page } = await importInStudio([
    makeTestClip(inside("long.mp4"), { seconds: 30, size: "1280x720" }),
  ]);
  await expect.poll(() => existsSync(inside("user/clips")), { timeout: 20_000 }).toBe(true);
  await page.getByText(/^[1-9]\d?%$/).waitFor({ timeout: 30_000 });

  await studio.close();

  expect(existsSync(inside("user/clips"))).toBe(false);
  expect(existsSync(inside("site/video"))).toBe(false);
}, 180_000);

// The Library plays the file it is about to replace, which Windows would refuse to move.
it("optimizes a video of the site in its place, once edits are saved", async () => {
  const { src } = catalogMedia().find((item) => item.src.endsWith(".mp4"))!;
  mkdirSync(path.dirname(inside("site", src)), { recursive: true });
  makeTestClip(inside("site", src), { sound: "tone", seconds: 2 });
  const { size } = statSync(inside("site", src));
  const { studio, page } = await openStudio();
  try {
    await studio.evaluate(({ shell }, trash) => {
      const { renameSync } = process.getBuiltinModule("node:fs");
      shell.trashItem = async (file) => renameSync(file, trash);
    }, inside("trashed.mp4"));
    await page.getByText("Library", { exact: true }).click();
    await page.getByLabel("Search file names and descriptions").fill(src);
    await page.getByText(path.basename(src)).first().click();
    const optimize = page.getByRole("button", { name: "Optimize" });
    const loaded = () =>
      page.locator("video").evaluate((video) => (video as HTMLVideoElement).videoWidth);
    await expect.poll(loaded, { timeout: 10_000 }).toBe(1920);

    await page.getByLabel("Description", { exact: true }).fill("edited");
    expect(await optimize.isDisabled()).toBe(true);
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });

    await optimize.click();
    const keepSound = page.getByLabel("Keep sound");
    await keepSound.waitFor({ timeout: 90_000 });
    expect(await keepSound.isChecked()).toBe(false);
    await keepSound.check();
    await page.getByRole("button", { name: "Use smaller" }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await expect.poll(loaded, { timeout: 10_000 }).toBe(1280);

    await optimize.click();
    await keepSound.waitFor({ timeout: 90_000 });
    expect(await keepSound.isChecked()).toBe(true);
    await page.getByRole("button", { name: "Cancel" }).click();
  } finally {
    await studio.close();
  }

  expect(statSync(inside("trashed.mp4")).size).toBe(size);
  expect(statSync(inside("site", src)).size).toBeLessThan(size);
  expect(catalogMedia().filter((item) => item.sound)).toMatchObject([{ src }]);
}, 240_000);

// An image used to go straight into the website folder, resized and stripped without a word.
it("shows what importing changes in an image before anything enters the website folder", async () => {
  const photo = path.join(repositoryDir, "images/PCJPB/IMG_0355_edit.jpg");
  const clip = makeTestClip(inside("clip.mp4"));
  const { studio, page } = await importInStudio([clip, photo]);
  try {
    const window = page.getByRole("dialog", { name: "Import images" });
    const row = (name: string) =>
      window.getByRole("row", { name }).getByRole("cell").allInnerTexts();
    await window.waitFor({ timeout: 30_000 });
    expect((await row("Chosen file")).slice(1)).toEqual([
      ...["Chosen file", "103 KB", "569 × 600", "JPEG", "Rights, other", ""],
    ]);
    expect(await row("Website image")).toEqual([
      ...["Website image", expect.stringMatching(/KB$/), "569 × 600", "WebP", "Rights"],
      "Corner and tiled watermark, copyright, AI notice",
    ]);
    expect(existsSync(inside("site/images"))).toBe(false);

    // At 600 px there is no smaller size to choose.
    expect(await window.getByRole("combobox", { name: "Resolution" }).isDisabled()).toBe(true);
    // The warning must reach someone who uses only the keyboard.
    await window.getByLabel("Other", { exact: true }).check();
    await expect.poll(async () => (await row("Website image"))[4], SLOW).toBe("Rights, other");
    await page.keyboard.press("Tab");
    await page.getByRole("tooltip").getByText("Anyone can read its captions").waitFor();

    // One file can go without a protection that Settings has on, and keeps the other choice.
    await window.getByRole("checkbox", { name: "Tiled watermark" }).uncheck();
    await expect
      .poll(async () => (await row("Website image")).slice(4), SLOW)
      .toEqual(["Rights, other", "Corner watermark, copyright, AI notice"]);

    await window.getByRole("button", { name: "Add image" }).click();
    // The videos of the same import follow.
    await page.getByText("clip.mp4").waitFor();
    await page.getByRole("button", { name: "Cancel" }).click();
    await page.getByRole("dialog").waitFor({ state: "detached" });
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });
  } finally {
    await studio.close();
  }

  const added = catalogMedia().filter((item) => /IMG_0355_edit\.webp$/.test(item.src));
  expect(added).toHaveLength(1);
  expect(existsSync(inside("site", added[0].src))).toBe(true);
}, 180_000);

// Add publishes the render the editor holds. Measuring the other drafts must not take it away.
it("shows the changes in the Photo Editor and Add all drafts, and still adds one photo", async () => {
  const photos = ["IMG_0355_edit.jpg", "IMG_1242_edit.jpg"].map((name) =>
    path.join(repositoryDir, "images/PCJPB", name),
  );
  mkdirSync(inside("site/images"));
  const { studio, page } = await openStudio();
  try {
    await studio.evaluate(({ dialog }, filePaths) => {
      dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths });
    }, photos);
    // Until the site has loaded, the window shows Settings, which has a Photo Editor heading too.
    await page.getByLabel("Description", { exact: true }).waitFor();
    await page.getByText("Photo Editor", { exact: true }).click();
    await page.getByRole("button", { name: "Import originals" }).click();
    const format = page.getByRole("row", { name: "Format" });
    await format.waitFor({ timeout: 30_000 });
    expect(await format.getByRole("cell").allInnerTexts()).toEqual(["Format", "JPEG", "WebP"]);

    await page.getByRole("button", { name: "Add all drafts" }).click();
    const batch = page.getByRole("dialog");
    await expect.poll(() => batch.getByRole("row", { name: "Format" }).count(), SLOW).toBe(2);
    // The choice belongs to the draft, so the editor behind the window must show it too.
    await batch.getByLabel("Other", { exact: true }).first().check();
    await expect
      .poll(() => batch.getByRole("row", { name: "Hidden data" }).first().innerText(), SLOW)
      .toMatch(/Rights, other$/);
    const corners = batch.getByLabel("Watermark corner");
    await corners.last().selectOption("Bottom left");
    await corners.first().selectOption("Top left");
    await batch.getByRole("checkbox", { name: "Corner watermark" }).first().uncheck();
    await expect.poll(() => corners.first().isDisabled()).toBe(true);
    await expect
      .poll(() => batch.getByRole("row", { name: "Protections" }).first().innerText(), SLOW)
      .toMatch(/Tiled watermark, copyright, AI notice$/);
    await batch.getByRole("button", { name: "Cancel" }).click();
    await batch.waitFor({ state: "detached" });

    expect(await page.getByLabel("Other", { exact: true }).isChecked()).toBe(true);
    expect(await page.getByRole("checkbox", { name: "Corner watermark" }).isChecked()).toBe(false);
    expect(await page.getByLabel("Watermark corner").inputValue()).toBe("top-left");
    await page.getByLabel("Engineering", { exact: true }).check();
    await page.getByLabel("Photography", { exact: true }).uncheck();
    await page.getByLabel("Description").fill("a signal");
    await page.getByRole("button", { name: "Add to library" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });
  } finally {
    await studio.close();
  }
  expect(existsSync(inside("site/images/Photography/IMG_0355_edit_crop.webp"))).toBe(true);
  // Editing either photo again starts from its own choices.
  const stored = JSON.parse(readFileSync(inside("user/photos.json"), "utf8"));
  const [added] = Object.values<{ recipe: Recipe }>(stored.originals);
  expect(added.recipe).toMatchObject({ corner: "top-left", protect: ["tiled", "copyright", "ai"] });
  expect(stored.drafts).toMatchObject([{ recipe: { corner: "bottom-left" } }]);
}, 180_000);
