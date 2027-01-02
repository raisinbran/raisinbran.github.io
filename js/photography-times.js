// Photography on the home page: its bookmarks for the times of day, and a page that gets dark from
// morning to night in the colors of the photos on screen. Without this script the photos show on white.
(() => {
"use strict";
const section = document.getElementById("photography");
const gallery = document.getElementById("photo-gallery");
const bar = document.querySelector(".bookmark-bar");
if (!section || !gallery || !bar) return;
const root = document.documentElement;
const links = [...document.querySelectorAll(".bookmark--time")];
const times = [...new Set(links.map(link => link.hash.split("/")[1]))];
const phone = matchMedia("(max-width: 1130px), (max-height: 500px)");
const lessMotion = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = value => Math.min(1, Math.max(0, value));

// How light the page is (OKLab) from the first morning photo to the last one at night.
const DAYLIGHT = [1, .9, .74, .4, .15, .14, .13];
// Below this the page is near black, and the bar changes once to its night colors.
const NIGHT = .235;
const photos = [...gallery.querySelectorAll(".photo-tile")].map(tile =>
  ({ tile, time: Math.max(0, times.indexOf(tile.dataset.time)), a: 0, b: 0 }));
photos.forEach((photo, at) => {
  const same = photos.filter(other => other.time === photo.time);
  const through = (photo.time + (at - photos.indexOf(same[0])) / same.length) / Math.max(1, times.length);
  const step = Math.min(through * 6, 5.999);
  photo.light = DAYLIGHT[Math.floor(step)] + (DAYLIGHT[Math.ceil(step)] - DAYLIGHT[Math.floor(step)]) * (step % 1);
});

// A photo's color is the average of its pixels in which the strong colors count most, as in the
// covers of a music player. It is read from the loaded picture, so new photos need no other step.
const pen = Object.assign(document.createElement("canvas"), { width: 16, height: 16 })
  .getContext("2d", { willReadFrequently: true });
const linear = value => (value /= 255) <= .04045 ? value / 12.92 : ((value + .055) / 1.055) ** 2.4;
function readColor(photo, image) {
  let pixels;
  try {
    pen.drawImage(image, 0, 0, 16, 16);
    pixels = pen.getImageData(0, 0, 16, 16).data;
  } catch { return; /* Opened from a folder, a browser keeps pictures to itself: gray it is. */ }
  let sumA = 0, sumB = 0, sum = 0;
  for (let at = 0; at < pixels.length; at += 4) {
    const [r, g, b] = [pixels[at], pixels[at + 1], pixels[at + 2]].map(linear);
    const l = Math.cbrt(.4122 * r + .5363 * g + .0815 * b);
    const m = Math.cbrt(.2119 * r + .6807 * g + .1074 * b);
    const s = Math.cbrt(.0883 * r + .2817 * g + .63 * b);
    const a = 1.978 * l - 2.4286 * m + .4506 * s, blue = .0259 * l + .7828 * m - .8087 * s;
    const strength = Math.hypot(a, blue);
    sumA += a * strength; sumB += blue * strength; sum += strength;
  }
  const most = photo.light > .6 ? (1 - photo.light) * .24 : .05 * Math.min(1, photo.light / .35);
  const strength = Math.hypot(sumA, sumB) / (sum || 1);
  const keep = Math.min(1, most / (strength || 1)) / (sum || 1);
  photo.a = sumA * keep;
  photo.b = sumB * keep;
  follow();
}
// The color on a screen, as linear red, green and blue.
function toLinear([light, a, b]) {
  const l = (light + .3963 * a + .2158 * b) ** 3;
  const m = (light - .1056 * a - .0639 * b) ** 3;
  const s = (light - .0895 * a - 1.2915 * b) ** 3;
  return [4.0767 * l - 3.3077 * m + .231 * s, -1.2684 * l + 2.6098 * m - .3413 * s,
    -.0042 * l - .7034 * m + 1.7076 * s].map(clamp);
}
const toCss = color => `rgb(${color.map(value =>
  Math.round(255 * (value <= .0031 ? 12.92 * value : 1.055 * value ** (1 / 2.4) - .055))).join(" ")})`;

// A color for words on it, with a contrast of 4.5 or more.
const inkOn = ([red, green, blue]) => {
  const luminance = .2126 * red + .7152 * green + .0722 * blue;
  return luminance < .179 ? "#fff" : luminance > .4 ? "#1f2a30" : "#000";
};

const barHeight = () => phone.matches || bar.hidden ? 0 : bar.offsetHeight;
let isNight = false;
function follow() {
  root.classList.toggle("has-open-photography", section.open);
  const shown = photos.filter(photo => photo.tile.offsetWidth);
  if (!section.open || !shown.length) {
    for (const name of ["--site-canvas", "--page-ink"]) root.style.removeProperty(name);
    root.classList.remove("is-night");
    for (const link of links) link.removeAttribute("aria-current");
    return;
  }
  const room = innerHeight - barHeight();
  const below = root.scrollHeight - innerHeight - scrollY;
  // Every photo counts by its size and by how near it is to the middle of the screen.
  let light = 0, a = 0, b = 0, all = 0, now = shown[0].time;
  for (const photo of shown) {
    const box = photo.tile.getBoundingClientRect();
    const away = (box.top + box.height / 2 - barHeight() - room * .45) / (room * .32);
    const weight = Math.exp(-(away ** 2)) * Math.sqrt(box.width * box.height) + 1e-9;
    light += photo.light * weight; a += photo.a * weight; b += photo.b * weight; all += weight;
    if (box.top <= barHeight() + room * .3) now = photo.time;
  }
  // White at the top of the page, like the rest of the site, and the last photo's night at its end.
  const start = clamp(scrollY / 350), end = clamp(below / 350);
  light = 1 + (light / all - 1) * start;
  light = shown.at(-1).light + (light - shown.at(-1).light) * end;
  if (below < 2) now = shown.at(-1).time;
  const color = toLinear([light, a / all * start, b / all * start]);
  for (const [name, value] of Object.entries({
    "--site-canvas": toCss(color), "--page-ink": inkOn(color),
  })) root.style.setProperty(name, value);
  // A little apart, so that it doesn't switch back and forth at the border.
  isNight = light < NIGHT + (isNight ? .02 : 0);
  root.classList.toggle("is-night", isNight);
  for (const link of links) {
    const current = link.hash === "#photography/" + times[now];
    if (current !== link.hasAttribute("aria-current")) {
      if (current) link.setAttribute("aria-current", "true");
      else link.removeAttribute("aria-current");
    }
  }
}

// To the first photo of a time of day that the chosen tag still shows.
const inAddress = () => times.indexOf(location.hash.split("/")[1]);
function goTo(at, behavior) {
  const first = photos.find(photo => photo.time >= at && photo.tile.offsetWidth);
  if (!first) return;
  const tags = document.getElementById("photo-filters").offsetHeight;
  const top = scrollY + first.tile.getBoundingClientRect().top
    - (phone.matches ? 0 : parseFloat(getComputedStyle(bar).minHeight)) - tags - 24;
  scrollTo({ top: at > 0 ? top : 0, behavior: lessMotion.matches ? "instant" : behavior });
}
addEventListener("click", event => {
  const link = event.target.closest?.(".bookmark--time");
  if (!link || event.button || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  // Closed, Photography opens at that time through the address, as a link to one does.
  if (!section.open) return;
  event.preventDefault();
  // Back leads out of Photography at once, not through every time that was chosen.
  history.replaceState(null, "", link.hash);
  goTo(inAddress(), "smooth");
});

// On a phone the tags are as wide as they need to be: a name of several words takes two lines, as
// narrow as those lines, and every tag has the same padding, so the spacing between them is even.
const filters = document.getElementById("photo-filters");
function fitTags() {
  // Hidden, nothing can be measured; the observer below runs this again on showing.
  if (!filters.parentElement.clientWidth) return;
  const chips = [...filters.querySelectorAll(".photo-filter-chip")];
  if (!chips.length) return;
  // Measured in the chosen tag's bold, so choosing a tag never changes any width.
  chips.forEach(chip => { chip.style.fontWeight = "600"; });
  try { sizeTags(chips); } finally { chips.forEach(chip => { chip.style.fontWeight = ""; }); }
}
function sizeTags(chips) {
  filters.style.removeProperty("--tag-pad");
  const reset = () => chips.forEach(chip => { chip.style.width = ""; });
  reset();
  if (!phone.matches) return;
  const room = filters.parentElement.clientWidth - 4;
  const gap = parseFloat(getComputedStyle(chips[0].parentElement).columnGap) || 0;
  const frame = 10 + gap * (chips.length - 1);
  // Narrow windows take less padding, down to 6 px, before the tags would not fit.
  for (let pad = 10; pad >= 6; pad--) {
    filters.style.setProperty("--tag-pad", pad + "px");
    reset();
    const oneLine = chips.map(chip => {
      chip.style.whiteSpace = "nowrap";
      const width = chip.getBoundingClientRect().width;
      chip.style.whiteSpace = "";
      return width;
    });
    if (oneLine.reduce((sum, width) => sum + width, 0) + frame <= room) {
      chips.forEach((chip, at) => { chip.style.width = Math.ceil(oneLine[at]) + 1 + "px"; });
      return;
    }
    // Two lines: as wide as the wider of them.
    chips.forEach((chip, at) => {
      if (!/\s/.test(chip.textContent.trim())) { chip.style.width = oneLine[at] + "px"; return; }
      chip.style.width = Math.ceil((oneLine[at] - 2 * pad) * .56) + 2 * pad + "px";
      const range = document.createRange();
      range.selectNodeContents(chip);
      const widest = Math.max(...[...range.getClientRects()].map(box => box.width));
      chip.style.width = Math.ceil(widest) + 2 * pad + 1 + "px";
    });
    const total = chips.reduce((sum, chip) => sum + chip.getBoundingClientRect().width, 0) + frame;
    if (total <= room) return;
  }
}
if (filters) {
  new MutationObserver(fitTags).observe(filters, { childList: true, subtree: true });
  addEventListener("resize", fitTags, { passive: true });
  new ResizeObserver(fitTags).observe(filters.parentElement);
  document.fonts.ready.then(fitTags);
  fitTags();
}

// The bookmarks' pictures are ready before Photography opens, so that it doesn't open dark.
const load = () => { for (const link of links) link.querySelector("img").loading = "eager"; };
if (document.readyState === "complete") load();
else addEventListener("load", load, { once: true });

let wasOpen = false;
function opened() {
  if (section.open && !wasOpen) {
    window.PortfolioPhotographyGallery?.render();
    if (inAddress() > 0) goTo(inAddress(), "instant");
  }
  wasOpen = section.open;
  follow();
}
new MutationObserver(opened).observe(section, { attributes: true, attributeFilter: ["open"] });
new MutationObserver(follow).observe(gallery, { childList: true });
addEventListener("scroll", follow, { passive: true });
addEventListener("resize", follow, { passive: true });
opened();
for (const photo of photos) {
  const image = photo.tile.querySelector("img");
  const read = () => readColor(photo, image);
  if (image.complete && image.naturalWidth) read();
  else image.addEventListener("load", read, { once: true });
}
})();
