export interface ManualSection {
  id: string;
  title: string;
  /** Paragraphs; a line starting with "- " is a bullet. */
  text: string[];
}

export const MANUAL: ManualSection[] = [
  {
    id: "overview",
    title: "Overview",
    text: [
      "Portfolio Studio edits the website in your website folder. It writes files only: to publish, commit and push in GitHub Desktop. The app never commits.",
      "The sidebar has Home and Projects, which holds the bookmarks of every project and of Photography, then the Library and the Photo Editor. Settings and Help are the two icons at the bottom.",
    ],
  },
  {
    id: "start",
    title: "Saving and reloading",
    text: [
      "In Settings, press Choose folder and pick the website folder, the one that holds data and index.html. The app opens it at every launch.",
      "Edits stay unsaved until you press Save. Preview opens the saved page in your default browser. After a pull or a discard in GitHub Desktop, press Reload, which also drops unsaved edits.",
      "If a file changed outside the app since you loaded it, Save stops and asks you to Reload.",
    ],
  },
  {
    id: "home",
    title: "Home",
    text: [
      "The home page is a list of blocks, shown on the site in list order. The intro (title and tagline) always comes first. Choose Image block or Cards block and press Add; drag a block or use the up and down buttons to reorder.",
      "- Live preview shows your unsaved edits as Save would write them, at a desktop or a phone width. It leaves out the menu, the footer and the cross-fade.",
      "- Image block: one wide image. Replace from library swaps it. Drag the picture to choose the part that stays when the page crops it.",
      "- Cards block: a row of cards. Each has a title, a context line and the page or project it opens. Its images are either ones you choose or the first photos listed in Photography. Drag a chosen image to move all of the card's images in their frame.",
      "- Cross-fade fades through a card's images on the site. A card with chosen images needs at least one before you can save.",
      "Images come from the Library, whichever page they are assigned to. To use a new one, add it with the Photo Editor or to a project first.",
    ],
  },
  {
    id: "projects",
    title: "Projects",
    text: [
      "The bookmarks at the top are every project, in the site's order: Main shows on the Engineering page, Archive on the Design page. Press one to open it. Its text, photos and videos show below, in page order.",
      "- To move something, drag it onto another bookmark, where it goes last. To choose its exact spot, hold it over the bookmark until that project opens, then drop it between two items. Move to… does the same without dragging. Everything set on an item goes with it, and one undo takes the whole move back.",
      "- To select several, hold Ctrl or Cmd, or hold Shift for a range. Drag inside the project, or press Alt with an arrow key, to change the order.",
      "- Drag a bookmark to change the order of the projects, or to the other group. Home cards that link to it follow.",
      "- The small + beside Main or Archive makes a new project.",
      "- Add… shows every photo and video already in the app, newest first. Search by name, description or project, or show only photos, only videos or the ones not used yet. Hover for a name and where it is used. Pick several, or double-click one. Import from computer… brings new ones in, and picks them. Imported images follow the same rules as photos: upright, at most 800 px on the long side, WebP, with the watermark and rights. New items go after the selected ones, or to the end. A video first opens the import window (mp4, mov or webm).",
      "- Add text puts a text anywhere among the photos. A text with nothing in it goes away.",
      "- Remove takes the selected items out of the project. Their files stay in the Library.",
      "Edit… opens the selected item, as a double click does. A photo or video has a caption, a credit line, a prominence and a crop mode. Square crops the item, and dragging moves it in its frame. Alt text is the same on every page that uses the file; an image without one is marked No description.",
      "Details holds the project's title, heading, context and bookmark.",
      "- To choose the part of a picture that shows, drag it in its frame, or click it and press the arrow keys (with Shift for larger steps).",
      "- Bookmark is what the project shows in the row on the Home page. A blank title uses the project's own. Closed title is the short title shown large while the bookmark is closed on a computer; a blank one uses the title, and a word over 7 letters makes it smaller. On a computer, a closed bookmark shows a shorter title instead, which Studio keeps but does not edit yet. The picture starts as the project's first image, and Choose from library picks another from the files already imported. Closed and Hovered are the bookmark on the Home page, and Open is the project being read, where the row is lower. Dragging one moves all three: the tall ones move sideways, and Open usually up and down. The numbers beside its title and subtitle count letters against what the smallest screens can show; a longer text is kept, but its end can be cut off there. Icon is the small drawing on the bookmark, over its title on a computer and alone on a phone; a new project starts with a wrench, or a box in the archive. The heading over the archive bookmarks is in Home, under the Projects block.",
      "- Active shows the project on the site, and is on for a new project. Off hides it, but not privately: the website's files can still be read by anyone.",
      "Videos: each one opens a window that plays the original beside a smaller version. The table shows what each version changes in the file you picked, measured on the files themselves; what changes is in bold. Nothing enters the website folder until you choose, and the file you picked is never changed.",
      "- Use smaller: at most 1280 px on the long side and 30 frames a second. Keep original: the same picture. Both leave out hidden data such as the place it was filmed.",
      "- Bit rate is the average of the whole file, sound included. Sound that is kept becomes stereo at 128 kbit/s in the smaller version. Hidden data is what the file says besides its picture and sound: the place, the date, the camera or anything else.",
      "- Keep sound is off each time. Without it, the sound is taken out of the website's copy. A tile badged Sound has it. A video with sound still starts silent on the page, with a button that turns the sound on.",
      "- Cancel skips that video and goes on to the next.",
      "- A file over 100 MB cannot be used, because GitHub refuses it. Orange text marks a file over 50 MB, a video over 60 seconds, and a project whose videos pass 20 MB together. HDR videos are not supported.",
    ],
  },
  {
    id: "photography",
    title: "Photography",
    text: [
      "Press the Photography bookmark in Projects. Its photos are the gallery in site order. Search matches the description, file name and tags. Drag photos to reorder, or use the Arrangement menu to suggest an order.",
      "A photo dragged here from a project needs at least one tag first. Photography shows no captions, but keeps them for when the photo moves back to a project. Texts and videos can't go here.",
      "Edit… opens the selected photo:",
      "- Description: the alt text screen readers read aloud. It is required.",
      "- Tags: each tag is also a filter on the site.",
      "- Display priority: Low, Normal, Portrait boost or Featured.",
      "- Time: the Photography bookmark (Day, Dusk or Dark) that leads to this photo. Blank follows the photo before it.",
      "- Active shows the photo in the gallery; off hides it, but its file stays public. Lock position keeps it in place during arrangement.",
      "- Rename changes the catalog name and its image. Delete moves the photo's unshared files to the Trash.",
      "- Edit Image reopens the photo in the Photo Editor to replace its image.",
    ],
  },
  {
    id: "media",
    title: "Library",
    text: [
      "The Library lists every file the site uses, with the pages it is assigned to. Search by file name or description, or filter by page.",
      "- Description is the alt text. It is the same on every page, so editing it changes every use of the file.",
      "- Pages: tick Engineering, Design or Photography for a file. Unticking Photography removes the photo from the gallery and keeps the file here. Engineering and Design stay ticked while a project uses the file.",
      "- Used in lists each place the file appears. Remove from library is available only for a file nothing uses; the file itself stays on disk.",
      "Renaming a photo in Photography renames its file everywhere it is used. Deleting a photo is refused while another page uses its file.",
    ],
  },
  {
    id: "photo-editor",
    title: "Photo Editor",
    text: [
      "Import originals picks one or more photos, each kept as a draft in the list until you add or discard it. Your private originals are never changed.",
      "- Crop draws, moves and resizes a crop. Aspect, W and H set its shape; Landscape and Portrait flip it; Clear crop removes it.",
      "- Level horizontal and Level vertical: drag along a line that should be level. Type an angle in the Angle box to rotate, or press Auto-level.",
      "- Undo and Redo step through angle and crop changes; Reset removes every edit after you confirm.",
      "- Grid shows Thirds, Center or Golden guides; Zoom and the mouse wheel zoom; with no tool selected, drag to move the photo. Hold Show original to compare.",
      "Name, Filename suffix and Output filetype decide the website file. Pages chooses where the photo goes: Photography (which also needs at least one tag), Engineering, Design, or several. Add needs a name, a description and a page, and saves right away, so Save or reload other edits first. With two or more drafts, Add all drafts adds each with its saved edits: choose the pages, tags and filetype once, and give each photo a name and description. The image is converted to up to 800 px on its long side with the watermark and rights from Settings.",
    ],
  },
  {
    id: "settings",
    title: "Settings",
    text: [
      "Appearance is Light, Dark or System (follows your computer). Choose folder changes the website folder.",
      "Author, Copyright, Usage terms, Watermark text and the corner logo apply to every image the app adds or replaces.",
    ],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    text: [
      "Shortcuts use Ctrl on Windows and Linux and Cmd on macOS.",
      "- Ctrl or Cmd + S: Save.",
      "- Ctrl or Cmd + Z: undo a catalog edit. Ctrl or Cmd + Shift + Z, or Y: redo.",
      "- In a project: arrow keys go from item to item, Space selects, Enter edits, Delete removes, and Alt with an arrow key moves the selected ones.",
      "- Esc cancels a drag. In the Photo Editor it goes back to moving the photo.",
    ],
  },
];

/** Sections whose title or text contains every word of `query`. */
export function searchManual(sections: ManualSection[], query: string): ManualSection[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  return sections.filter((section) => {
    const haystack = `${section.title} ${section.text.join(" ")}`.toLowerCase();
    return words.every((word) => haystack.includes(word));
  });
}
