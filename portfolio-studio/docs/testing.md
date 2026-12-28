# Testing

Run `npm test` in `portfolio-studio/`. It builds the app, then runs the Vitest tests that sit next to the code.

## Linux setup

The tests and `npm start` run Electron with its sandbox on. Ubuntu 23.10 and later block the user namespaces that the sandbox needs, unless an AppArmor profile allows them for the Electron binary. Run this once in the main checkout. The profile also covers worktrees in `worktrees/`, and it survives `npm ci`.

```sh
CHECKOUT="$(git rev-parse --show-toplevel)"
sudo tee /etc/apparmor.d/portfolio-studio-electron >/dev/null <<EOF
abi <abi/4.0>,
include <tunables/global>

profile portfolio-studio-electron $CHECKOUT{,/worktrees/*}/portfolio-studio/node_modules/electron/dist/electron flags=(unconfined) {
  userns,
}
EOF
sudo apparmor_parser -r /etc/apparmor.d/portfolio-studio-electron
sudo apt install xvfb
```

Without the profile, Electron stops at launch with a message about `chrome-sandbox`. The installed `.deb` needs no setup.

Run the tests with `xvfb-run -a npm test`, so their windows stay off the screen. Plain `npm test` also works in a desktop session, where the app window appears briefly.

## What the tests cover

`backend/launch.test.ts` saves a settings file in a fresh user data folder, then launches the built app with the sandbox on. It checks that the page renders, that the renderer runs in the OS sandbox, that `window.portfolio` exists and `window.require` doesn't, and that the app opens the saved folder. It then edits one photo description, presses Save, waits for the message that says how to publish, and compares the catalog and the photography script with the expected bytes. The folder is a temporary folder holding copies of `data/`, `js/` and the three generated pages, so the test never touches the real checkout and skips the images.

`backend/storage/portfolio.test.ts` saves into a copy of this repository and compares every file before and after. A save without edits changes nothing, which also shows that the generators reproduce the committed site files. An edit to one photo changes only its catalog entry and, unless it is a lock, the photography script; unlisting the first photo also changes the home page, whose Photography card starts on it. An edit to one Engineering body or Archive caption changes only that record and its page section. A body with a script, an event handler and a `javascript:` link reaches the page without them. A save that fails while writing leaves every file as it was. Loading a folder without the website's files, or with a catalog in the old apps' format, fails with an error that names the files. `backend/storage/images.test.ts` checks that the image protocol serves a site image and refuses files outside the image folders.

`backend/imaging/render.test.ts` renders a HEIC and a rotated JPEG and checks that each comes out as an upright WebP, at most 1000 px on the long side, with the rights in EXIF and XMP and the AI-training notice. It checks that a JPEG with GPS and a camera's metadata keeps none of it, that a straightened white image has no dark corners, and that the image has the chosen size and is never enlarged. `backend/imaging/keep.test.ts` checks that Keep hidden data copies each kind alone, in every output format, and never the camera's preview or its maker's block. `backend/imaging/tiles.test.ts` checks that each protection can be added alone, and that the tiled watermark covers the whole image, keeps its brightness and is listed only where the finished file still shows it. On flat gray images `render.test.ts` checks the corner watermark: the grape logo, then the text, 2.6% of the short side high and 2.4% from the bottom right corner, lighter on a dark background and darker on a light one, faint, and nowhere else in the image, and that its letters and logo keep the shapes sharp draws for them directly. The logo is `assets/homepage-2026/grape-hover.png` in this repository. The HEIC is `backend/imaging/fixtures/rotated.heic`, a 64 × 32 red and blue image stored with a HEIF rotation; the JPEGs are images from this repository. `backend/storage/add.test.ts` adds a photo to a copy of this repository and checks that only the image, the catalog and the photography script change, with the new tag at the end of the tags. It also checks that a new photo named like an existing one, ignoring case, changes nothing, that Overwrite replaces that photo's image, description and tags in place, keeping its visibility, priority and lock, and that Edit Image replaces only the image and its size.

`frontend/home/blocks.test.ts` checks that no move puts a block above the intro and that new blocks and cards get free ids. `backend/site/home.test.ts` checks the generated home page and that the preview equals it, reading only the stylesheets in `css/` that the page links.

`frontend/photography/arrangement.test.ts` checks that drags and the Arrangement menu leave locked photos at their indexes. `frontend/app/editor.test.ts` checks that an edit made while a save runs stays unsaved. `frontend/app/ItemList.test.ts` checks that two items with the same title get distinct ids, which become page anchors. `frontend/projects/media.test.ts` checks what adding or replacing a file stores in a project, and that moving a project to the other page and back restores the catalogs, Home cards and Library. `backend/site/gallery.test.ts` runs the website's `js/photography.js` on the real catalog with a small fake DOM, and checks that the gallery shows visible photos in catalog order, with and without a tag filter. `backend/site/videos.test.ts` opens the real `engineeringdesign.html` in an Electron window and checks that only an open project loads and plays its videos, that a video the visitor paused stays paused, and that a video with kept sound starts silent and is heard alone. `backend/video/clips.test.ts` runs the pinned ffmpeg on clips it makes, and checks the versions, their sizes, a damaged file, and that stopping leaves no files. It also checks each protection: that the marks are in the picture of both versions, that the original is copied bit by bit without them, that a mark is never drawn twice, and that the copyright and the notice are in the file. `backend/imaging/facts.test.ts` checks what Studio reads from an image file: its size as shown, format, color and hidden data. `backend/video/window.test.ts` imports videos and an image through the built app, with the file dialog answered by the test, and optimizes one in the Library. `backend/storage/replace-clip.test.ts` checks that replacing a video keeps every other file, and changes nothing when it fails.

