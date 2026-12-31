// The Home page's bookmark row: opens a project below it, keeps a shorter copy of the row in view
// and follows Back. On phones and short screens the row is small pictures under one large one, and
// with a project open, one line that opens the same screen as a menu. Without
// this script the bookmarks are links and the projects a plain accordion.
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
const current = document.createElement("button");
current.type = "button";
current.className = "bookmark-line";
current.setAttribute("aria-expanded", "false");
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
const pictureOf = link => {
  const picture = link.querySelector("img").cloneNode();
  picture.draggable = false;
  return picture;
};
const part = (name, ...content) => {
  const element = document.createElement("span");
  element.className = name;
  element.append(...content);
  return element;
};

// The large picture above one row of bookmarks. It is a link to whatever it shows.
function makeSelect(bookmarks) {
  const small = [...bookmarks.querySelectorAll("a.bookmark:not(.bookmark--logo)")];
  const stage = document.createElement("a");
  stage.className = "bookmark-stage";
  const pictures = small.map(pictureOf);
  const title = part("bookmark-stage-title");
  const about = part("bookmark-stage-about");
  const words = part("bookmark-stage-text", title, about, part("bookmark-stage-open", "Open"));
  stage.append(...pictures, words);
  const element = document.createElement("div");
  element.className = "bookmark-select";
  bookmarks.replaceWith(element);
  element.append(stage, bookmarks);
  // For css/home.css, which gives a second line's bookmarks the width of the first line's.
  bookmarks.style.setProperty("--project-count", items.filter(inFirstLine).length);
  const select = {
    element, stage, small, pictures, bookmarks, shown: 0,
    show(index) {
      select.shown = index;
      for (const list of [small, pictures])
        list.forEach((one, at) => one.classList.toggle("is-shown", at === index));
      stage.setAttribute("href", items[index].href);
      stage.classList.toggle("opens-below", !!items[index].id);
      // Spaces keep the three parts apart in what a screen reader says.
      title.textContent = items[index].title + " ";
      about.textContent = items[index].about + " ";
    },
    // Too many projects for one line of pictures wide enough to touch: a second line.
    fit() {
      if (!phone.matches) return;
      bookmarks.style.setProperty("--small-moves", "none");
      bookmarks.classList.remove("is-wrapped");
      const rest = small.find((link, at) => at !== select.shown && inFirstLine(items[at]));
      bookmarks.classList.toggle("is-wrapped", rest?.offsetWidth > 0 && rest.offsetWidth < 20);
      // Reading a size applies the change before the pictures may move again.
      void bookmarks.offsetHeight;
      bookmarks.style.removeProperty("--small-moves");
    },
  };
  select.show(0);
  return select;
}

// The line on a phone: a sliver of every bookmark, and the open one wide, with its title.
const slivers = rowLinks.map(link => part(
  link.matches(".bookmark--photography") ? "bookmark-line-part is-photography" : "bookmark-line-part",
  pictureOf(link)));
const lineTitle = part("bookmark-line-title");
current.append(...slivers);

// The same condition as the phone layout in css/home.css.
const phone = matchMedia("(max-width: 720px), (max-height: 500px)");
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
const close = document.createElement("button");
close.type = "button";
close.className = "bookmark-menu-close";
close.setAttribute("aria-label", "Close");
close.hidden = true;
bar.append(current, close, strip);
const pageSelect = makeSelect(row);
const menuSelect = makeSelect(strip);
if (brand) {
  // On phones the logo is in the line instead.
  const home = document.createElement("a");
  home.className = "bookmark-bar-logo";
  home.href = brand.getAttribute("href");
  home.setAttribute("aria-label", brand.getAttribute("aria-label"));
  home.append(brand.querySelector("img").cloneNode());
  const beside = home.cloneNode(true);
  // Shown while the menu is open, where the line's bookmarks were.
  home.append(part("bookmark-bar-name", brand.querySelector(".nav-name").textContent));
  bar.prepend(home);
  beside.className = "home-logo";
  document.querySelector(".site-section-intro")?.prepend(beside);
}
// Right after the row, so on phones the line can take the row's place in the page.
pageSelect.element.after(bar);

