import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron, type Locator } from "playwright";
import { expect, it } from "vitest";

const packageDir = path.resolve(import.meta.dirname, "..");
const repositoryDir = path.resolve(packageDir, "..");

// The drag, the open project's change while an item is held, the save and the pages only meet in the built app.
it("drops a text and a photo into another project, and both pages follow", async () => {
  const root = mkdtempSync(path.join(os.tmpdir(), "portfolio-studio-contents-"));
  const site = (...names: string[]) => path.join(root, "site", ...names);
  for (const entry of [
    ...["data", "js", "css", "images/PCJPB"],
    ...["index.html", "engineeringdesign.html", "creativedesign.html"],
  ])
    cpSync(path.join(repositoryDir, entry), site(entry), { recursive: true });
  const user = path.join(root, "user");
  mkdirSync(user);
  writeFileSync(path.join(user, "settings.json"), JSON.stringify({ folder: site() }));
  // Without chromiumSandbox, Playwright turns the sandbox off on Linux.
  const studio = await electron.launch({
    chromiumSandbox: true,
    args: [packageDir, `--user-data-dir=${user}`],
  });
  try {
    const page = await studio.firstWindow();
    const bookmarks = page.getByRole("toolbar", { name: "Projects" });
    const industrial = bookmarks.getByRole("button", { name: "Industrial Design" });
    await industrial.waitFor({ timeout: 90_000 });
    const tiles = page.getByRole("option");
    const labels = () =>
      tiles.evaluateAll((all) => all.map((tile) => tile.getAttribute("aria-label")));
    /** A point in the left part of a tile, where a drop lands before it. */
    const inside = async (tile: Locator) => {
      const { x, y } = (await tile.boundingBox())!;
      return [x + 12, y + 30] as const;
    };

    // The first project holds its text first, then videos and photos.
    const before = await labels();
    expect(before[0]).toBe("Text");
    const photo = before.findIndex((label) => label!.startsWith("Photo"));

    // An undo while the editor is open must leave it with its item, now back in its old place.
    await tiles.nth(photo).click();
    await page.keyboard.press("Alt+ArrowLeft");
    expect((await labels())[photo - 1]).toBe(before[photo]);
    await page.getByRole("button", { name: "Edit…" }).click();
    const altText = page.getByRole("dialog").getByLabel("Alt text");
    const named = await altText.inputValue();
    await page.keyboard.press("ControlOrMeta+Z");
    await expect.poll(labels).toEqual(before);
    expect(await altText.inputValue()).toBe(named);
    await page.keyboard.press("Escape");
    await altText.waitFor({ state: "detached" });

    await tiles.first().click();
    await tiles.nth(photo).click({ modifiers: ["ControlOrMeta"] });
    await page.getByText("2 selected").waitFor();

    const start = await inside(tiles.nth(photo));
    await page.mouse.move(...start);
    await page.mouse.down();
    await page.mouse.move(start[0] + 20, start[1], { steps: 3 });
    await page.mouse.move(...(await inside(industrial)), { steps: 5 });
    // Holding there opens the project, so the items can go to an exact spot. The test keeps nudging,
    // because another window's start can send this one the real pointer's place.
    const opened = page.getByRole("heading", { name: "Industrial Design" });
    const [x, y] = await inside(industrial);
    for (let nudge = 0; nudge < 50 && !(await opened.isVisible()); nudge++) {
      await page.mouse.move(x + (nudge % 2), y);
      await page.waitForTimeout(200);
    }
    expect(await opened.isVisible()).toBe(true);
    const there = await labels();
    await page.mouse.move(...(await inside(tiles.nth(1))), { steps: 5 });
    await page.mouse.up();
    await page.getByText("2 selected").waitFor();
    expect(await labels()).toEqual([there[0], "Text", before[photo], ...there.slice(1)]);

    // One undo takes back the whole move, and one redo repeats it.
    await page.keyboard.press("ControlOrMeta+Z");
    expect(await labels()).toEqual(there);
    await page.keyboard.press("ControlOrMeta+Shift+Z");
    expect(await labels()).toHaveLength(there.length + 2);

    await page.getByRole("button", { name: "Save" }).click();
    await page.getByText("Saved. To publish").waitFor({ timeout: 10_000 });
    const [engineering, design] = ["engineeringdesign.html", "creativedesign.html"].map((file) =>
      readFileSync(site(file), "utf8"),
    );
    expect(engineering).not.toContain("Rail Safety Improvement Act");
    expect(design).toContain("Rail Safety Improvement Act");
  } finally {
    // Closing the window would ask about unsaved edits and wait for an answer.
    await studio.evaluate(({ app }) => app.exit()).catch(() => {});
    await studio.close();
    rmSync(root, { recursive: true, force: true });
  }
}, 150_000);