GitHub CI runs `.github/workflows/portfolio-studio.yml` on every pull request: on Linux, Windows and macOS it runs `npm ci`, the type check, `npm test` and `npm run make`. It keeps no installer for now ([why](261225_video-step.md)), so build one on the tester's kind of computer.

Publishing installers is switched off ([why](261225_video-step.md)). `.github/workflows/portfolio-studio-release.yml` still checks that they build. They are unsigned.

The owner checks the rest by hand with the release checklist.

### How visible the tiled watermark is

The owner's target is "basically impossible to spot" at the size the Photography page shows, and "barely visible" on a closer look. When `STRENGTH` in `backend/imaging/tiles.ts` or the output quality changes, measure it again.

The measure is a model of the eye's sensitivity to brightness and color, where 1 is the least that a practised observer who knows where to look can detect. Each photo is encoded eight times with a little noise, with and without the text, and the mean difference is what the text leaves in the file. The page is seen at 40 CSS pixels per degree, about 60 cm from a desktop monitor, and "closer" is the file enlarged three times. Measured on 2026-12-28 on the 29 published photos, after WebP at quality 78:

|                                                  | At page size | Enlarged three times |
| ------------------------------------------------ | ------------ | -------------------- |
| Target                                           | 1 or less    | About 1 to 2         |
| Typical photo                                    | 0.65         | 1.04                 |
| Highest photo                                    | 1.06         | 1.62                 |
| The watermark removed in November, typical photo | 4.46         | 7.43                 |

- 28 of the 29 photos are below 1 at page size. The one at 1.06 has a smooth dark sky.
- 19 photos reach 1 when enlarged. In the 10 others, mostly night photos, the text shows only in the lighter parts, and one of them carries none that can be seen.
- Black and white cannot hold a tint. Perfectly flat strong colors reach 1.1 to 2.0 at page size, because nothing in them hides the text; no published photo is like that.

Videos use the same strength. Measured on test copies of the six videos on the site, in the smaller version, at the size the project pages show them, on the mean of six frames as the eye sees a playing video:

- At page size, five of the six are at 0.92 or less, and one with a white background is at 1.16. Enlarged three times they measure 0.8 to 2.1.
- Four keep the text in every frame. In the two with fast movement the compression drops it from many frames, so the window lists one of them without the tiled watermark. Its pulses stay below what can be seen at page size.
- The files grow by 2% at most.

## macOS signing exception

The private macOS build is signed ad hoc with Hardened Runtime, so every process that loads Electron Framework needs `com.apple.security.cs.disable-library-validation` (and `allow-jit`). The main app and its four helper apps (`Portfolio Studio Helper`, `(GPU)`, `(Renderer)`, `(Plugin)`) therefore hold exactly those two entitlements, set in `forge.config.ts` from `scripts/macos-adhoc-main-entitlements.plist`. Electron Framework holds none, and Electron sandboxing is unchanged. The owner approved extending the exception to the helpers because without it the GPU and network processes cannot start. `scripts/macos-signing-policy.sh` fails the build if any helper is missing, is not ad-hoc signed with Hardened Runtime and no Team ID, lacks either entitlement, or has any other entitlement; `scripts/macos-signing-policy.test.sh` covers each case.

## Release checklist

Copy this list into the PR description and fill it in for each platform.

- [ ] The installer (`.deb`, `.exe` or `.dmg`) installs, and the installed app launches.
- [ ] Settings shows the app, Electron, Sharp and libvips versions.
- [ ] Choose folder picks the website checkout, and the app opens it after a relaunch.
- [ ] A resized or maximized window comes back that way after a relaunch.
- [ ] After closing the window on a second monitor and unplugging that monitor, the app opens on the remaining display.
- [ ] Photography and Projects list their items with images, and Preview opens each page in the default browser.
- [ ] In Photography, an edit, a lock, a drag and an Arrangement menu mode (for example Color harmony) each save, undo and redo work, and the saved page shows the new order.
- [ ] In Projects, an edit, an added item, a drag and a move between Main and Archive each save, and only the project sections of the pages change.
- [ ] In the Photo Editor, a phone HEIC imports, and rotate, straighten and the crop handles work with a mouse and a trackpad. Add to Photo Catalog changes only the new image, `data/media-catalog.json` and `js/photography-catalog.js`.
- [ ] The added image shows the grape logo and the watermark text in the bottom right corner, like the site's other images, and the text again across the photo as a faint tint once zoomed in, and `exiftool` lists the author, copyright, usage terms and AI-training notice, and no GPS.
- [ ] After a relaunch, the draft list still shows an unfinished import. Edit Image reopens an added photo, and after moving its original, Relink finds it.
- [ ] After a discard in GitHub Desktop, Reload shows the discarded state.
- [ ] Linux from source: after the setup above, `Launch.sh` starts the app.