// The menu's bookmarks are the line's own, grown: only one set of them is ever on the screen.
// The open one grows into the large picture, the slivers into the small ones, and closing reverses it.
let flight = [];
const land = () => {
  for (const animation of flight) animation.cancel();
  flight = [];
  bar.classList.remove("is-moving", "is-closing");
};
function fly(opening) {
  const { element, stage, small } = menuSelect;
  const timing = { duration: opening ? 340 : 260, easing: "cubic-bezier(.3, .8, .3, 1)",
    fill: "both", direction: opening ? "normal" : "reverse" };
  const move = (target, frames, more) => flight.push(target.animate(frames, { ...timing, ...more }));
  // Each picture is cut to its place in the line and grows from there, so it is never stretched.
  const grow = (target, from, first = {}) => {
    const start = from.getBoundingClientRect();
    const end = target.getBoundingClientRect();
    const across = (end.width - start.width) / 2;
    const down = (end.height - start.height) / 2;
    move(target, [
      { transform: `translate(${start.left - end.left - across}px, ${start.top - end.top - down}px)`,
        clipPath: `inset(${down}px ${across}px)`, ...first },
      { transform: "none", clipPath: "inset(-20px)", opacity: 1 },
    ]);
  };
  const open = Math.max(0, items.findIndex(item => item.id === openId));
  grow(stage, slivers[open]);
  small.forEach((link, at) => grow(link, slivers[at], at === open ? { opacity: 0 } : {}));
  const fade = [{ opacity: 0 }, { opacity: 0, offset: .4 }, { opacity: 1 }];
  for (const target of [stage.querySelector(".bookmark-stage-text"), close,
    bar.querySelector(".bookmark-bar-name")])
    if (target) move(target, fade);
  move(element, [{ backgroundSize: "100% 0", boxShadow: "none" }, { backgroundSize: "100% 100%" }]);
  move(bar, [{ opacity: 0 }, { opacity: 1 }], { pseudoElement: "::before" });
  bar.classList.add("is-moving");
  flight[0].finished.then(land, () => { /* Cancelled: the next move has taken over. */ });
}
const setOpen = open => {
  if (open === bar.classList.contains("is-open")) {
    // Nothing is left to close towards.
    if (bar.hidden) land();
    return;
  }
  land();
  // The menu fits into whatever room is left below the line.
  if (open) bar.style.setProperty("--list-room", innerHeight - bar.getBoundingClientRect().bottom - 8 + "px");
  bar.classList.toggle("is-open", open);
  current.setAttribute("aria-expanded", String(open));
  current.inert = open;
  close.hidden = !open;
  if (open) {
    const at = items.findIndex(item => item.id === openId);
    if (at >= 0) menuSelect.show(at);
    menuSelect.fit();
  }
  if (bar.hidden || !phone.matches || lessMotion.matches) return;
  if (!open) bar.classList.add("is-closing");
  fly(open);
};
current.addEventListener("click", () => { setOpen(true); close.focus({ preventScroll: true }); });
const closeMenu = () => { setOpen(false); current.focus({ preventScroll: true }); };
close.addEventListener("click", closeMenu);
bar.addEventListener("keydown", event => {
  if (event.key === "Escape" && bar.classList.contains("is-open")) closeMenu();
});
bar.addEventListener("focusout", event => {
  if (event.relatedTarget && !bar.contains(event.relatedTarget)) setOpen(false);
});
// After a choice the bar keeps its resting height until the pointer or focus comes back to it.
for (const type of ["pointerleave", "focusout"])
  bar.addEventListener(type, () => bar.classList.remove("is-settled"));
document.addEventListener("click", event => {
  // The bar itself is only hit through the shade over the page.
  if (!bar.contains(event.target) || event.target === bar) setOpen(false);
});

