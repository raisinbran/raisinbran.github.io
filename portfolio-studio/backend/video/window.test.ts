import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron } from "playwright";
import { afterEach, beforeEach, expect, it } from "vitest";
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
  for (const entry of ["data", "js", "index.html", "engineeringdesign.html", "creativedesign.html"])
    cpSync(path.join(repositoryDir, entry), inside("site", entry), { recursive: true });
  mkdirSync(inside("user"));
  writeFileSync(inside("user/settings.json"), JSON.stringify({ folder: inside("site") }));
});
afterEach(() => rmSync(root, { recursive: true, force: true }));

/** Opens the built app on the first project, with `files` as the answer to its file dialog. */
async function openStudio(files: string[]) {
  const studio = await electron.launch({
    // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
    chromiumSandbox: true,
    args: [packageDir, `--user-data-dir=${inside("user")}`],
  });
  const page = await studio.firstWindow();
  await studio.evaluate(({ dialog }, filePaths) => {
    dialog.showOpenDialog = () => Promise.resolve({ canceled: false, filePaths });
  }, files);
  await page.getByText("Projects", { exact: true }).click();
  await page.getByRole("button", { name: "Add…" }).click();
  await page.getByRole("button", { name: "Import from computer…" }).click();
  return { studio, page };
}

const catalogMedia = () =>
  JSON.parse(readFileSync(inside("site", CATALOG), "utf8")).projects.flatMap(
    (project: { media: { src: string; sound?: true }[] }) => project.media,
  ) as { src: string; sound?: true }[];

// The window, the video protocol, the page's security policy and the bundled ffmpeg only meet in
// the built app.
it("plays both versions, and puts only the chosen one in the website folder", async () => {
  const loud = makeTestClip(inside("bridge test.mov"), { sound: "tone", seconds: 2 });
  const quiet = makeTestClip(inside("quiet.mp4"), { seconds: 2 });
  writeFileSync(inside("damaged.mp4"), "not a video");
  const { studio, page } = await openStudio([loud, inside("damaged.mp4"), quiet]);
  const window = page.getByRole("dialog");
  try {
    await window.getByText("1 of 3").waitFor();
    const keepSound = window.getByLabel("Keep sound");
    await keepSound.waitFor({ timeout: 40_000 });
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
    await window.getByRole("button", { name: "Use smaller" }).click();

    await window.getByText("damaged.mp4 could not be read as a video").waitFor();
    await window.getByRole("button", { name: "Close" }).click();

    await window.getByText("3 of 3").waitFor();
    await keepSound.waitFor({ timeout: 40_000 });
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
  expect((await probeVideo(FFMPEG, inside("site", added[0].src))).hasSound).toBe(true);
  expect(readFileSync(inside("site/engineeringdesign.html"), "utf8")).toContain(
    `data-sound><source src="${added[0].src}"`,
  );
  expect(existsSync(inside("user/clips"))).toBe(false);
}, 120_000);

it("stops converting and deletes its files when Studio closes", async () => {
  const { studio, page } = await openStudio([
    makeTestClip(inside("long.mp4"), { seconds: 30, size: "1280x720" }),
  ]);
  await expect.poll(() => existsSync(inside("user/clips")), { timeout: 20_000 }).toBe(true);
  await page.getByText(/^[1-9]\d?%$/).waitFor({ timeout: 30_000 });

  await studio.close();

  expect(existsSync(inside("user/clips"))).toBe(false);
  expect(existsSync(inside("site/video"))).toBe(false);
}, 90_000);
