// The Home page's bookmark row: opens a project below it, keeps a shorter copy of the row in view
// and follows Back. On phones and short screens the row is small pictures under one large one, and
// with a project open it stays at the bottom of the screen. Without this script the bookmarks are
// links and the projects a plain accordion.
(() => {
"use strict";
const row = document.querySelector(".bookmarks");
const mount = document.getElementById("pilot-projects");
if (!row || !mount) return;

const idOf = link => link.getAttribute("href").match(/^#(.+)$/)?.[1];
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
const strip = row.cloneNode(true);
bar.append(strip);
row.classList.add("bookmarks--page");

// What each bookmark shows in the large picture on a phone.
const rowLinks = [...row.querySelectorAll("a.bookmark:not(.bookmark--logo)")];
const items = rowLinks.map(link => {
  const text = link.querySelector(".bookmark-text");
  const project = here(idOf(link));
  const archive = link.closest(".bookmarks-archive");
  const about = [...project?.querySelectorAll(".project-body > h2, .project-body > .lead") ?? []]
    .map(line => line.textContent.trim()).filter(Boolean).join(", ");
  return {
    id: project && idOf(link),
    isArchive: !!archive,
    href: link.getAttribute("href"),
    title: text.firstChild.textContent,
    about: text.querySelector("small")?.textContent
      ?? (archive?.getAttribute("aria-label") || about),
  };
});
// Photography and the archive stand apart from these, and move to a second line when it gets tight.
const inFirstLine = item => !!item?.id && !item.isArchive;
const part = (name, ...content) => {
  const element = document.createElement("span");
  element.className = name;
  element.append(...content);
  return element;
};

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
  title.textContent = items[index].title + " ";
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
const phone = matchMedia("(max-width: 720px), (max-height: 500px)");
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
// After a choice the bar keeps its resting height until the pointer or focus comes back to it.
for (const type of ["pointerleave", "focusout"])
  bar.addEventListener(type, () => bar.classList.remove("is-settled"));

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
    if (idOf(link) === id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  const at = items.findIndex(item => project && item.id === id);
  // The opened bookmark has no title on a phone, so the project shows it there. An archive project's
  // own heading says the same, so it shows the archive's name.
  mount.dataset.title = items[at]?.[items[at].isArchive ? "about" : "title"] ?? "";
  if (at >= 0) show(at);
  if (wasOpen === !!project) return;
  fit();
  // The titles turn between level and sideways, too abrupt without a fade.
  const { classList } = document.documentElement;
  if (phone.matches || lessMotion.matches || !classList.contains("bookmarks-animate")) return;
  for (const text of row.querySelectorAll(".bookmark-text"))
    text.animate([{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }], 400);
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
// Measures each bookmark at its largest: in the home state, and open in the smaller row.
function sizePictures() {
  const originals = [...row.querySelectorAll("a.bookmark")];
  const copies = [...strip.querySelectorAll("a.bookmark")];
  const home = row.classList.contains("bookmarks--home");
  const open = originals.find(link => link.hasAttribute("aria-current"));
  const animated = document.documentElement.classList.contains("bookmarks-animate");
  document.documentElement.classList.remove("bookmarks-animate");
  open?.removeAttribute("aria-current");
  row.classList.add("bookmarks--home");
  const sizes = originals.map(link => [link.offsetWidth, link.offsetHeight]);
  row.classList.remove("bookmarks--home");
  links[0].setAttribute("aria-current", "true");
  const openWidth = links[0].offsetWidth;
  links[0].removeAttribute("aria-current");
  open?.setAttribute("aria-current", "true");
  row.classList.toggle("bookmarks--home", home);
  originals.forEach((link, index) => {
    const [width, height] = sizes[index];
    for (const element of [link, copies[index]]) {
      element.style.setProperty("--picture-width",
        (links.includes(link) ? Math.max(width, openWidth) : width) + "px");
      element.style.setProperty("--picture-height", height + "px");
    }
  });
  if (animated) document.documentElement.classList.add("bookmarks-animate");
}
addEventListener("scroll", update, { passive: true });
addEventListener("resize", () => { sizePictures(); update(); fit(); }, { passive: true });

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

// Between home and a project, a phone's new page slides over the old one while the bookmarks stay
// in view, so that nobody loses them. A computer's row changes its height instead, in css/home.css.
function move(name, change) {
  const root = document.documentElement;
  if (!phone.matches || lessMotion.matches || !document.startViewTransition) return change();
  root.classList.add(name);
  const moving = document.startViewTransition(change);
  // Not animated after all, as in a hidden tab: the change itself is made all the same.
  moving.ready.catch(() => {});
  moving.finished.finally(() => root.classList.remove(name));
}

for (const bookmarks of [chooser, strip]) {
  bookmarks.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || !isPlain(event)) return;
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
    else move("is-opening", choose);
  });
}

const addressId = () => {
  try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; }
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
  if (openId) move("is-closing", leave);
  else leave();
}
for (const home of document.querySelectorAll(
  ".nav-brand, .bookmark--logo, .bookmark-select-logo, .home-logo")) home.addEventListener("click", goHome);
addEventListener("popstate", fromAddress);
select(addressId());
fit();
sizePictures();
update();
// Two frames: the first selection has been drawn before transitions are switched on.
requestAnimationFrame(() => requestAnimationFrame(() =>
  document.documentElement.classList.add("bookmarks-animate")));
})();