let openId = "";
// An id with no project, such as "", is the home state: nothing open and a larger row.
function select(id) {
  const project = here(id);
  openId = project ? id : "";
  for (const other of mount.querySelectorAll("details.project")) other.open = other === project;
  row.classList.toggle("bookmarks--home", !project);
  document.documentElement.classList.toggle("has-open-project", !!project);
  for (const link of [...row.querySelectorAll("a"), ...strip.querySelectorAll("a")]) {
    if (idOf(link) === id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  items.forEach((item, index) => {
    const isOpen = !!project && item.id === id;
    slivers[index].classList.toggle("is-open", isOpen);
    if (!isOpen) return;
    lineTitle.textContent = item.title;
    slivers[index].append(lineTitle);
    pageSelect.show(index);
  });
}

// The site's navigation bar is sticky on some screens; the bookmark bar sits under it.
const navHeight = () => {
  const nav = document.querySelector(".site-nav-2026");
  return nav && getComputedStyle(nav).position === "sticky" ? nav.offsetHeight : 0;
};
// Without the growth under the pointer, which covers the page only for a moment.
const restingHeight = () => phone.matches ? bar.offsetHeight
  : bar.offsetHeight - strip.offsetHeight + parseFloat(getComputedStyle(strip).minHeight);
function update() {
  bar.style.top = navHeight() + "px";
  strip.style.width = phone.matches ? "" : row.offsetWidth + "px";
  // The copy takes over once the row's lower edge reaches where the copy's would be.
  // On a phone the line is there exactly while a project is open.
  bar.hidden = false;
  bar.hidden = phone.matches ? !openId : row.getBoundingClientRect().bottom > navHeight() + bar.offsetHeight;
  if (bar.hidden) setOpen(false);
  // Keeps a focused or linked element from landing behind the two bars or in the shadow's dark edge.
  document.documentElement.style.scrollPaddingTop =
    navHeight() + (bar.hidden ? 0 : restingHeight()) + (phone.matches ? 8 : 16) + "px";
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
const fit = () => { pageSelect.fit(); menuSelect.fit(); };
addEventListener("resize", () => { sizePictures(); update(); fit(); }, { passive: true });

// On a phone the large picture changes by itself, once through the current projects, until the first touch
// or key. It never does for visitors who ask for less motion.
let touchedAt = 0;
const turning = setInterval(() => {
  if (!phone.matches || lessMotion.matches || document.hidden || openId) return;
  const next = inFirstLine(items[pageSelect.shown + 1]) ? pageSelect.shown + 1 : 0;
  if (!pageSelect.pictures[next].complete) return;
  pageSelect.show(next);
  if (next === 0) clearInterval(turning);
}, 2800);
for (const type of ["pointerdown", "keydown", "focusin"])
  addEventListener(type, event => {
    touchedAt ||= event.timeStamp;
    clearInterval(turning);
  }, { capture: true, passive: true });

// Phones: a tap on a small picture, or a slide along them or across the large one, changes what
// is shown. A tap on the large one opens it, and so does a second tap on the same small one.
for (const select of [pageSelect, menuSelect]) {
  const { element, stage, small } = select;
  const nearest = event => {
    const away = small.map(link => {
      const box = link.getBoundingClientRect();
      return Math.hypot(Math.max(box.left - event.clientX, 0, event.clientX - box.right),
        Math.max(box.top - event.clientY, 0, event.clientY - box.bottom));
    });
    return away.indexOf(Math.min(...away));
  };
  let press = null;
  element.addEventListener("pointerdown", event => {
    if (!phone.matches || !event.isPrimary) return;
    press = {
      id: event.pointerId, x: event.clientX, y: event.clientY, down: true, slid: false,
      byTouch: event.pointerType === "touch",
      onStage: stage.contains(event.target),
      again: touchedAt < event.timeStamp && small[select.shown].contains(event.target),
    };
  });
  addEventListener("pointermove", event => {
    if (!press?.down || event.pointerId !== press.id) return;
    const across = event.clientX - press.x;
    const isSlide = Math.abs(across) > (press.onStage ? 40 : 6)
      && Math.abs(across) > Math.abs(event.clientY - press.y);
    if (press.onStage) {
      if (press.slid || !isSlide) return;
      select.show((select.shown + (across < 0 ? 1 : -1) + items.length) % items.length);
    } else if (press.slid || isSlide) {
      const at = nearest(event);
      if (at !== select.shown) select.show(at);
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
  element.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || !press || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (!press.slid && (link === stage || press.again)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (press.slid) return;
    select.show(small.indexOf(link));
    // For a screen reader, whose next double tap then opens what it hears.
    stage.focus({ preventScroll: true });
  });
  element.addEventListener("focusin", event => {
    const at = small.indexOf(event.target);
    if (phone.matches && !press && at >= 0) select.show(at);
  });
  // Neither a mouse dragging the picture away nor a long touch's own menu may cut a slide short.
  element.addEventListener("dragstart", event => { if (press) event.preventDefault(); });
  element.addEventListener("contextmenu", event => {
    if (press?.byTouch && !press.onStage) event.preventDefault();
  });
}

for (const { element: container, bookmarks } of [pageSelect, menuSelect]) {
  container.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const id = idOf(link);
    if (!id || !here(id)) return;
    select(id);
    event.preventDefault();
    setOpen(false);
    if (bookmarks === strip) bar.classList.add("is-settled");
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    if (phone.matches) {
      // The chosen link has just been hidden, and the line's height counts in the scroll below.
      update();
      current.focus({ preventScroll: true });
    }
    if (phone.matches || bookmarks !== row) mount.scrollIntoView();
    update();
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
  setOpen(false);
  // Going forward to a project may not scroll, and the line has to show all the same.
  update();
};
// The logo returns to the page as it first loaded.
function goHome(event) {
  if (event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  event.preventDefault();
  if (location.hash) history.pushState(null, "", location.pathname + location.search);
  select("");
  setOpen(false);
  scrollTo(0, 0);
  update();
}
for (const home of document.querySelectorAll(".nav-brand, .bookmark--logo, .bookmark-bar-logo, .home-logo")) home.addEventListener("click", goHome);
addEventListener("popstate", fromAddress);
select(addressId());
sizePictures();
update();
pageSelect.fit();
// Two frames: the first selection has been drawn before transitions are switched on.
requestAnimationFrame(() => requestAnimationFrame(() =>
  document.documentElement.classList.add("bookmarks-animate")));
})();
