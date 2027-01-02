import type { Catalogs } from "../catalogs/schema";
import { BOOKMARK_ICONS, TIME_ICONS, defaultIcon } from "../../shared/bookmark-icons";
import { photoSrc } from "../../shared/library";

type Projects = Catalogs["projects"];
type Project = Projects["projects"][number];
type ProjectMedia = Exclude<Project["media"][number], { kind: "text" }>;
type Home = Catalogs["home"];
type CardsBlock = Extract<Home["blocks"][number], { type: "cards" }>;

const escapeText = (text: string) =>
  text.replace(
    /[&<>"]/g,
    (character) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[character]!,
  );
const escapeAttribute = (text: string) => escapeText(text).replace(/'/g, "&#x27;");

function figcaption(caption: string, credit: string): string {
  if (!caption && !credit) return "";
  const main = caption ? `<span class="caption-main">${escapeText(caption)}</span>` : "";
  return `<figcaption>${main}${credit ? `<small>${escapeText(credit)}</small>` : ""}</figcaption>`;
}

const image = (src: string, alt: string) =>
  `<img src="${escapeAttribute(src)}" alt="${escapeAttribute(alt)}" loading="lazy" decoding="async">`;

/** One project on either page. */
function projectMarkup(project: Project): string {
  const size = project.coverSize ? `; background-size: ${project.coverSize}` : "";
  const cover = `background-image: url("${project.cover}"); background-position: ${project.coverPosition}${size}`;
  const height = project.headerMinHeight
    ? ` style="min-height:${escapeAttribute(project.headerMinHeight)}"`
    : "";
  const figure = (media: ProjectMedia) => {
    const ratio = media.displayRatio == null ? "" : ` data-display-ratio="${media.displayRatio}"`;
    const crop = media.cropMode === "square" ? ' data-crop-mode="square"' : "";
    // js/projects.js reads this to give the image more or less of a gallery row.
    const prominence =
      media.prominence && media.prominence !== "normal"
        ? ` data-prominence="${media.prominence}"`
        : "";
    const style =
      !media.position || media.position === "50% 50%"
        ? ""
        : ` style="--media-position: ${escapeAttribute(media.position)}"`;
    const poster = media.poster ? ` poster="${escapeAttribute(media.poster)}"` : "";
    const content =
      media.kind === "image"
        ? image(media.src, media.alt)
        : `<video controls muted loop playsinline preload="none"${poster}${media.sound ? " data-sound" : ""}><source src="${escapeAttribute(media.src)}" type="video/${/\.webm$/i.test(media.src) ? "webm" : "mp4"}"></video>`;
    const variant = media.variant ? ` ${escapeAttribute(media.variant)}` : "";
    return `<figure class="project-media${variant}"${ratio}${crop}${prominence}${style}>${content}${figcaption(media.caption, media.credit)}</figure>`;
  };
  // A later text starts a card of its own, beside the photos that follow it. A text right after another
  // one joins its card.
  const sections = [{ text: proseMarkup(project.bodyHtml), figures: [] as string[] }];
  for (const item of project.media) {
    const last = sections.at(-1)!;
    const text = item.kind === "text" && proseMarkup(item.html);
    if (item.kind !== "text") last.figures.push(figure(item));
    else if (text && last.figures.length) sections.push({ text, figures: [] });
    else if (text) last.text += text;
  }
  const heading =
    (project.heading ? `<h2>${escapeText(project.heading)}</h2>` : "") +
    (project.context ? `<p class="lead">${escapeText(project.context)}</p>` : "");
  const parts = sections.map(
    ({ text, figures }, at) =>
      `<div class="project-card">${at ? "" : heading}${text}</div>` +
      (figures.length || !at
        ? `<div class="project-gallery" data-justified-gallery>${figures.join("\n")}</div>`
        : ""),
  );
  return [
    `<details class="project${project.hero ? " project--hero" : ""}" id="${project.id}"${project.expanded ? " open" : ""}>`,
    `<summary class="project-header"${height}>`,
    `<span class="project-header-bg" style="${escapeAttribute(cover)}" aria-hidden="true"></span>`,
    `<span class="project-header-shade" aria-hidden="true"></span>`,
    `<span class="project-header-text">${escapeText(project.title)}</span>`,
    `<span class="project-chevron-wrap" aria-hidden="true"><span class="project-chevron"></span></span>`,
    `</summary>`,
    // A card stays in view only beside its own photos, so with several each pair gets an element.
    `<div class="project-body">${parts.length > 1 ? parts.map((part) => `<div class="project-part">${part}</div>`).join("") : parts[0]}</div>`,
    `</details>`,
  ].join("\n");
}

/**
 * The text, then a list of its short facts ("Year ▸ 2016"), one entry for each ▸ of a fact. Empty
 * lines get an element, which css/projects.css makes as high as the gap between two paragraphs.
 */
function proseMarkup(html: string): string {
  const facts: string[] = [];
  const prose = html
    .replace(
      /<p(?: [^>]*)?>\s*<strong>([^<]*)<\/strong>\s*(?:<br>)?\s*(?:&rtrif;|▸)([\s\S]*?)<\/p>/g,
      (_, label: string, rest: string) => {
        const entries = rest.split(/(?:<br>)?\s*(?:&rtrif;|▸)/).map((entry) => entry.trim());
        facts.push(
          `<div><dt>${label}</dt>${entries.map((entry) => `<dd>${entry}</dd>`).join("")}</div>`,
        );
        return "";
      },
    )
    .replace(/<br>\s*<br>/g, '<br><span class="project-gap"><br></span>');
  return (
    (prose.trim() ? `<div class="project-prose">${prose}</div>` : "") +
    (facts.length ? `<dl class="project-facts">${facts.join("")}</dl>` : "")
  );
}

/** The home page's cards reuse the project banner, as links with a preview in place of the cover. */
function homeEntry(
  entry: CardsBlock["entries"][number],
  photography: Catalogs["photography"],
): string {
  const { preview } = entry;
  const first = photography.photos.find((photo) => photo.visible);
  const sources = preview.type === "fixed" ? preview.images : first ? [photoSrc(first)] : [];
  const position =
    preview.type === "fixed"
      ? ` style="--preview-position:${escapeAttribute(preview.position)}"`
      : "";
  const slides =
    preview.crossfade && preview.type === "fixed"
      ? ` data-slides="${escapeAttribute(JSON.stringify(preview.images))}"`
      : "";
  return [
    `<a class="project-header home-entry" href="${escapeAttribute(entry.href)}">`,
    `<span class="home-entry-preview project-header-bg" data-home-preview="${preview.type === "photography" ? "photography" : "fixed"}"${preview.crossfade ? " data-crossfade" : ""}${slides}${position} aria-hidden="true">` +
      (sources[0]
        ? `<img src="${escapeAttribute(sources[0])}" alt="" loading="lazy" decoding="async">`
        : "") +
      `</span>`,
    `<span class="project-header-shade" aria-hidden="true"></span>`,
    `<span class="project-header-text">${escapeText(entry.title)}` +
      (entry.description ? `<small>${escapeText(entry.description)}</small>` : "") +
      `</span>`,
    `<span class="home-entry-arrow" aria-hidden="true">\u2192</span>`,
    `</a>`,
  ].join("\n");
}

/** Rebuilds the text between the page's two markers for `name` and keeps every other byte. */
function replaceRegion(page: string, name: string, source: string, items: string[]): string {
  const start = `<!-- portfolio-studio:${name} start: generated from ${source}; edits here are replaced on save -->`;
  const end = `<!-- portfolio-studio:${name} end -->`;
  const from = page.indexOf(start);
  const to = page.indexOf(end);
  if (
    from < 0 ||
    to < from ||
    page.indexOf(start, from + 1) >= 0 ||
    page.indexOf(end, to + 1) >= 0
  ) {
    throw new Error(`The page needs exactly one "${start}" followed by one "${end}"`);
  }
  return (
    page.slice(0, from + start.length) +
    "\n" +
    items.map((item) => item + "\n").join("") +
    page.slice(to)
  );
}

function projectsPage(page: string, name: string, catalog: Projects, place: Project["place"]) {
  const shown = catalog.projects.filter((project) => project.place === place && project.visible);
  return replaceRegion(page, name, "data/projects-catalog.json", shown.map(projectMarkup));
}

export const engineeringPage = (page: string, catalog: Projects) =>
  projectsPage(page, "engineering", catalog, "main");

export const archivePage = (page: string, catalog: Projects) =>
  projectsPage(page, "archive", catalog, "archive");

type HomeBlock = Home["blocks"][number];
type ProjectsBlock = Extract<HomeBlock, { type: "projects" }>;

function bookmark(
  kind: string,
  href: string,
  image: string | undefined,
  position: string,
  title: string,
  text: string,
  icon: string,
  shortTitle = "",
): string {
  // css/home.css shows a title of several words smaller when it stands in for a short one.
  const isLong = !shortTitle && /\s/.test(title.trim());
  return (
    `<a class="bookmark${kind}" href="${escapeAttribute(href)}">` +
    (image
      ? `<img src="${escapeAttribute(image)}" alt="" loading="lazy" decoding="async" style="object-position:${escapeAttribute(position)}">`
      : "") +
    `<span class="bookmark-text">${escapeText(title)}` +
    (text ? `<small>${escapeText(text)}</small>` : "") +
    `</span><span class="bookmark-short${isLong ? " is-long" : ""}" aria-hidden="true">${escapeText(shortTitle || title)}</span>` +
    `<svg class="bookmark-icon" viewBox="0 0 24 24" aria-hidden="true">${icon}</svg></a>`
  );
}

type Photography = Catalogs["photography"];

type TimedPhoto = { photo: Photography["photos"][number]; time: number };

/** The listed photos from morning to night, each with the number of its time in `photoTimes`. */
function photosByTime({ photoTimes = [], photos }: Photography): TimedPhoto[] {
  let time = 0;
  return photos
    .map((photo) => {
      if (photo.time != null) time = photoTimes.findIndex(({ name }) => name === photo.time);
      return { photo, time };
    })
    .filter(({ photo }) => photo.visible)
    .sort((one, other) => one.time - other.time);
}

/** One bookmark for each time of day that has a photo. */
function timeBookmarks(photography: Photography): string[] {
  const photos = photosByTime(photography);
  const marks = (photography.photoTimes ?? []).flatMap(({ name, icon }, at) => {
    const own = photos.filter(({ time }) => time === at).map(({ photo }) => photo);
    const cover = own.find((photo) => photo.timeCover) ?? own[0];
    if (!cover) return [];
    const position = cover.timeCover ?? "50% 50%";
    const href = `#photography/${timeId(name)}`;
    return [
      bookmark(
        " bookmark--time",
        href,
        photoSrc(cover),
        position,
        name,
        "",
        TIME_ICONS[icon],
        name,
      ),
    ];
  });
  return [
    // The count lets css/photography-times.css share the row between them.
    `<div class="bookmarks-times" role="group" aria-label="Photography" style="--time-count:${marks.length}">`,
    `<span class="bookmarks-times-title" aria-hidden="true">Photography</span>`,
    `<div class="bookmarks-times-row">`,
    ...marks,
    `</div>`,
    `</div>`,
  ];
}

const timeId = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** js/photography.js lays the photos out in rows, and js/photography-times.js follows their times. */
function photographySection(photography: Photography): string {
  const { photoTimes = [] } = photography;
  const photos = photosByTime(photography);
  const first = photos.length ? encodeURI(photoSrc(photos[0].photo)) : "";
  const tiles = photos.map(({ photo, time }) => {
    const version = photo.thumbnail ? photo.thumbnailVersion : photo.mediaVersion;
    const src = encodeURI(photoSrc(photo)) + (version ? `?v=${version}` : "");
    const ofTime = photoTimes[time] ? ` data-time="${timeId(photoTimes[time].name)}"` : "";
    return `<div class="photo-tile" data-file="${escapeAttribute(photo.file)}"${ofTime}>${image(src, photo.alt)}</div>`;
  });
  return [
    `<details class="project project--photography" id="photography">`,
    `<summary class="project-header">`,
    `<span class="project-header-bg" style="background-image: url(&quot;${escapeAttribute(first)}&quot;)" aria-hidden="true"></span>`,
    `<span class="project-header-shade" aria-hidden="true"></span>`,
    `<span class="project-header-text">Photography</span>`,
    `<span class="project-chevron-wrap" aria-hidden="true"><span class="project-chevron"></span></span>`,
    `</summary>`,
    `<div class="photo-body"><div id="photo-filters" class="photo-filter-bar"></div>`,
    `<div id="photo-gallery" class="photo-gallery">`,
    ...tiles,
    `</div><p id="photo-empty" hidden></p></div>`,
    `</details>`,
  ].join("\n");
}

/** Main projects in list order, then Photography and the archive group. Each project opens below. */
function bookmarkRow(
  block: ProjectsBlock,
  photography: Catalogs["photography"],
  projects: Projects,
): string[] {
  const listed = (place: Project["place"]) =>
    projects.projects.filter((project) => project.place === place && project.visible);
  const shown = listed("main");
  const archived = listed("archive");
  const photo = photography.photos.find((each) => each.visible);
  const projectBookmark = (project: Project, kind: string) =>
    bookmark(
      kind,
      `#${project.id}`,
      project.bookmark?.image || project.cover,
      project.bookmark?.position || project.coverPosition,
      project.bookmark?.title || project.title,
      project.bookmark?.text ?? "",
      BOOKMARK_ICONS[project.bookmark?.icon ?? defaultIcon(project.place)],
      project.bookmark?.shortTitle,
    );
  // With Photography open, its times of day fill the row between one bookmark for each other group.
  const groupBookmark = (project: Project | undefined, title: string) =>
    !block.photography || !project
      ? []
      : [
          bookmark(
            " bookmark--group",
            `#${project.id}`,
            project.bookmark?.image || project.cover,
            project.bookmark?.position || project.coverPosition,
            title,
            "",
            BOOKMARK_ICONS[defaultIcon(project.place)],
            title,
          ),
        ];
  return [
    `<nav class="bookmarks" aria-label="Projects">`,
    ...groupBookmark(shown[0], "Engineering"),
    ...shown.map((project) => projectBookmark(project, "")),
    ...(block.photography
      ? [
          bookmark(
            " bookmark--photography",
            "#photography",
            photo && photoSrc(photo),
            "50% 50%",
            "Photography",
            "",
            BOOKMARK_ICONS.camera,
          ),
          ...timeBookmarks(photography),
        ]
      : []),
    ...(archived.length
      ? [
          // The count lets css/home.css give each one its share of the row.
          `<div class="bookmarks-archive" role="group" aria-label="${escapeAttribute(block.archiveTitle)}" style="--archive-count:${archived.length}">`,
          `<span class="bookmarks-archive-title" aria-hidden="true">${escapeText(block.archiveTitle)}</span>`,
          `<div class="bookmarks-archive-row">`,
          ...archived.map((project) => projectBookmark(project, " bookmark--archive")),
          `</div>`,
          `</div>`,
        ]
      : []),
    ...groupBookmark(archived[0], block.archiveTitle),
    `</nav>`,
    // js/projects.js lays out the galleries and videos; the first project starts open.
    `<div id="pilot-projects" class="bookmark-projects">`,
    ...[...shown, ...archived].map((project, at) =>
      projectMarkup({ ...project, expanded: at === 0 }),
    ),
    ...(block.photography ? [photographySection(photography)] : []),
    `</div>`,
  ];
}

function homeBlock(
  block: HomeBlock,
  photography: Catalogs["photography"],
  leading: boolean,
  projects: Projects,
): string[] {
  if (block.type === "projects") return bookmarkRow(block, photography, projects);
  if (block.type === "image")
    return [
      `<figure class="home-hero"><img src="${escapeAttribute(block.src)}" alt="${escapeAttribute(block.alt)}" width="${block.width}" height="${block.height}" style="object-position:${escapeAttribute(block.position)}" ${leading ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}></figure>`,
    ];
  if (block.type === "cards" && block.entries.length)
    return [
      `<nav class="home-entries" aria-label="Explore the portfolio">`,
      ...block.entries.map((entry) => homeEntry(entry, photography)),
      `</nav>`,
    ];
  return [];
}

/** The intro is the page title and sits above `<main>`; the other blocks follow in order inside it. */
export function homePage(
  page: string,
  catalog: Home,
  photography: Catalogs["photography"],
  projects: Projects,
): string {
  const intro = catalog.blocks.find((block) => block.type === "intro");
  const header = intro
    ? [
        `<header class="site-section-intro" aria-label="Introduction">\n<h1>${escapeText(intro.title)}</h1>` +
          (intro.tagline
            ? `\n<p class="site-section-description">${escapeText(intro.tagline)}</p>`
            : "") +
          `\n</header>`,
      ]
    : [];
  // Only the first image is likely above the fold, so only it loads at high priority.
  const firstImage = catalog.blocks.find((block) => block.type === "image");
  return replaceRegion(page, "home", "data/home-catalog.json", [
    ...header,
    `<main id="main" class="pilot-main home-main">`,
    ...catalog.blocks.flatMap((block) =>
      homeBlock(block, photography, block === firstImage, projects),
    ),
    `</main>`,
  ]);
}

export function photographyScript(catalog: Catalogs["photography"]): string {
  const photos = catalog.photos.map(({ locked, caption, credit, projectCrop, ...photo }) => photo);
  return (
    "// GENERATED FROM data/media-catalog.json. DO NOT EDIT THIS FILE DIRECTLY.\n" +
    `window.PORTFOLIO_PHOTOS = ${JSON.stringify(photos, null, 2)};\n` +
    `window.PHOTO_TAG_LABELS = [${catalog.photoTags.map((tag) => JSON.stringify(tag)).join(", ")}];\n`
  );
}
