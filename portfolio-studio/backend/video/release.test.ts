import { readdir, readFile } from "node:fs/promises";
import { expect, test } from "vitest";

/** Delete this once the installers go out with complete source. */
test("no workflow hands out an installer", async () => {
  const folder = new URL("../../../.github/workflows/", import.meta.url);
  for (const name of await readdir(folder)) {
    const workflow = await readFile(new URL(name, folder), "utf8");
    if (!workflow.includes("npm run make")) continue;
    expect(workflow).not.toMatch(/upload-artifact|gh release/);
  }
});
