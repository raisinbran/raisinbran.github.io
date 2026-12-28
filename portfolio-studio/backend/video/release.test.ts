import { readFile } from "node:fs/promises";
import { expect, test } from "vitest";

/** Delete this with the block, once the installers ship complete source. */
test("the release workflow stops before it can publish", async () => {
  const workflow = await readFile(
    new URL("../../../.github/workflows/portfolio-studio-release.yml", import.meta.url),
    "utf8",
  );
  const [before, after] = workflow.split("- name: Refuse to publish without complete source");
  expect(before).not.toContain("gh release create");
  const [block, rest] = after.split("- name: Create the release");
  expect(block).toMatch(/exit 1\s*$/);
  expect(block + rest).not.toMatch(/continue-on-error|if: *(always|failure)/);
});
