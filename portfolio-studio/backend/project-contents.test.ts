import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { _electron as electron, type Locator } from "playwright";
import { expect, it } from "vitest";

const packageDir = path.resolve(import.meta.dirname, "..");
const repositoryDir = path.resolve(packageDir, "..");

/** Starts the built app on a copy of the site. */
async function launch() {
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
  const page = await studio.firstWindow();
  const tiles = page.getByRole("listbox").getByRole("option");
  return {
    ...{ studio, page, site, tiles },
    bookmarks: page.getByRole("toolbar", { name: "Projects" }),
    labels: () => tiles.evaluateAll((all) => all.map((tile) => tile.getAttribute("aria-label"))),
    async close() {
      // Closing the window would ask about unsaved edits and wait for an answer.
      await studio.evaluate(({ app }) => app.exit()).catch(() => {});
      await studio.close();
      rmSync(root, { recursive: true, force: true });
    },
  };
}

// The drag, the open project's change while an item is held, the save and the pages only meet in the built app.
it("drops a text and a photo into another project, and both pages follow", async () => {
  const { page, site, tiles, bookmarks, labels, close } = await launch();
  try {
    const industrial = bookmarks.getByRole("button", { name: "Industrial Design" });
    await industrial.waitFor({ timeout: 90_000 });
    /** A point in the left part of a tile, where a drop lands before it. */
    const inside = async (tile: Locator) => {
      const { x, y } = (await tile.boundingBox())!;
      return [x + 12, y + 30] as const;
    };

    // The first project holds its text first, then videos and photos.
    const before = await labels();
    expect(before[0]).toBe("Text");
    const photo = before.findIndex((label) => label!.startsWith("Photo"));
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
    await close();
  }
}, 150_000);

// Undo changes which item is where, and an open window still means the one it was opened for.
it("keeps open windows on their items through undo and redo", async () => {
  const { studio, page, site, tiles, bookmarks, labels, close } = await launch();
  const { photoTags } = JSON.parse(readFileSync(site("data/media-catalog.json"), "utf8")) as {
    photoTags: string[];
  };
  // The editor, the tags window and the list of "Move to…" are all dialogs, one at a time.
  const editor = page.getByRole("dialog");
  /** Moves a tile one place, opens its editor, and steps back and forth with it open. */
  const moveAndUndo = async (tile: number, arrow: string, field: string) => {
    const before = await labels();
    await tiles.nth(tile).click();
    await page.keyboard.press(`Alt+${arrow}`);
    await expect.poll(labels).not.toEqual(before);
    const moved = await labels();
    await page.getByRole("button", { name: "Edit…" }).click();
    const name = await editor.getByLabel(field).inputValue();
    for (const [keys, order] of [
      ["ControlOrMeta+Z", before],
      ["ControlOrMeta+Shift+Z", moved],
      ["ControlOrMeta+Z", before],
    ] as const) {
      await page.keyboard.press(keys);
      await expect.poll(labels).toEqual(order);
      // Longer than the drawer takes to close.
      await page.waitForTimeout(500);
      expect(await editor.getByLabel(field).inputValue()).toBe(name);
    }
    await page.keyboard.press("Escape");
    await editor.waitFor({ state: "detached" });
  };
  try {
    const photography = bookmarks.getByRole("button", { name: "Photography" });
    await photography.waitFor({ timeout: 90_000 });
    const before = await labels();
    const photo = before.findIndex((label) => label!.startsWith("Photo"));
    await moveAndUndo(photo, "ArrowLeft", "Alt text");

    await photography.click();
    await expect.poll(labels).not.toEqual(before);
    const gallery = await labels();
    const locked = await tiles.evaluateAll((all) =>
      all.map((tile) => tile.textContent.includes("Locked")),
    );
    const free = locked.findIndex((each, at) => !each && locked[at + 1] === false);
    await moveAndUndo(free, "ArrowRight", "Description");

    // A photo is measured before it joins Photography. An undo or Cancel meanwhile calls that off.
    await studio.evaluate(({ ipcMain }) => {
      ipcMain.removeHandler("photos.measure");
      ipcMain.handle(
        "photos.measure",
        () =>
          new Promise((resolve) => {
            const value = { width: 800, height: 600, version: "1" };
            Object.assign(globalThis, { measured: () => resolve({ ok: true, value }) });
          }),
      );
    });
    await bookmarks.getByRole("button", { name: "Positive Train Control" }).click();
    await expect.poll(labels).toEqual(before);
    for (const [round, callOff] of [
      () => page.keyboard.press("ControlOrMeta+Z"),
      () => editor.getByRole("button", { name: "Cancel" }).click(),
    ].entries()) {
      await tiles.nth(photo).click();
      await page.keyboard.press("Alt+ArrowLeft");
      await expect.poll(labels).not.toEqual(before);
      await page.getByRole("button", { name: "Move to…" }).click();
      await editor.getByRole("button", { name: "Photography" }).click();
      // The window keeps the tags of an Add that was called off, so each round picks another one.
      await editor.getByLabel("Tags").click({ force: true });
      await page.getByRole("option", { name: photoTags[round], exact: true }).click();
      await page.keyboard.press("Tab");
      await editor.getByRole("button", { name: "Add" }).click();
      await callOff();
      await editor.waitFor({ state: "detached" });
      const left = await labels();
      await studio.evaluate(() => (globalThis as unknown as { measured(): void }).measured());
      await page.waitForTimeout(500);
      expect(await labels()).toEqual(left);
      expect(left).toHaveLength(before.length);
    }
    await photography.click();
    await expect.poll(labels).toEqual(gallery);
  } finally {
    await close();
  }
}, 150_000);
