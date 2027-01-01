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
  const name = document.createElement("span");
  name.className = "bookmark-name";
  const [first, ...rest] = brand.querySelector(".nav-name").textContent.split(" ");
  name.append(first, document.createElement("br"), rest.join(" "));
  logo.append(picture, name);
  row.prepend(logo);
}
// Above each group its name, with a line on both sides that turns down at its first and last bookmark.
// Where they stand follows the bookmarks, which move while they change width.
const labels = document.createElement("div");
labels.className = "bookmarks-labels";
labels.setAttribute("aria-hidden", "true");
for (const name of ["engineering", "photography", "archive"]) {
  const label = document.createElement("span");
  label.className = "group-label";
  label.dataset.group = name;
  label.textContent = name === "engineering" ? "Engineering"
    : name === "photography" ? "Photography"
    : row.querySelector(".bookmarks-archive-title")?.textContent ?? "";
  labels.append(label);
}
row.append(labels);
const strip = row.cloneNode(true);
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
const title = part("bookmark-stage-title");
const about = part("bookmark-stage-about");
stage.append(...pictures,
  part("bookmark-stage-text", title, about, part("bookmark-stage-open", "Open")));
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
// After a choice the bar keeps its resting height until the pointer or focus comes back to it.
for (const type of ["pointerleave", "focusout"])
  bar.addEventListener(type, () => bar.classList.remove("is-settled"));

let openId = "";
// An id with no project, such as "", is the home state: nothing open and a much taller row.
function select(id) {
  const project = here(id);
  const wasOpen = !!openId;
  openId = project ? id : "";
  widen(null);
  for (const other of mount.querySelectorAll("details.project")) other.open = other === project;
  row.classList.toggle("bookmarks--home", !project);
  document.documentElement.classList.toggle("has-open-project", !!project);
  for (const link of [...row.querySelectorAll("a"), ...strip.querySelectorAll("a")]) {
    if (idOf(link) === id && link.matches(OWN)) link.setAttribute("aria-current", "true");
    else if (!link.matches(".bookmark--time")) link.removeAttribute("aria-current");
  }
  const at = items.findIndex(item => project && item.id === id);
  if (at >= 0) show(at);
  if (wasOpen !== !!project) fit();
}

// The site's navigation bar is sticky on some screens; the bookmark bar sits under it.
const navHeight = () => {
  const nav = document.querySelector(".site-nav-2026");
  return nav && getComputedStyle(nav).position === "sticky" ? nav.offsetHeight : 0;
};
// Without the growth under the pointer, which covers the page only for a moment.
const restingHeight = () =>
  bar.offsetHeight - strip.offsetHeight + parseFloat(getComputedStyle(strip).minHeight);
