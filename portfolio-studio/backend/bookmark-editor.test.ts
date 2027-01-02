import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron } from "playwright";
import { expect, it } from "vitest";
import { BOOKMARK_ICONS } from "../shared/bookmark-icons";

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
    await page.getByRole("button", { name: "Details" }).click();
    const bookmark = page.getByRole("group", { name: "Bookmark" });
    await bookmark.getByLabel("Bookmark title").fill("Signals & trains");

    const crop = bookmark.getByRole("slider", { name: "Bookmark crop" });
    // Also waits until the drawer has stopped sliding in; a drag before that lands beside it and closes it.
    await crop.hover();
    await crop.locator("img").first().waitFor();
    // Another test's window can send this one the real pointer's place in the middle of a drag.
    let dragged = "";
    for (let attempt = 0; attempt < 5 && !(Number.parseFloat(dragged) < 50); attempt++) {
      const box = (await crop.boundingBox())!;
      await page.mouse.move(box.x + 20, box.y + 100);
      await page.mouse.down();
      await page.mouse.move(box.x + 60, box.y + 100, { steps: 4 });
      await page.mouse.up();
      dragged = (await crop.getAttribute("aria-valuetext"))!;
    }
    // The picture follows the pointer to the right, so more of its left side shows.
    expect(Number.parseFloat(dragged)).toBeLessThan(50);
    // The arrow keys move it the same way, for anyone who cannot drag.
    await crop.press("ArrowRight");
    const position = (await crop.getAttribute("aria-valuetext"))!;
    expect(Number.parseFloat(position)).toBeLessThan(Number.parseFloat(dragged));
    // Only the open bookmark, which is low and wide, hides some of this picture's top and bottom.
    await crop.press("ArrowDown");
    const lowered = (await crop.getAttribute("aria-valuetext"))!;
    expect(lowered.split(" ")[0]).toBe(position.split(" ")[0]);
    expect(Number.parseFloat(lowered.split(" ")[1])).toBeLessThan(40);

    // A title past the limit is counted, never cut.
    const title = bookmark.getByLabel("Bookmark title");
    await title.fill("x".repeat(50));
    await bookmark.getByText("50/44").waitFor();
    expect(await title.inputValue()).toHaveLength(50);
    await title.fill("Signals & trains");

    const icon = (name: string) => bookmark.getByRole("radio", { name });
    await expect.poll(() => icon("Train").isChecked()).toBe(true);
    await bookmark.getByRole("img", { name: "Pencil" }).click();
    await expect.poll(() => icon("Pencil").isChecked()).toBe(true);

    await page.keyboard.press("Escape");
    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });
    expect(readFileSync(site("index.html"), "utf8")).toContain(
      `style="object-position:${lowered}"><span class="bookmark-text">Signals &amp; trains</span><span class="bookmark-short" aria-hidden="true">Trains</span><svg class="bookmark-icon" viewBox="0 0 24 24" aria-hidden="true">${BOOKMARK_ICONS.pencil}</svg>`,
    );
    expect(readFileSync(site("engineeringdesign.html"), "utf8")).toBe(engineering);

    // Off takes the project off the row; the catalog keeps it.
    await page.getByRole("button", { name: "Details" }).click();
    await page.getByText("Active", { exact: true }).click();
    await page.keyboard.press("Escape");
    await page.getByText("Inactive").waitFor();
    await page.getByRole("button", { name: "Save" }).click();
    await expect
      .poll(() => readFileSync(site("index.html"), "utf8"), { timeout: 10_000 })
      .not.toContain("Signals &amp; trains");
    expect(readFileSync(site("data/projects-catalog.json"), "utf8")).toContain("Signals & trains");
  } finally {
    // Closing the window would ask about unsaved edits and wait for an answer.
    await studio.evaluate(({ app }) => app.exit()).catch(() => {});
    await studio.close();
    rmSync(root, { recursive: true, force: true });
  }
}, 60_000);
