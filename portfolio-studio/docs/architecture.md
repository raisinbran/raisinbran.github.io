# Architecture

Portfolio Studio is one Electron app. The backend in `backend/` runs in the main process and owns every file and setting. The frontend in `frontend/` is a React and Mantine page in a sandboxed renderer.

## Using the app

1. In Settings, press Choose folder and pick the website folder, the one that holds `data/` and `index.html`. The app opens it at every launch.
2. Edit Home, Projects or Photography, then press Save or Ctrl+S (Cmd+S on macOS). Preview opens the saved page in the default browser.
3. To add a photo, open the Photo Editor, press Import originals (several can be chosen at once), rotate, straighten and crop it, then fill in its name, description and tags and press Add to Photo Catalog. Edit Image in Photography reopens an added photo.
4. To publish, commit and push in GitHub Desktop. The app never commits.
5. After a pull or a discard in GitHub Desktop, press Reload.

## Frontend and backend

The frontend imports `backend/api/` with `import type` only, so no backend code runs in the renderer. The renderer's Vite build fails when any module under `backend/` enters its bundle. `backend/api/` has its own tsconfig without Node or DOM types, so its types stay usable on both sides.

## Calls between them

`backend/api/api.ts` declares every method, and `backend/ipc.ts` lists their names. The compiler checks that the two match. The preload exposes those names on `window.portfolio`, each forwarding to `ipcRenderer.invoke`. The main process answers only calls from the app window's top-level frame. Methods return errors as values, `{ ok: false, error }`, so the frontend handles each failure where it makes the call.

## Website files

The optional `data/media-library.json` records which pages (Photography, Engineering, Design, Home) each image or video is assigned to and one shared description per file; when it is absent the app derives it from the catalogs. Photography entries whose `thumbnail` is a path (`images/Photography/<file>`) are shared by path. A rename changes only the catalog name and keeps the file; Edit Image on a file another page uses writes a new file and repoints every page. New Photo Editor photos are written to `images/Photography/` for the pages chosen when adding, and Add all drafts adds every draft in turn.

The three catalogs in `data/` hold the website's content. `data/projects-catalog.json` holds the projects, each with a `place`: `main` projects are the bookmarks of the main page, `index.html`, and `archive` projects its "Archival Work" bookmarks. All of them open there. `engineeringdesign.html` and `creativedesign.html` send visitors to the same project on the main page, and show their own copy only where scripts are off. Every save regenerates four files from them: `js/photography-catalog.js` and the marked regions of `index.html`, `engineeringdesign.html` and `creativedesign.html`. A save skips each file whose bytes would not change, so saving without edits changes nothing. A save refuses to write when any of these files changed after the app loaded it, because saving stale data after a pull would undo the pulled work. The owner then presses Reload.

Engineering project text is HTML. A save passes each body that differs from the saved catalog through sanitize-html, which keeps only the tags the rich text editor makes, so a script or event handler from the renderer never reaches the site. A text that some saved project already has counts as unedited, so moving one changes nothing in it. Unedited bodies are left alone, because sanitizing rewrites markup such as entities and inline styles, and a save without edits must change nothing. The first edit to a body therefore also tidies it: inline styles, classes and layout `div`s go, and entities such as `&rtrif;` become characters.

The photography page and the home page show the visible photos in catalog order, so the order in the app is the order on the site. A lock (`locked`) lives only in the catalog; the generated script leaves it out.

## The home editor

`data/home-catalog.json` holds the home page as an ordered list of blocks: one intro, which is always first, then any number of image and cards blocks. `frontend/home/HomeView.tsx` edits the list.

The live preview must match what a save writes, so it uses the same generator. On each edit the frontend sends the unsaved catalogs to `home.preview`, which returns the page and the text of its stylesheets and writes nothing. The frontend shows them in an iframe laid out at a desktop or phone width, so the site's breakpoints apply, and scales it to fit. The iframe's sandbox allows no scripts. The menu and footer are left out, because their images lie outside the folders that the `portfolio:` protocol serves.

To add a block type, change `HomeBlock` in `backend/catalogs/schema.ts`, `homeBlock` in `backend/site/generate.ts`, and the labels and fields in `frontend/home/`. If the block uses files, also change `usesByFile`, `setAlt` and `repointUses` in `shared/library.ts`.

