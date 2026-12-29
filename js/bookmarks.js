// The Home page's bookmark row: opens a project below it, keeps a shorter copy of the row in view
// (on phones and short screens, one line that opens the list) and follows Back. Without this script the bookmarks are links and the projects a plain accordion.
(() => {
"use strict";
const row = document.querySelector(".bookmarks");
const mount = document.getElementById("pilot-projects");
if (!row || !mount) return;

const idOf = link => link.getAttribute("href").match(/^engineeringdesign\.html#(.+)$/)?.[1];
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
bar.append(current, strip);
if (brand) {
  // On phones the logo is in the line instead.
  const home = document.createElement("a");
  home.className = "bookmark-bar-logo";
  home.href = brand.getAttribute("href");
  home.setAttribute("aria-label", brand.getAttribute("aria-label"));
  home.append(brand.querySelector("img").cloneNode());
  bar.prepend(home);
  const beside = home.cloneNode(true);
  beside.className = "home-logo";
  document.querySelector(".site-section-intro")?.prepend(beside);
}
// Right after the row, so on phones the line can take the row's place in the page.
row.after(bar);

// The same condition as the list layout in css/home.css.
const phone = matchMedia("(max-width: 720px), (max-height: 500px)");

const setOpen = open => {
  // The list scrolls inside whatever room is left below the line.
  if (open) bar.style.setProperty("--list-room", innerHeight - bar.getBoundingClientRect().bottom - 8 + "px");
  bar.classList.toggle("is-open", open);
  current.setAttribute("aria-expanded", String(open));
};
current.addEventListener("click", () => setOpen(!bar.classList.contains("is-open")));
bar.addEventListener("keydown", event => {
  if (event.key === "Escape" && bar.classList.contains("is-open")) { setOpen(false); current.focus({ preventScroll: true }); }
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

// An id with no project, such as "", is the home state: nothing open and a larger row.
function select(id) {
  const project = here(id);
  for (const other of mount.querySelectorAll("details.project")) other.open = other === project;
  row.classList.toggle("bookmarks--home", !project);
  document.documentElement.classList.toggle("has-open-project", !!project);
  for (const link of [...row.querySelectorAll("a"), ...strip.querySelectorAll("a")]) {
    if (idOf(link) === id) link.setAttribute("aria-current", "true");
    else link.removeAttribute("aria-current");
  }
  current.textContent = strip.querySelector("[aria-current] .bookmark-text")?.firstChild.textContent ?? "Projects";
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
  // On a phone with a project open the row is gone, so its edge is at 0 and the line always shows.
  bar.hidden = false;
  bar.hidden = row.getBoundingClientRect().bottom > navHeight() + bar.offsetHeight;
  if (bar.hidden) setOpen(false);
  // Keeps a focused or linked element from landing behind the two bars.
  document.documentElement.style.scrollPaddingTop = navHeight() + (bar.hidden ? 0 : restingHeight()) + 8 + "px";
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
addEventListener("resize", () => { sizePictures(); update(); }, { passive: true });

for (const container of [row, strip]) {
  container.addEventListener("click", event => {
    const link = event.target.closest("a");
    if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    const id = idOf(link);
    if (!id || !here(id)) return;
    select(id);
    event.preventDefault();
    setOpen(false);
    if (container === strip) bar.classList.add("is-settled");
    if (location.hash !== "#" + id) history.pushState(null, "", "#" + id);
    if (phone.matches) {
      // The chosen link has just been hidden, and the line's height counts in the scroll below.
      update();
      current.focus({ preventScroll: true });
    }
    if (phone.matches || container !== row) mount.scrollIntoView();
    update();
  });
}

const addressId = () => {
  try { return decodeURIComponent(location.hash.slice(1)); } catch { return ""; }
};
// Other endings, such as the "Skip to content" link's, leave the open project alone.
const fromAddress = () => {
  const id = addressId();
  if (!id || here(id)) select(id);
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
// Two frames: the first selection has been drawn before transitions are switched on.
requestAnimationFrame(() => requestAnimationFrame(() =>
  document.documentElement.classList.add("bookmarks-animate")));
})();