function update() {
  bar.style.top = navHeight() + "px";
  strip.style.width = row.offsetWidth + "px";
  // The copy takes over once the row's lower edge reaches where the copy's would be.
  bar.hidden = false;
  bar.hidden = phone.matches || row.getBoundingClientRect().bottom > navHeight() + bar.offsetHeight;
  // Keeps a focused or linked element from landing behind the two bars or in the shadow's dark edge.
  document.documentElement.style.scrollPaddingTop =
    navHeight() + (bar.hidden ? 0 : restingHeight()) + 16 + "px";
}
// Measures how wide each bookmark gets, and sizes its picture once for its largest frame: wide, in
// the tall row at home.
function sizePictures() {
  const originals = [...row.querySelectorAll(OWN)];
  const copies = [...strip.querySelectorAll(OWN)];
  const home = isHome();
  const wide = rowLinks.find(link => link.classList.contains("is-wide"));
  const open = rowLinks.find(link => link.hasAttribute("aria-current"));
  const animated = document.documentElement.classList.contains("bookmarks-animate");
  document.documentElement.classList.remove("bookmarks-animate");
  open?.removeAttribute("aria-current");
  row.classList.add("bookmarks--home");
  widen(null);
  measureShares();
  const set = (at, name, value) => {
    for (const element of [originals[at], copies[at]]) element.style.setProperty(name, value + "px");
  };
  const least = originals.map(() => Infinity);
  originals.forEach((link, at) => {
    widen(link);
    set(at, "--picture-width", link.offsetWidth);
    set(at, "--picture-height", link.offsetHeight);
    set(at, "--full-height", link.querySelector(".bookmark-text")?.offsetHeight ?? 0);
    originals.forEach((other, index) => least[index] = Math.min(least[index], other.offsetWidth));
  });
  least.forEach((width, at) => set(at, "--title-width", width));
  sizeTitles();
  // The icons stand above the titles, which are now set in their final size.
  originals.forEach((link, at) => {
    widen(link);
    set(at, "--full-height", link.querySelector(".bookmark-text")?.offsetHeight ?? 0);
  });
  // The copy in the bar may be hidden, and then has no sizes to read: it takes the row's.
  const all = selector => [...row.querySelectorAll(selector)];
  const copyOf = all("a.bookmark").map((link, at) => [link, strip.querySelectorAll("a.bookmark")[at]]);
  for (const [link, copy] of copyOf) {
    const title = link.querySelector(".bookmark-short");
    if (!title || link.classList.contains("bookmark--logo") || !title.offsetHeight) continue;
    const pad = name => parseFloat(getComputedStyle(title).getPropertyValue(name));
    const block = Math.max(0, title.offsetHeight - pad("padding-top") - pad("padding-bottom")) + "px";
    link.style.setProperty("--short-block", block);
    copy.style.setProperty("--short-block", block);
  }
  widen(wide);
  open?.setAttribute("aria-current", "true");
  row.classList.toggle("bookmarks--home", home);
  // Applied before transitions are back on, so that nothing moves when the window changes its size.
  void row.offsetWidth;
  if (animated) document.documentElement.classList.add("bookmarks-animate");
}
// A soft hyphen (U+00AD) in a title marks where a long word may break.
// One size for all short titles: the largest, up to 16 px, at which the longest word fits the
// narrowest bookmark. A title of several words without a short one gets up to 13 px.
const pen = document.createElement("canvas").getContext("2d");
function sizeTitles() {
  const shorts = [...row.querySelectorAll(OWN + " > .bookmark-short")];
  const { fontFamily, fontWeight } = getComputedStyle(shorts[0]);
  pen.font = `${fontWeight} 100px ${fontFamily}`;
  const fits = (most, isLong) => Math.min(most, ...shorts
    .filter(text => text.classList.contains("is-long") === isLong)
    .flatMap(text => text.textContent.match(/[^\s\u00ad-]+-?/g).map(word =>
      // Four pixels stay free on both sides.
      (parseFloat(text.parentElement.style.getPropertyValue("--title-width")) - 8)
        / (pen.measureText(word).width / 100))));
  const sizes = { "--short-size": fits(16, false), "--long-size": fits(13, true) };
  for (const list of [row, strip])
    for (const [name, size] of Object.entries(sizes)) list.style.setProperty(name, size + "px");
}
// At home the bookmark under the pointer or the keyboard's focus grows to three times its width, and
// the others give it theirs in proportion. In the gaps the last one stays, so nothing flickers.
const WIDER = 3;
const isHome = () => row.classList.contains("bookmarks--home");
function widen(link) {
  for (const one of rowLinks) one.classList.toggle("is-wide", one === link);
}
row.addEventListener("pointermove", event => {
  if (event.pointerType !== "mouse" || phone.matches || !isHome()) return;
  const link = event.target.closest(OWN);
  if (link) widen(link);
});
row.addEventListener("pointerleave", () => widen(null));
row.addEventListener("focusin", event => {
  if (event.target.matches(":focus-visible") && !phone.matches && isHome()) widen(event.target);
});
// Not when another one loses it, as the logo does after a click when the window goes to the back.
row.addEventListener("focusout", event => {
  if (event.target.matches(".is-wide:not(:hover)")) widen(null);
});
// The share of the row that makes a bookmark that wide, from what each has with none of them wide.
function measureShares() {
  const copies = [...strip.querySelectorAll(OWN + ":not(.bookmark--logo)")];
  const set = (at, find, name, value) => {
    for (const link of [rowLinks[at], copies[at]]) find(link)?.style.setProperty(name, value);
  };
  const grow = element => parseFloat(getComputedStyle(element).flexGrow);
  const groupOf = link => link.closest(".bookmarks-archive");
  // On computers Photography is its three times of day, which share as many as they are.
  const times = row.querySelector(".bookmarks-times");
  const shares = rowLinks.map(link =>
    groupOf(link) ? grow(groupOf(link)) / items.filter(item => item.isArchive).length
    : link.matches(".bookmark--photography") && !phone.matches && times ? grow(times)
    : grow(link));
  const all = shares.reduce((sum, share) => sum + share, 0);
  // Photography, wider to begin with, stops where a project does.
  const most = WIDER * shares.find((share, at) => inFirstLine(items[at]));
  shares.forEach((share, at) => {
    const wide = Math.min(WIDER * share, most);
    const needed = wide * (all - share) / (all - wide);
    set(at, link => link, "--wide-share", items[at].isArchive ? needed / share : needed);
    if (items[at].isArchive) set(at, groupOf, "--wide-group", grow(groupOf(rowLinks[at])) - share + needed);
  });
}
addEventListener("scroll", update, { passive: true });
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
    label.style.width = "auto";
    const text = label.getBoundingClientRect().width + 8;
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
  for (const { label, left, width, first, last } of placed) {
    label.style.left = left - origin + "px";
    label.style.width = width + "px";
    // Each line is solid from the middle of the outermost bookmark inward.
    const reach = Math.max(0, Math.min(first.width / 2, first.left - left + first.width / 2));
    const back = Math.max(0, Math.min(last.width / 2, left + width - last.right + last.width / 2));
    label.style.setProperty("--fade-left", reach + "px");
    label.style.setProperty("--fade-right", back + "px");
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
new MutationObserver(followLabels).observe(document.documentElement, { attributes: true, subtree: true, attributeFilter: ["aria-current", "class"] });
addEventListener("resize", () => { sizePictures(); update(); fit(); followLabels(); }, { passive: true });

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
      if (bookmarks === strip) bar.classList.add("is-settled");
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
sizePictures();
// The titles are measured again in the page's own font.
document.fonts.ready.then(sizePictures);
update();
followLabels();
// Two frames: the first selection has been drawn before transitions are switched on.
requestAnimationFrame(() => requestAnimationFrame(() =>
  document.documentElement.classList.add("bookmarks-animate")));
})();