## The project editor

`frontend/projects/ProjectsView.tsx` shows every project as a bookmark, with Photography between the Main and Archive ones, and below them the contents of the open one. `Shelf.tsx` is the bookmarks, `ContentsGrid.tsx` the contents, and `DetailsDrawer.tsx` the fields of a project or of one item. `drag.ts` follows the pointer itself instead of using dnd-kit like the app's lists: holding items over a bookmark opens that project, which removes the element that a dnd-kit drag needs. `frontend/projects/media.ts` holds the changes to a project. A project has the same fields in either place. Moving one changes `place`, repoints the Home cards that link to it and moves its files' page assignment in the Library.

A project's texts, photos and videos are one list on the page. The catalog keeps a text that comes first in `bodyHtml` and any other as a `text` item in `media`, so a project without later texts has the same data and page as before. On the page, a later text is a card of its own beside the photos after it, and a text right after another one joins that card. `frontend/projects/contents.ts` joins the two and holds every move between projects and Photography. A photo in Photography keeps the `caption`, the `credit` and the crop (`projectCrop`) it had in its project, which the generated script leaves out.

## Unsaved edits and undo

Unsaved edits live in one zustand store, `frontend/app/editor.ts`, with zundo keeping the undo history. Saving or loading clears the history, because git keeps the history of saved work. The Projects screen holds its selection by place, so `onHistoryStep` tells it about each undo and redo, and the selection and an open editor follow their items. In a text field, the undo and redo shortcuts act on that field's typing, as the browser does. The Engineering body editor, TipTap, keeps its own undo history while it has focus. Elsewhere the shortcuts step through the app's history, which also holds the field and body edits. A save keeps any edit made while it ran as an unsaved edit.

## Photos and images

The Photo Editor never sees an original's path. The backend registers each original and gives the UI an id. Every proxy and render runs in a worker thread, one at a time, because decoding a phone's HEIC takes about a second and would otherwise freeze the window. A new job or Cancel ends the running one, so an old render never becomes the image that Add writes. Add writes the latest render, which the backend holds in memory, and the editor keeps Add off while a render runs or after the recipe changes.

A crop is measured inside the safe rectangle: the largest rectangle with the original's shape that fits inside the straightened photo. The proxy shows exactly that rectangle and the crop handles draw over it, so the frontend needs no rotation geometry and no crop shows blank corners.

Adding a photo writes its image, `data/media-catalog.json` and the photography script in one save. Add and Edit Image need saved edits, because that save checks the files against the loaded revision, as every save does.

## Videos

`backend/video/clips.ts` converts chosen videos one after another, in a queue of their own: image jobs replace each other, so opening a photo would stop a video. Each clip gets a folder under `clips/` in the user data folder, holding both versions with and without sound, so ticking Keep sound needs no new work. `frontend/projects/ClipWindow.tsx` asks for the progress and plays the versions by the clip's id; it never sees a path. Choosing a version copies that one file into `video/<project>/`. Choosing, Cancel and closing the app delete the clip's folder, and the app stops ffmpeg before it quits.

A media item with `sound` gets `data-sound` on the page, and `js/projects.js` then adds the sound button. An item without it generates the same page as before.

## Security

The renderer runs in the OS sandbox with context isolation and no Node, and the app denies navigation and new windows. The sandbox stays on everywhere, because the app edits the owner's files. On Linux, running from source needs the one-time setup in `testing.md`.

The renderer sees images only through the read-only `portfolio:` protocol, which serves image files from the website's image folders, and the versions of the videos being imported, by id.

## Private data

Three electron-store files live in Electron's user data folder: the settings, including the watermark and rights (`settings.json`), the window state (`window-state.json`), and the Photo Editor's drafts and the original and recipe of each added photo (`photos.json`). The originals themselves stay where the owner keeps them. The folder is:

- Linux: `~/.config/Portfolio Studio/`
- Windows: `%APPDATA%\Portfolio Studio\`
- macOS: `~/Library/Application Support/Portfolio Studio/`

The app checks each file with zod when it reads it, and uses the defaults when a file is missing or invalid.
