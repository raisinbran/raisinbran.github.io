// Fails when a project that the site shows is blank or still holds placeholder text.
// Run from the repository root: node tools/check_projects.mjs
import fs from "node:fs";
import path from "node:path";
import { pathToFileURL } from "node:url";

const PLACEHOLDER = /\b(tbd|tba|todo|lorem ipsum|placeholder|coming soon)\b|\[[^\]]*\]|\bx{3,}\b/i;

/** The words a visitor would read: no tags, no entities for spaces, no invisible characters. */
const words = (html = "") =>
  html
    .replace(/<[^>]*>/g, " ")
    .replace(/&(nbsp|#160|#8203|ZeroWidthSpace);/gi, " ")
    .replace(/[\u200b-\u200d\ufeff\u00a0]/g, " ")
    .trim();

/** One line per problem. `exists` tells whether a site path is a file. */
export function projectProblems(catalog, exists) {
  return catalog.projects
    .filter((project) => project.visible)
    .flatMap((project) => {
      const problems = [];
      const bookmark = project.bookmark ?? {};
      const files = project.media.filter((item) => item.src);
      const texts = [
        project.bodyHtml,
        ...project.media.filter((item) => item.kind === "text").map((item) => item.html),
      ];
      if (!words(bookmark.title || project.title)) problems.push("has no title");
      const picture = bookmark.image || project.cover;
      if (!picture) problems.push("has no bookmark picture");
      if (!files.length && !texts.some((text) => words(text)))
        problems.push("has no text, photo or video");
      for (const file of [picture, ...files.map((item) => item.src)])
        if (file && !exists(file)) problems.push(`names a missing file, ${file}`);
      const shown = [
        project.title,
        project.heading,
        project.context,
        bookmark.title,
        bookmark.text,
        ...texts,
        ...files.flatMap((item) => [item.alt, item.caption, item.credit]),
      ];
      for (const text of shown) {
        const found = words(text).match(PLACEHOLDER);
        if (found) problems.push(`still has the placeholder "${found[0]}"`);
      }
      return problems.map((problem) => `${project.title || project.id}: ${problem}`);
    });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  const catalog = JSON.parse(fs.readFileSync("data/projects-catalog.json", "utf8"));
  const problems = projectProblems(catalog, (file) => fs.existsSync(path.join(".", file)));
  if (problems.length) {
    console.error("The site shows these projects, but they are not ready. Fill them in, or hide them in Studio:");
    for (const problem of problems) console.error(`- ${problem}`);
    process.exit(1);
  }
  console.log("Every project on the site has a title, a picture and content.");
}
