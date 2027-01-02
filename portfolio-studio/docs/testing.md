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

`backend/launch.test.ts` saves a settings file in a fresh user data folder, then launches the built app with the sandbox on. It checks that the page renders, that the renderer runs in the OS sandbox, that `window.portfolio` exists and `window.require` doesn't, and that the app opens the saved folder. It then opens Photography, edits one photo description, presses Save, waits for the message that says how to publish, and compares the catalog and the photography script with the expected bytes. The folder is a temporary folder holding copies of `data/`, `js/` and the three generated pages, so the test never touches the real checkout and skips the images.

`backend/bookmark-editor.test.ts` changes a bookmark's title and icon and moves its picture in the built app, saves, and checks the Home page and that the Engineering page stays as it was. It then turns the project's Active off and checks that its bookmark is gone. `frontend/app/crop.test.ts` checks the dragging, and `frontend/projects/bookmark.test.ts` that blank fields leave the catalog.

`backend/storage/portfolio.test.ts` saves into a copy of this repository and compares every file before and after. A save without edits changes nothing, which also shows that the generators reproduce the committed site files. An edit to one photo changes only its catalog entry and, unless it is a lock, the photography script; turning the first photo's Active off also changes the home page, whose Photography card starts on it. An edit to one Engineering body or Archive caption changes only that record and its page section. A body with a script, an event handler and a `javascript:` link reaches the page without them. A save that fails while writing leaves every file as it was. Loading a folder without the website's files, or with a catalog in the old apps' format, fails with an error that names the files. `backend/storage/images.test.ts` checks that the image protocol serves a site image and refuses files outside the image folders.

`backend/imaging/render.test.ts` renders a HEIC and a rotated JPEG and checks that each comes out as an upright WebP, at most 800 px on the long side, with the rights in EXIF and XMP and the AI-training notice. It checks that a JPEG with GPS and a camera's metadata keeps none of it, and that a straightened white image has no dark corners. On flat gray images it checks the watermark: the grape logo, then the text, 2.6% of the short side high and 2.4% from the bottom right corner, lighter on a dark background and darker on a light one, faint, and nowhere else in the image, and that its letters and logo keep the shapes sharp draws for them directly. The logo is `assets/homepage-2026/grape-hover.png` in this repository. The HEIC is `backend/imaging/fixtures/rotated.heic`, a 64 × 32 red and blue image stored with a HEIF rotation; the JPEGs are images from this repository. `backend/storage/add.test.ts` adds a photo to a copy of this repository and checks that only the image, the catalog and the photography script change, with the new tag at the end of the tags. It also checks that a new photo named like an existing one, ignoring case, changes nothing, that Overwrite replaces that photo's image, description and tags in place, keeping its visibility, priority and lock, and that Edit Image replaces only the image and its size.

`backend/project-contents.test.ts` undoes and redoes a move while the moved photo is open for editing, in a project and in Photography, and checks that it stays the one being edited. It also calls off a move to Photography while the photo is being measured. Another test drags a text and a photo onto another project's bookmark in the built app, waits until that project opens and drops them between two of its photos. It checks the order, that one undo takes back the move, and that both pages follow after a save. `frontend/projects/shelf-layout.test.ts` checks that every bookmark fits the window's width without scrolling.

`frontend/media/gallery.test.ts` checks what the Add gallery shows for each search and filter, newest first, and that an imported file is there before anything uses it.

`frontend/projects/contents.test.ts` checks that texts, photos and videos move together and in order, that a move back restores them, and that Photography takes photos only and keeps their captions. `backend/site/project-pages.test.ts` also puts a text after a project's first photo, and checks its place on a computer and a phone.

`frontend/home/blocks.test.ts` checks that no move puts a block above the intro and that new blocks and cards get free ids. `backend/site/home.test.ts` checks the generated home page and that the preview equals it, reading only the stylesheets in `css/` that the page links.

`frontend/photography/arrangement.test.ts` checks that drags and the Arrangement menu leave locked photos at their indexes. `frontend/app/editor.test.ts` checks that an edit made while a save runs stays unsaved. `frontend/app/ItemList.test.ts` checks that two items with the same title get distinct ids, which become page anchors. `frontend/projects/media.test.ts` checks what adding or replacing a file stores in a project, and that moving a project to the other page and back restores the catalogs, Home cards and Library. `backend/site/gallery.test.ts` runs the website's `js/photography.js` on the real catalog with a small fake DOM, and checks that the gallery shows visible photos in catalog order, with and without a tag filter. `backend/site/videos.test.ts` opens the real `engineeringdesign.html` in an Electron window and checks that only an open project loads and plays its videos, that a video the visitor paused stays paused, and that a video with kept sound starts silent and is heard alone. `backend/video/clips.test.ts` runs the pinned ffmpeg on clips it makes, and checks the versions, their sizes, a damaged file, and that stopping leaves no files. `backend/video/window.test.ts` imports videos through the built app, with the file dialog answered by the test.

GitHub CI runs `.github/workflows/portfolio-studio.yml` on every pull request: on Linux, Windows and macOS it runs `npm ci`, the type check, `npm test` and `npm run make`. It keeps no installer for now ([why](261225_video-step.md)), so build one on the tester's kind of computer.

Publishing installers is switched off ([why](261225_video-step.md)). `.github/workflows/portfolio-studio-release.yml` still checks that they build. They are unsigned.

The owner checks the rest by hand with the release checklist.

### macOS signing exception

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
- [ ] The added image shows the grape logo and the watermark text in the bottom right corner, like the site's other images, and `exiftool` lists the author, copyright, usage terms and AI-training notice, and no GPS.
- [ ] After a relaunch, the draft list still shows an unfinished import. Edit Image reopens an added photo, and after moving its original, Relink finds it.
- [ ] After a discard in GitHub Desktop, Reload shows the discarded state.
- [ ] Linux from source: after the setup above, `Launch.sh` starts the app.
