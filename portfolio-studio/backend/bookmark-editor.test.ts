import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron } from "playwright";
import { expect, it } from "vitest";

const packageDir = path.resolve(import.meta.dirname, "..");
const repositoryDir = path.resolve(packageDir, "..");
const COVER = "images/PCJPB/IMG_1242_edit.jpg";

// The field, the drag, the save and the page's generator only meet in the built app.
it("writes a bookmark's title and dragged picture to the Home page, and leaves the project's own", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "portfolio-studio-bookmark-"));
  const site = (...names: string[]) => path.join(root, "site", ...names);
  for (const entry of [
    ...["data", "js", "css", COVER],
    ...["index.html", "engineeringdesign.html", "creativedesign.html"],
  ])
    cpSync(path.join(repositoryDir, entry), site(entry), { recursive: true });
  const user = path.join(root, "user");
  mkdirSync(user);
  writeFileSync(path.join(user, "settings.json"), JSON.stringify({ folder: site() }));
  const engineering = readFileSync(site("engineeringdesign.html"), "utf8");
  // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
  const studio = await electron.launch({
    chromiumSandbox: true,
    args: [packageDir, `--user-data-dir=${user}`],
  });
  try {
    const page = await studio.firstWindow();
    await page.getByText("Projects", { exact: true }).click();
    const bookmark = page.getByRole("group", { name: "Bookmark" });
    await bookmark.getByLabel("Bookmark title").fill("Signals & trains");

    const crop = bookmark.getByTestId("bookmark-crop");
    await crop.scrollIntoViewIfNeeded();
    await expect
      .poll(() => crop.evaluate((image) => (image as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);
    const box = (await crop.boundingBox())!;
    await page.mouse.move(box.x + 20, box.y + 100);
    await page.mouse.down();
    await page.mouse.move(box.x + 60, box.y + 100, { steps: 4 });
    await page.mouse.up();
    const position = await bookmark.getByLabel("Bookmark crop").inputValue();
    // The picture follows the pointer to the right, so more of its left side shows.
    expect(Number.parseFloat(position)).toBeLessThan(50);
    expect(await crop.evaluate((image) => image.style.objectPosition)).toBe(position);

    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });
    expect(readFileSync(site("index.html"), "utf8")).toContain(
      `style="object-position:${position}"><span class="bookmark-text">Signals &amp; trains</span>`,
    );
    expect(readFileSync(site("engineeringdesign.html"), "utf8")).toBe(engineering);
  } finally {
    await studio.close();
    rmSync(root, { recursive: true, force: true });
  }
}, 60_000);
