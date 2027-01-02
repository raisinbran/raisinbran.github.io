// The Home page's bookmark row: opens a project below it, keeps a shorter copy of the row in view
// and follows Back. On phones and short screens the row is small pictures under one large one, and
// with a project open it stays at the bottom of the screen. Without this script the bookmarks are
// links and the projects a plain accordion.
(() => {
"use strict";
const row = document.querySelector(".bookmarks");
const mount = document.getElementById("pilot-projects");
if (!row || !mount) return;

const idOf = link => link.getAttribute("href").match(/^#([^/]+)/)?.[1];
const here = id => [...mount.querySelectorAll("details.project")].find(project => project.id === id);
const links = [...row.querySelectorAll("a.bookmark")].filter(link => here(idOf(link)));
if (!links.length) return;
document.documentElement.classList.add("has-bookmarks");

const bar = document.createElement("nav");
bar.className = "bookmark-bar";
bar.setAttribute("aria-label", "Projects");
bar.hidden = true;
// The logo bookmark stands in for the navigation bar wherever the row shows.
const brand = document.querySelector(".nav-brand");
if (brand) {
  const logo = document.createElement("a");
  logo.className = "bookmark bookmark--logo";
  logo.href = brand.getAttribute("href");
  logo.setAttribute("aria-label", brand.getAttribute("aria-label"));
  const picture = brand.querySelector("img").cloneNode();
  picture.removeAttribute("width");
  picture.removeAttribute("height");
  logo.append(picture);
  row.prepend(logo);
}
// Above each group its name, with a line on both sides that turns down at its first and last bookmark.
// Where they stand follows the bookmarks, which move while they change width.
const labels = document.createElement("div");
labels.className = "bookmarks-labels";
labels.setAttribute("aria-hidden", "true");
// On phones a group is marked by an icon, each fitted to 20 of the 24 units on its longer side
// (its stroke width is divided by the scale so that all weigh 1.6), which fits under any width and has no other one beside it
// (the bookmarks have their own); on computers by its name. Engineering's, a hammer and wrench, is a
// filled outline with a thin stroke added so that its lines weigh what the others' do.
const GROUP_ICONS = {
  engineering: '<g transform="translate(12 12) scale(0.966) translate(-12.05 -12.05)" stroke-width="1.66"><path fill="currentColor" fill-rule="evenodd" stroke-width="0.67" d="M4.47 21.84C3.03 21.61 2.34 20.06 3.13 18.84C3.18 18.76 4.46 17.46 6.62 15.30L10.03 11.88L9.17 11.00L8.31 10.12L8.22 10.21C7.98 10.44 7.81 10.45 7.48 10.23C7.06 9.96 6.88 9.91 6.69 10.00C6.43 10.14 6.40 10.34 6.59 10.78C6.76 11.17 6.76 11.16 5.95 11.97C5.20 12.72 5.15 12.75 4.90 12.64C4.76 12.57 1.79 9.59 1.73 9.45C1.61 9.19 1.65 9.12 2.44 8.33C3.25 7.53 3.21 7.55 3.68 7.76C4.26 8.01 4.60 7.63 4.31 7.06C4.20 6.84 4.18 6.68 4.25 6.56C4.30 6.46 7.74 3.03 7.92 2.90C9.03 2.07 10.47 1.94 11.72 2.57C12.04 2.73 12.30 2.91 12.67 3.24C13.05 3.59 13.12 3.75 13.00 3.99C12.92 4.14 12.82 4.19 12.49 4.23C11.19 4.38 10.25 4.88 10.25 5.42C10.25 5.65 10.37 5.86 10.86 6.47C11.27 6.98 11.29 7.09 11.03 7.38C10.96 7.45 10.90 7.52 10.90 7.53C10.90 7.54 11.29 7.94 11.77 8.41L12.63 9.28L13.42 8.49L14.21 7.71L14.16 7.52C13.96 6.75 14.01 5.83 14.30 5.10C15.00 3.29 16.94 2.23 18.83 2.63C19.57 2.78 19.82 2.96 19.77 3.28C19.75 3.43 19.72 3.46 18.60 4.58L17.53 5.65L17.66 6.09C17.74 6.33 17.81 6.56 17.82 6.61C17.85 6.71 17.78 6.68 18.61 6.94L18.89 7.03L19.99 5.94C20.59 5.34 21.12 4.83 21.16 4.81C21.31 4.73 21.51 4.77 21.64 4.89C21.76 5.00 21.94 5.60 22.00 6.07C22.04 6.40 22.01 7.02 21.95 7.32C21.49 9.52 19.34 10.91 17.16 10.44L16.94 10.39L16.15 11.20L15.36 12.00L18.65 15.30C21.04 17.69 21.97 18.64 22.04 18.74C22.39 19.29 22.44 20.00 22.17 20.58C21.73 21.53 20.64 21.97 19.69 21.58C19.36 21.44 19.25 21.34 18.19 20.26C17.64 19.70 16.18 18.21 14.94 16.95L12.70 14.66L12.62 14.74C12.57 14.78 11.07 16.28 9.28 18.07C7.49 19.87 5.96 21.38 5.88 21.45C5.48 21.75 4.91 21.90 4.47 21.84ZM5.00 20.95C5.06 20.93 5.17 20.89 5.23 20.85C5.30 20.81 7.21 18.92 10.96 15.17C14.99 11.15 16.61 9.54 16.67 9.51C16.79 9.46 16.87 9.47 17.10 9.53C17.91 9.77 18.75 9.69 19.46 9.32C20.32 8.88 20.91 8.10 21.11 7.14C21.16 6.94 21.18 6.09 21.14 6.05C21.13 6.04 20.70 6.45 20.18 6.96C19.16 7.98 19.16 7.98 18.94 7.94C18.80 7.92 17.35 7.44 17.28 7.40C17.16 7.32 17.12 7.24 16.87 6.41C16.62 5.62 16.60 5.49 16.65 5.35C16.66 5.32 17.09 4.87 17.60 4.36L18.52 3.44L18.39 3.42C18.19 3.40 17.58 3.42 17.39 3.47C16.32 3.70 15.43 4.47 15.07 5.48C14.85 6.10 14.84 6.89 15.06 7.54C15.13 7.77 15.14 7.87 15.09 7.99C15.06 8.06 13.45 9.68 9.43 13.71C2.98 20.16 3.67 19.41 3.67 19.92C3.67 20.20 3.68 20.21 3.76 20.38C3.98 20.85 4.49 21.08 5.00 20.95ZM20.62 20.84C21.17 20.74 21.56 20.19 21.47 19.63C21.41 19.23 21.67 19.52 18.03 15.87L14.76 12.60L14.03 13.33L13.30 14.05L14.21 14.97C19.36 20.24 19.80 20.68 19.96 20.75C20.18 20.86 20.39 20.89 20.62 20.84ZM5.36 11.34C5.51 11.19 5.66 11.05 5.69 11.01L5.74 10.96L5.69 10.83C5.42 10.06 5.85 9.28 6.64 9.11C6.95 9.05 7.28 9.12 7.63 9.31L7.80 9.41L9.00 8.21L10.20 7.01L10.02 6.79C9.80 6.49 9.64 6.24 9.56 6.10C9.03 5.05 9.76 4.02 11.35 3.58L11.63 3.51L11.56 3.46C11.44 3.38 11.16 3.25 10.96 3.18C10.12 2.90 9.21 3.04 8.48 3.55C8.37 3.63 7.81 4.17 6.73 5.24L5.15 6.82L5.21 6.98C5.56 8.03 4.59 8.98 3.53 8.62L3.40 8.57L3.06 8.91C2.87 9.10 2.72 9.26 2.72 9.27C2.72 9.31 5.03 11.62 5.06 11.61C5.08 11.61 5.21 11.49 5.36 11.34ZM12.01 9.89C12.00 9.88 11.62 9.48 11.15 9.00L10.30 8.13L9.61 8.82C9.23 9.20 8.92 9.52 8.93 9.52C8.93 9.53 9.32 9.93 9.78 10.41L10.64 11.28L11.32 10.59C11.70 10.21 12.01 9.89 12.01 9.89Z"/></g>',
  photography: '<g transform="translate(12 12) scale(1.053) translate(-12.00 -12.00)" stroke-width="1.52"><g transform="translate(24 0) scale(-1 1)"><circle cx="12" cy="12" r="9.5"/><path d="M14.3 7.6l5.4 9.4M9.7 7.6h10.8M7.4 12l5.4-9.4M9.7 16.4 4.3 7M14.3 16.4H3.5M16.6 12l-5.4 9.4"/></g></g>',
  archive: '<g transform="translate(12 12) scale(1.111) translate(-12.00 -12.00)" stroke-width="1.44"><path d="M3 4h18v5H3zM5 9v11h14V9M10 13h4"/></g>',
};
for (const name of ["engineering", "photography", "archive"]) {
  const label = document.createElement("span");
  label.className = "group-label";
  label.dataset.group = name;
  const text = document.createElement("span");
  text.className = "group-name";
  text.textContent = name === "engineering" ? "Engineering"
    : name === "photography" ? "Photography"
    : row.querySelector(".bookmarks-archive-title")?.textContent ?? "";
  const icon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  icon.setAttribute("class", "group-icon");
  icon.setAttribute("viewBox", "0 0 24 24");
  icon.innerHTML = GROUP_ICONS[name];
  label.append(text, icon);
  labels.append(label);
}
row.append(labels);
const strip = row.cloneNode(true);
// Its pictures are ready before it first shows.
for (const picture of strip.querySelectorAll("img")) picture.decoding = "sync";
const loadCopies = () => { for (const picture of strip.querySelectorAll("img")) picture.loading = "eager"; };
if (document.readyState === "complete") loadCopies();
else addEventListener("load", loadCopies, { once: true });
bar.append(strip);
row.classList.add("bookmarks--page");

// What each bookmark shows in the large picture on a phone.
// Photography's times of day and the two bookmarks beside them only show while it is open.
const OWN = "a.bookmark:not(.bookmark--time, .bookmark--group)";
const rowLinks = [...row.querySelectorAll(OWN + ":not(.bookmark--logo)")];
const items = rowLinks.map(link => {
  const text = link.querySelector(".bookmark-text");
  const project = here(idOf(link));
  const archive = link.closest(".bookmarks-archive");
  const about = [...project?.querySelectorAll(".project-card > h2, .project-card > .lead") ?? []]
    .map(line => line.textContent.trim()).filter(Boolean).join(", ");
  return {
    id: project && idOf(link),
    isArchive: !!archive,
    isPhotography: link.matches(".bookmark--photography"),
    href: link.getAttribute("href"),
    title: text.firstChild.textContent,
    about: text.querySelector("small")?.textContent
      ?? (archive?.getAttribute("aria-label") || about),
  };
});
// Photography and the archive stand apart from these, and move to a second line when it gets tight.
const inFirstLine = item => !!item?.id && !item.isArchive && !item.isPhotography;
const part = (name, ...content) => {
  const element = document.createElement("span");
  element.className = name;
  element.append(...content);
  return element;
};
// A large title doesn't end a line inside "Low-Cost".
const unbroken = text => text.split(/(\S+-\S+)/).map(words => {
  const element = part("", words);
  if (words.includes("-")) element.style.whiteSpace = "nowrap";
  return element;
});

// The large picture above the row of bookmarks. It is a link to whatever it shows.
const stage = document.createElement("a");
stage.className = "bookmark-stage";
const pictures = rowLinks.map(link => {
  const picture = link.querySelector("img").cloneNode();
  picture.draggable = false;
  return picture;
});
// The mark that says the large picture can be opened: an arrow in a square. It points down where the
// project opens below the row and right where it goes to a page of its own.
const openMark = () => {
  const mark = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  mark.setAttribute("viewBox", "0 0 24 24");
  mark.setAttribute("aria-hidden", "true");
  mark.innerHTML = '<path d="M5 12h13M13 6l6 6-6 6"/>';
  return mark;
};
const title = part("bookmark-stage-title");
const about = part("bookmark-stage-about");
stage.append(...pictures,
  part("bookmark-stage-text", title, about, part("bookmark-stage-open", openMark(), part("stage-open-name", "Open"))));
// On phones the large picture stays as a project's first photo, in the size css/home.css gives it.
// js/projects.js leaves the same photo out of the gallery there, so its caption moves up with it.
const leads = new Map(rowLinks.flatMap((link, at) => {
  const project = items[at].id && here(items[at].id);
  if (!project) return [];
  const picture = link.querySelector("img").cloneNode();
  const same = [...project.querySelectorAll(".project-gallery img, .photo-gallery img")]
    .find(photo => photo.src.split("?")[0] === picture.src);
  if (same) picture.alt = same.alt;
  same?.closest("figure, .photo-tile").setAttribute("data-lead", "");
  const lead = part("project-lead", picture, part("project-lead-title", ...unbroken(items[at].title)));
  const lines = [...same?.closest("figure")?.querySelectorAll("figcaption > *") ?? []];
  const caption = part("project-lead-caption", lines.map(line => line.textContent.trim()).filter(Boolean).join(", "));
  project.querySelector(".project-body, .photo-body").prepend(lead, caption);
  return [[items[at].id, lead]];
}));
const chooser = document.createElement("div");
chooser.className = "bookmark-select";
row.replaceWith(chooser);
chooser.append(stage, row);
// For css/home.css, which gives a second line's bookmarks the width of the first line's.
row.style.setProperty("--project-count", items.filter(inFirstLine).length);
let shown = 0;
function show(index) {
  shown = index;
  for (const list of [rowLinks, pictures])
    list.forEach((one, at) => one.classList.toggle("is-shown", at === index));
  stage.setAttribute("href", items[index].href);
  stage.classList.toggle("opens-below", !!items[index].id);
  // Spaces keep the three parts apart in what a screen reader says.
  title.replaceChildren(...unbroken(items[index].title), " ");
  about.textContent = items[index].about + " ";
}
// Too many projects for one line of pictures wide enough to touch: a second line. With a project
// open they stay in one, which then scrolls sideways.
function fit() {
  if (!phone.matches) return;
  row.style.setProperty("--small-moves", "none");
  row.classList.remove("is-wrapped");
  const rest = rowLinks.find((link, at) => at !== shown && inFirstLine(items[at]));
  row.classList.toggle("is-wrapped", !openId && rest?.offsetWidth > 0 && rest.offsetWidth < 20);
  // Reading a size applies the change before the pictures may move again.
  void row.offsetHeight;
  row.style.removeProperty("--small-moves");
}
show(0);

// The same condition as the phone layout in css/home.css.
const phone = matchMedia("(max-width: 1130px), (max-height: 500px)");
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
if (brand) {
  // On phones the logo is beside the name, and beside the bookmarks with a project open.
  const beside = document.createElement("a");
  beside.className = "home-logo";
  beside.href = brand.getAttribute("href");
  beside.setAttribute("aria-label", brand.getAttribute("aria-label"));
  beside.append(brand.querySelector("img").cloneNode());
  const below = beside.cloneNode(true);
  below.className = "bookmark-select-logo";
  chooser.prepend(below);
  document.querySelector(".site-section-intro")?.prepend(beside);
}
chooser.after(bar);
// The card with a project's text stays beside the photos. One that is taller than the room under the
// bar stops once its last line shows; css/home.css needs its height for that.
const cardSizes = new ResizeObserver(changes => {
  for (const { target } of changes) target.style.setProperty("--card-height", target.offsetHeight + "px");
});
for (const card of mount.querySelectorAll(".project-card")) cardSizes.observe(card);
let openId = "";
// An id with no project, such as "", is the home state: nothing open and a much taller row.
function select(id) {
  const project = here(id);
  const wasOpen = !!openId;
  openId = project ? id : "";
  for (const other of mount.querySelectorAll("details.project")) other.open = other === project;
  row.classList.toggle("bookmarks--home", !project);
  document.documentElement.classList.toggle("has-open-project", !!project);
  for (const link of [...row.querySelectorAll("a"), ...strip.querySelectorAll("a")]) {
    if (idOf(link) === id && link.matches(OWN)) link.setAttribute("aria-current", "true");
    // js/photography-times.js marks the time of day in view, while Photography is open.
    else if (!link.matches(".bookmark--time") || !project?.matches("#photography"))
      link.removeAttribute("aria-current");
  }
  widen(null);
  const at = items.findIndex(item => project && item.id === id);
  if (at >= 0) show(at);
  if (wasOpen !== !!project) fit();
}

// The site's navigation bar is sticky on some screens; the bookmark bar sits under it.
const navHeight = () => {
  const nav = document.querySelector(".site-nav-2026");
  return nav && getComputedStyle(nav).position === "sticky" ? nav.offsetHeight : 0;
};
const pixels = (element, name) => parseFloat(getComputedStyle(element)[name]);
// The copy takes over while the row stands exactly where the copy's bookmarks would be, in the same
// size, so nothing moves. From there its lower edge goes on up with the page to its resting height.
// Until this has run for a scrolled page, css/home.css holds the row itself in that place.
function update() {
  const top = navHeight();
  bar.style.top = top + "px";
  strip.style.width = row.getBoundingClientRect().width + "px";
  const start = chooser.getBoundingClientRect().top - top;
  const end = start + row.offsetHeight - pixels(row, "paddingBottom") + pixels(strip, "paddingBottom");
  const rest = pixels(bar, "minHeight");
  const isOver = !phone.matches
    && (openId ? start < pixels(strip, "paddingTop") - pixels(row, "paddingTop") : end <= rest);
  bar.style.setProperty("--row-end", end + "px");
  row.classList.toggle("is-covered", isOver);
  if (bar.hidden === isOver) {
    bar.hidden = !isOver;
    // Hidden, it had no sizes to place the names by.
    if (isOver) placeLabels(strip);
  }
  // Keeps a focused or linked element from landing behind the two bars or in the shadow's dark edge.
  document.documentElement.style.scrollPaddingTop = top + (isOver ? rest : 0) + 16 + "px";
}
// A closed title and the full one can share a word, or the start of one ("Trains", "Train Control"). That
// part then moves from one to the other while the rest fades, instead of vanishing in between; css/home.css
// does this with the offsets measured below. A title that is the same in both stays where it is.
const shared = (one, two) => {
  let n = 0;
  while (n < one.length && n < two.length && one[n].toLowerCase() === two[n].toLowerCase()) n++;
  return n;
};
function shareWords() {
  for (const list of [row, strip]) for (const unit of unitsOf(list)) {
    if (unit.dataset.shared) continue;
    unit.dataset.shared = "1";
    const closed = unit.querySelector(":scope > .bookmark-short"), full = unit.querySelector(":scope > .bookmark-text");
    if (!closed || !full) continue;
    // A bookmark's own subtitle (a <small>) is not part of its title: it stays as it is.
    const small = full.querySelector(":scope > small");
    const titleNodes = [...full.childNodes].filter(node => node !== small);
    const one = closed.textContent.trim(), two = titleNodes.map(node => node.textContent).join("").trim();
    if (one.toLowerCase() === two.toLowerCase()) { unit.classList.add("is-same"); continue; }
    if (/\u00ad/.test(one + two)) continue;
    const ones = one.split(/\s+/), twos = two.split(/\s+/);
    let best = { n: 0, i: 0, j: 0 };
    ones.forEach((word, i) => twos.forEach((other, j) => {
      const n = shared(word, other);
      if (n >= 4 && n > best.n) best = { n, i, j };
    }));
    if (!best.n) continue;
    // The closed title keeps one word to a line: the shared part and what follows it in its word are one
    // line, and each other word is one, that fades.
    closed.textContent = "";
    ones.forEach((word, k) => closed.append(k === best.i
      ? part("", part("shared", word.slice(0, best.n)), part("rest", word.slice(best.n)))
      : part("rest", word)));
    for (const node of titleNodes) node.remove();
    const [head, tail] = [twos.slice(0, best.j).join(" "), twos.slice(best.j + 1).join(" ")];
    const word = twos[best.j];
    // In one element, as the load bloom (js/bloom.js) makes a block of each child, and would split the lines.
    full.prepend(part("", head ? head + " " : "", part("shared", word.slice(0, best.n)),
      word.slice(best.n) + (tail ? " " + tail : "")));
    unit.classList.add("has-shared");
  }
}
// Measures how wide each bookmark gets, and sizes its picture once for its largest frame: wide, in
// the tall row at home.
function sizePictures() {
  const originals = [...row.querySelectorAll(OWN)];
  const copies = [...strip.querySelectorAll(OWN)];
  const home = isHome();
  const wide = unitsOf(row).find(link => link.classList.contains("is-wide"));
  const open = [...row.querySelectorAll("a[aria-current]")];
  const animated = document.documentElement.classList.contains("bookmarks-animate");
  document.documentElement.classList.remove("bookmarks-animate");
  for (const link of open) link.removeAttribute("aria-current");
  row.classList.add("bookmarks--home");
  widen(null);
  const set = (at, name, value) => {
    for (const element of [originals[at], copies[at]]) element.style.setProperty(name, value + "px");
  };
  // On a project's page the logo bookmark takes one share of the row, and a wide bookmark less of it
  // than at home, where the pictures were measured: the full titles are laid out for that.
  const shares = unitsOf(row).reduce((sum, unit) => sum + shareOf(unit), 0);
  for (const list of [row, strip]) list.style.setProperty("--text-scale", shares / (shares + 1));
  const least = originals.map(() => Infinity);
  originals.forEach((link, at) => {
    widen(link);
    set(at, "--picture-width", link.offsetWidth);
    set(at, "--picture-height", link.offsetHeight);
    originals.forEach((other, index) => {
      if (other.offsetWidth) least[index] = Math.min(least[index], other.offsetWidth);
    });
  });
  least.forEach((width, at) => { if (Number.isFinite(width)) set(at, "--title-width", width); });
  // How narrow each bookmark gets for the titles: with one wide, and with two, which only a project's
  // page has.
  const units = unitsOf(row);
  const narrowest = [units.map(() => Infinity), units.map(() => Infinity)];
  [0, 1].forEach(kind => {
    row.classList.toggle("bookmarks--home", !kind);
    units.forEach((link, at) => {
      const extra = kind ? units[(at + Math.floor(units.length / 2)) % units.length] : undefined;
      widen(link, extra);
      units.forEach((other, index) => {
        if (other !== link && other !== extra && other.offsetWidth)
          narrowest[kind][index] = Math.min(narrowest[kind][index], other.offsetWidth);
      });
    });
  });
  row.classList.add("bookmarks--home");
  widen(null);
  sizeTitles(narrowest);
  respread();
  // Where a shared part of a closed title goes when its bookmark is wide, in units of the font size.
  units.forEach((unit, at) => {
    const from = unit.querySelector(".bookmark-short .shared"), to = unit.querySelector(".bookmark-text .shared");
    if (!from || !to) return;
    widen(unit);
    from.style.transition = "none";
    from.style.transform = "none";
    const one = from.getBoundingClientRect(), two = to.getBoundingClientRect();
    const size = parseFloat(getComputedStyle(to).fontSize);
    for (const copy of [unit, unitsOf(strip)[at]]) {
      copy.style.setProperty("--dx", (two.left + two.width / 2 - one.left - one.width / 2) / size);
      copy.style.setProperty("--dy", (two.top + two.height / 2 - one.top - one.height / 2) / size);
    }
    from.style.transition = from.style.transform = "";
    widen(null);
  });
  // The icons stand above the titles, which are now set in their final size: one height for all that
  // have one line, closed or wide.
  const linesOf = title => title
    ? Math.max(0, title.offsetHeight - pixels(title, "paddingTop") - pixels(title, "paddingBottom")) : 0;
  const blocks = units.map(unit => [".bookmark-short", ".bookmark-text"].map(title => linesOf(unit.querySelector(title))));
  const usual = Math.max(0, ...blocks.filter((block, at) => !units[at].querySelector(".is-long")).map(([short]) => short));
  blocks.forEach((block, at) => {
    for (const unit of [units[at], unitsOf(strip)[at]])
      ["--short-block", "--full-block"].forEach((name, kind) => unit.style.setProperty(name, Math.max(block[kind], usual) + "px"));
  });
  widen(wide);
  for (const link of open) link.setAttribute("aria-current", "true");
  row.classList.toggle("bookmarks--home", home);
  respread();
  // Applied before transitions are back on, so that nothing moves when the window changes its size.
  void row.offsetWidth;
  if (animated) document.documentElement.classList.add("bookmarks-animate");
}
// A soft hyphen (U+00AD) in a title marks where a long word may break.
// One size for all short titles: the largest, up to 16 px, at which the longest word fits the
// narrowest bookmark. A title of several words without a short one gets up to 13 px.
const pen = document.createElement("canvas").getContext("2d");
// Titles have one size. Only a closed bookmark that is too narrow for its longest word, as the
// archive's two are, takes the least smaller size at which the word fits. So do the others in narrow
// windows while two bookmarks are wide.
let titleSizes = [];
function sizeTitles(narrowest) {
  const shorts = [...row.querySelectorAll(OWN + " > .bookmark-short")];
  const { fontFamily, fontWeight } = getComputedStyle(shorts[0]);
  pen.font = `${fontWeight} 100px ${fontFamily}`;
  const words = text => text.textContent.match(/[^\s\u00ad-]+-?/g);
  const fits = (most, isLong) => Math.min(most, ...shorts
    .filter(text => text.classList.contains("is-long") === isLong)
    .filter(text => text.parentElement.style.getPropertyValue("--title-width"))
    .filter(text => !text.closest(".bookmarks-archive"))
    .flatMap(text => words(text).map(word =>
      // Four pixels stay free on both sides.
      (parseFloat(text.parentElement.style.getPropertyValue("--title-width")) - 8)
        / (pen.measureText(word).width / 100))));
  const sizes = { "--short-size": fits(16, false), "--long-size": fits(13, true) };
  for (const list of [row, strip])
    for (const [name, size] of Object.entries(sizes)) list.style.setProperty(name, size + "px");
  const base = sizes["--short-size"];
  const fit = (unit, width) => {
    const text = unit.querySelector(":scope > .bookmark-short");
    if (!text || !Number.isFinite(width) || text.classList.contains("is-long")) return base;
    return Math.min(base, ...words(text).map(word => (width - 8) / (pen.measureText(word).width / 100)));
  };
  titleSizes = unitsOf(row).map((unit, at) => {
    const usual = fit(unit, narrowest[0][at]);
    const text = unit.querySelector(":scope > .bookmark-short:not(.is-long)");
    // For that short time 2.5 px on both sides are enough. Letters stand 2% of their size closer.
    const word = text ? Math.max(...words(text).map(one => pen.measureText(one).width / 100 - .02 * one.length)) : 0;
    return { usual, tight: Math.min(usual, (narrowest[1][at] - 5) / word) };
  });
}
// The bookmark under the pointer or the keyboard's focus, and the open one, are each three times as
// wide as a closed one is with none of them wide; the others give them the room. In the gaps the last
// one stays, so nothing flickers. This holds on every page, in the row and in its copy in the bar.
const WIDER = 3;
const UNIT = "a.bookmark:not(.bookmark--logo, .bookmark--photography, .bookmark--group)";
const unitsOf = list => [...list.querySelectorAll(UNIT)];
// A closed bookmark's share: the archive's two are two thirds of a project's.
const shareOf = unit => unit.closest(".bookmarks-archive") ? 2 / 3 : 1;
function spread(list, extra) {
  const units = unitsOf(list);
  // On a project's page the logo bookmark is as wide as a closed one; at home it has no width.
  const logo = list.querySelector(".bookmark--logo");
  const hasLogo = logo && !(list === row && isHome());
  const wide = units.filter(unit => unit === extra || unit.classList.contains("is-wide") || unit.hasAttribute("aria-current"));
  const total = units.reduce((sum, unit) => sum + shareOf(unit), 0) + (hasLogo ? 1 : 0);
  const wideShares = wide.reduce((sum, unit) => sum + shareOf(unit), 0);
  // While two are wide, the groups move closer together (css/home.css), so that the closed titles still
  // fit in their usual size. All that room goes to the closed bookmarks: a wide one stays as it is.
  const isPair = wide.length > 1 && !phone.matches;
  list.classList.toggle("is-pair", isPair);
  const style = getComputedStyle(list);
  const roomWith = gap => row.getBoundingClientRect().width - parseFloat(style.getPropertyValue(gap))
    * ((hasLogo ? 1 : 0) + list.querySelectorAll(".bookmarks-times, .bookmarks-archive").length);
  const less = isPair ? roomWith("--usual-gap") / roomWith("--pair-gap") || 1 : 1;
  // Each wide one is so many times its closed share of the whole: g / (closed + sum of the g) = times * share / total.
  const times = WIDER * less;
  let scale = wide.length && times * wideShares < total ? times * (total - wideShares) / (total - times * wideShares) : 1;
  // The archive's closed ones then stay as wide as with one project wide, because their titles would
  // not fit in less. The other closed ones make up for it.
  let slim = 2 / 3;
  const slims = units.filter(unit => shareOf(unit) < 1 && !wide.includes(unit)).length;
  if (isPair && slims && scale > 1) {
    const kept = slim * (total - WIDER) / (total * (total - 1)) * less;
    const one = (1 - times * wideShares / total - slims * kept) / (total - wideShares - slims * slim);
    if (one > 0 && Number.isFinite(one)) {
      slim = kept / one;
      scale = times / total / one;
    }
  }
  for (const unit of units)
    unit.style.setProperty("--g", wide.includes(unit) ? shareOf(unit) * scale : shareOf(unit) < 1 ? slim : 1);
  logo?.style.setProperty("--g", hasLogo ? 1 : 0);
  // A title keeps its size whether its bookmark is wide or not.
  units.forEach((unit, at) => {
    const sizes = titleSizes[at];
    if (sizes) unit.style.setProperty("--short-size", (isPair && !wide.includes(unit) ? sizes.tight : sizes.usual) + "px");
  });
  // A group is as wide as its bookmarks together.
  for (const group of list.querySelectorAll(".bookmarks-archive, .bookmarks-times"))
    group.style.setProperty("--g", unitsOf(group).reduce((sum, unit) => sum + parseFloat(unit.style.getPropertyValue("--g")), 0));
}
const isHome = () => row.classList.contains("bookmarks--home");
// Another one's measuring of the narrowest a bookmark gets, with two wide at once, passes it as extra.
function widen(link, extra) {
  const at = link && unitsOf(row).includes(link) ? unitsOf(row).indexOf(link) : unitsOf(strip).indexOf(link);
  for (const list of [row, strip])
    unitsOf(list).forEach((unit, index) => unit.classList.toggle("is-wide", index === at));
  if (phone.matches) return;
  spread(row, extra);
  spread(strip);
}
const respread = () => { if (!phone.matches) { spread(row); spread(strip); } };
phone.addEventListener("change", respread);
for (const list of [row, strip]) {
  new MutationObserver(respread).observe(list, { subtree: true, attributes: true, attributeFilter: ["aria-current"] });
  list.addEventListener("pointermove", event => {
    if (event.pointerType !== "mouse" || phone.matches) return;
    const link = event.target.closest(UNIT);
    if (link) widen(link);
  });
  // The row and its copy trade places under a pointer while the page scrolls. It hasn't left then.
  list.addEventListener("pointerleave", event => {
    if (event.relatedTarget instanceof Node && (row.contains(event.relatedTarget) || strip.contains(event.relatedTarget))) return;
    widen(null);
  });
  list.addEventListener("focusin", event => {
    if (event.target.matches(":focus-visible") && !phone.matches) widen(event.target);
  });
  // Not when another one loses it, as the logo does after a click when the window goes to the back.
  list.addEventListener("focusout", event => {
    if (event.target.matches(".is-wide:not(:hover)")) widen(null);
  });
}
addEventListener("scroll", update, { passive: true });
// The row may still be getting shorter while the page already scrolls.
new ResizeObserver(update).observe(row);
// The extent of each group is that of its visible bookmarks.
function placeLabels(list) {
  const layer = list.querySelector(".bookmarks-labels");
  if (!layer || !layer.offsetParent) return;
  const origin = list.getBoundingClientRect().left;
  const all = selector => [...list.querySelectorAll(selector)];
  // Each group is what shows of it: its own bookmarks, or the one that stands for all of them.
  const together = all(".bookmark--group");
  const groups = {
    engineering: [...all(OWN + ":not(.bookmark--logo, .bookmark--photography, .bookmarks-archive *)"), together[0]],
    photography: [...all(".bookmark--time"), ...all(".bookmark--photography")],
    archive: [...all(".bookmarks-archive .bookmark"), together[1]],
  };
  const rowBox = list.getBoundingClientRect();
  const placed = [];
  for (const label of layer.children) {
    const boxes = groups[label.dataset.group].filter(Boolean).map(one => one.getBoundingClientRect())
      .filter(box => box.width > 8).sort((one, other) => one.left - other.left);
    label.hidden = !boxes.length;
    if (!boxes.length) continue;
    const first = boxes[0], last = boxes.at(-1);
    // A group too narrow for its name is centred on its bookmarks, then kept in the row and clear
    // of the names beside it.
    // Measured once: writing the width and reading it back for every label on every frame is what made
    // scrolling a long page stutter. Forgotten when the window or the fonts change.
    if (!(label.dataset.text > 0)) {
      label.style.width = "auto";
      label.dataset.text = label.getBoundingClientRect().width;
    }
    const text = +label.dataset.text + 8;
    let left = first.left, width = last.right - first.left;
    if (width < text) { left -= (text - width) / 2; width = text; }
    // Where the name itself stands: a wide group keeps its box and its name in the middle of it.
    placed.push({ label, left, width, first, last, text, narrow: width === text });
  }
  const span = one => one.narrow
    ? [one.left, one.left + one.width]
    : [one.left + one.width / 2 - one.text / 2, one.left + one.width / 2 + one.text / 2];
  for (let round = 0; round < 3; round++) {
    placed.forEach((one, at) => {
      if (at && one.narrow) one.left = Math.max(one.left, span(placed[at - 1])[1] + 4);
    });
    for (let at = placed.length - 1; at >= 0; at--) {
      const one = placed[at];
      if (!one.narrow) continue;
      const limit = at < placed.length - 1 ? span(placed[at + 1])[0] - 4 : rowBox.right;
      if (one.left + one.width > limit) one.left = limit - one.width;
      one.left = Math.max(one.left, rowBox.left);
    }
  }
  // A line stops short of the name beside it.
  placed.forEach((one, at) => {
    if (one.narrow) return;
    const before = at ? span(placed[at - 1])[1] + 4 : -Infinity;
    const after = at < placed.length - 1 ? span(placed[at + 1])[0] - 4 : Infinity;
    const right = Math.min(one.left + one.width, after);
    one.left = Math.max(one.left, before);
    one.width = Math.max(one.text, right - one.left);
  });
  for (const { label, left, width, first, last, text } of placed) {
    label.style.left = left - origin + "px";
    label.style.width = width + "px";
    // Each line is solid from the middle of the outermost bookmark inward.
    const reach = Math.max(0, Math.min(first.width / 2, first.left - left + first.width / 2));
    const back = Math.max(0, Math.min(last.width / 2, left + width - last.right + last.width / 2));
    // A fade longer than the line itself would leave it nearly invisible. `text` is the name or icon
    // with its gaps, plus 8.
    const line = Math.max(0, (width - (text - 8)) / 2);
    label.style.setProperty("--fade-left", Math.min(reach, line) + "px");
    label.style.setProperty("--fade-right", Math.min(back, line) + "px");
  }
}
let followUntil = 0;
function followLabels() {
  followUntil = performance.now() + 600;
  const step = () => {
    for (const list of [row, strip]) placeLabels(list);
    if (performance.now() < followUntil) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}
for (const list of [row, strip]) for (const name of ["transitionrun", "transitionend"]) list.addEventListener(name, followLabels);
// Only a real change counts: setting an attribute to the value it has is a record as well, and the
// Photography page does that on every scroll.
new MutationObserver(records => {
  if (records.some(record => record.target.classList?.contains("bookmark")
    && record.target.getAttribute(record.attributeName) !== record.oldValue)) followLabels();
}).observe(document.documentElement, { attributes: true, attributeOldValue: true, subtree: true, attributeFilter: ["aria-current", "class"] });
const forgetLabels = () => document.querySelectorAll(".bookmarks-labels > *").forEach(label => delete label.dataset.text);
document.fonts.ready.then(() => { forgetLabels(); followLabels(); });
addEventListener("resize", () => { forgetLabels(); sizePictures(); update(); fit(); followLabels(); }, { passive: true });

// On a phone the large picture changes by itself, once through the current projects, until the first touch
// or key. It never does for visitors who ask for less motion.
let touchedAt = 0;
const turning = setInterval(() => {
  if (!phone.matches || lessMotion.matches || document.hidden || openId) return;
  const next = inFirstLine(items[shown + 1]) ? shown + 1 : 0;
  if (!pictures[next].complete) return;
  show(next);
  if (next === 0) clearInterval(turning);
}, 2800);
for (const type of ["pointerdown", "keydown", "focusin"])
  addEventListener(type, event => {
    touchedAt ||= event.timeStamp;
    clearInterval(turning);
  }, { capture: true, passive: true });

// Phones at home: a tap on a small picture, or a slide along them or across the large one, changes
// what is shown. A tap on the large one opens it, and so does a second tap on the same small one.
const nearest = event => {
  const away = rowLinks.map(link => {
    const box = link.getBoundingClientRect();
    return Math.hypot(Math.max(box.left - event.clientX, 0, event.clientX - box.right),
      Math.max(box.top - event.clientY, 0, event.clientY - box.bottom));
  });
  return away.indexOf(Math.min(...away));
};
let press = null;
chooser.addEventListener("pointerdown", event => {
  if (!phone.matches || openId || !event.isPrimary) return;
  press = {
    id: event.pointerId, x: event.clientX, y: event.clientY, down: true, slid: false,
    byTouch: event.pointerType === "touch",
    onStage: stage.contains(event.target),
    again: touchedAt < event.timeStamp && rowLinks[shown].contains(event.target),
  };
});
addEventListener("pointermove", event => {
  if (!press?.down || event.pointerId !== press.id) return;
  const across = event.clientX - press.x;
  const isSlide = Math.abs(across) > (press.onStage ? 40 : 6)
    && Math.abs(across) > Math.abs(event.clientY - press.y);
  if (press.onStage) {
    if (press.slid || !isSlide) return;
    show((shown + (across < 0 ? 1 : -1) + items.length) % items.length);
  } else if (press.slid || isSlide) {
    const at = nearest(event);
    if (at !== shown) show(at);
  }
  press.slid ||= isSlide;
}, { passive: true });
for (const type of ["pointerup", "pointercancel"])
  addEventListener(type, () => {
    const ended = press;
    if (!ended) return;
    ended.down = false;
    // The click follows at once; a later one without a press is a key's or a screen reader's.
    setTimeout(() => { if (press === ended) press = null; }, 100);
  });
const isPlain = event =>
  !(event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
chooser.addEventListener("click", event => {
  const link = event.target.closest("a");
  if (!link || !press || !isPlain(event)) return;
  if (!press.slid && (link === stage || press.again)) return;
  event.preventDefault();
  event.stopImmediatePropagation();
  if (press.slid) return;
  show(rowLinks.indexOf(link));
  // For a screen reader, whose next double tap then opens what it hears.
  stage.focus({ preventScroll: true });
});
chooser.addEventListener("focusin", event => {
  const at = rowLinks.indexOf(event.target);
  if (phone.matches && !openId && !press && at >= 0) show(at);
});
// Neither a mouse dragging the picture away nor a long touch's own menu may cut a slide short.
chooser.addEventListener("dragstart", event => { if (press) event.preventDefault(); });
chooser.addEventListener("contextmenu", event => {
  if (press?.byTouch && !press.onStage) event.preventDefault();
});

// Between home and a project on a phone, the large picture becomes the project's first and back, and
// the bookmarks glide between their two places. A computer's row changes its height, in css/home.css.
let moves = [];
function move(change) {
  if (!phone.matches || lessMotion.matches) return change();
  for (const one of moves) one.cancel();
  const picture = () => openId ? leads.get(openId) : stage;
  const from = picture().getBoundingClientRect();
  const low = row.getBoundingClientRect().bottom;
  change();
  const target = picture();
  const to = target.getBoundingClientRect();
  const timing = { duration: 420, easing: "cubic-bezier(.3, .8, .3, 1)" };
  const isSeen = from.bottom > 0;
  moves = [
    target.animate([isSeen
      ? { height: from.height + "px", width: from.width + "px", transform: `translate(${from.left - to.left}px, ${from.top - to.top}px)` }
      : { opacity: 0 }, {}], timing),
    chooser.animate([{ transform: `translateY(${low - row.getBoundingClientRect().bottom}px)` }, {}], timing),
  ];
  const others = openId ? [...target.parentElement.children].filter(one => one !== target)
    : [document.querySelector(".site-section-intro"), document.querySelector(".footer-2026")];
  for (const one of others)
    moves.push(one.animate([{ opacity: 0, transform: `translateY(${openId ? from.top - to.top : 0}px)` }, {}], timing));
}

for (const bookmarks of [chooser, strip]) {
  bookmarks.addEventListener("click", event => {
    const link = event.target.closest("a");
    // js/photography-times.js scrolls to a time of day.
    if (!link || !isPlain(event) || link.matches(".bookmark--time")) return;
    const id = idOf(link);
    if (!id || !here(id)) return;
    event.preventDefault();
    const choose = () => {
      select(id);
      if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
      if (phone.matches) {
        // The large picture that was chosen is hidden now.
        rowLinks[shown].focus({ preventScroll: true });
        scrollTo(0, 0);
      } else if (bookmarks === strip) mount.scrollIntoView();
      update();
    };
    if (openId) choose();
    else move(choose);
  });
}

const addressId = () => {
  try { return decodeURIComponent(location.hash.slice(1)).split("/")[0]; } catch { return ""; }
};
// Other endings, such as the "Skip to content" link's, leave the open project alone.
const fromAddress = () => {
  const id = addressId();
  if (id && !here(id)) return;
  select(id);
  update();
};
// The logo returns to the page as it first loaded.
function goHome(event) {
  if (!isPlain(event)) return;
  event.preventDefault();
  const leave = () => {
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
    select("");
    scrollTo(0, 0);
    update();
  };
  if (openId) move(leave);
  else leave();
}
for (const home of document.querySelectorAll(
  ".nav-brand, .bookmark--logo, .bookmark-select-logo, .home-logo")) home.addEventListener("click", goHome);
addEventListener("popstate", fromAddress);
select(addressId());
fit();
shareWords();
sizePictures();
// The titles are measured again in the page's own font.
document.fonts.ready.then(sizePictures);
update();
followLabels();
// Two frames: the first selection has been drawn before transitions are switched on.
requestAnimationFrame(() => requestAnimationFrame(() =>
  document.documentElement.classList.add("bookmarks-animate")));
})();
