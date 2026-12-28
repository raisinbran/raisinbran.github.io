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
      "The sidebar has the site pages (Home, Projects, Photography), then the Library and the Photo Editor. Settings and Help are the two icons at the bottom.",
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
      "- Image block: one wide image. Replace from library swaps it; Position is the point kept in view when the page crops it.",
      "- Cards block: a row of cards. Each has a title, a context line and the page or project it opens. Its images are either ones you choose or the first photos listed in Photography.",
      "- Cross-fade fades through a card's images on the site. A card with chosen images needs at least one before you can save.",
      "Images come from the Library, whichever page they are assigned to. To use a new one, add it with the Photo Editor or Import files first.",
    ],
  },
  {
    id: "photography",
    title: "Photography",
    text: [
      "The list is the gallery in site order. Search matches the description, file name and tags. Drag photos to reorder, or use the Arrangement menu to suggest an order.",
      "- Description: the alt text screen readers read aloud. It is required.",
      "- Tags: each tag is also a filter on the site.",
      "- Display priority: Low, Normal, Portrait boost or Featured.",
      "- Unlist hides the photo from the site; Lock position keeps it in place during arrangement.",
      "- Rename changes the catalog name and its image. Delete moves the photo's unshared files to the Trash.",
      "- Edit Image reopens the photo in the Photo Editor to replace its image.",
    ],
  },
  {
    id: "projects",
    title: "Projects",
    text: [
      "One list holds every project. Those under Main show on the Engineering page, those under Archive on the Design page, in list order.",
      "- Move a project with Place, by dragging it under the other heading, or with the up and down buttons. Home cards that link to it follow.",
      "- Add (beside the New project title field) creates a project in the group of the selected one.",
      "- Each project has a title, heading, context, a cover image with its position, and a body written in the rich text editor. Expanded and Hero control how it shows.",
      "- Unlist hides a project from its page. It is not private: the website's files can still be read by anyone.",
      "Media: Add from library lists the files assigned to that page in the Library and adds the ones you tick; the file path is read-only, and Replace from library swaps it. Import files picks images and videos (mp4, mov or webm), puts them in the website folder and adds them to the project. Images follow the same rules as photos: upright, WebP, with the protections from Settings, and at most 1000 px on the long side unless you choose another size. A window first shows what changes in each image, with Resolution, Protect with and Keep hidden data for each one, and nothing enters the website folder until you press Add.",
      "Videos: each one opens a window that plays the original beside a smaller version. The table shows what each version changes in the file you picked, measured on the files themselves; what changes is in bold. Nothing enters the website folder until you choose, and the file you picked is never changed.",
      "- Use smaller: compressed for the web, at most 1280 px on the long side and 30 frames a second. Smaller version has a list for each: choose Original size or Original frame rate to lower neither. The table shows what your choice does to the file. Keep original: the same size and frame rate. Without a visible watermark its picture is copied unchanged; with one it has to be converted again, close to the look of your file, and the window says so. Both leave out hidden data, such as the place it was filmed, unless you keep it.",
      "- Bit rate is the average of the whole file, sound included. Sound that is kept becomes stereo at 128 kbit/s in the smaller version. Hidden data is what the file says besides its picture and sound: the place, the date, the camera or anything else.",
      "- Protect with has the same four switches as for a photo, set as in Settings, and changes them for this video only. The two watermarks are drawn during the conversion, so each video loses quality once, not twice; switching on or unticking one converts the video again. The marks stay still for the whole video. A box is grey when Studio put that mark on the video before.",
      "- Copyright and AI notice are written into the finished file. A WebM file that you keep as it is holds the copyright and the words of the notice, but has no place for the note that software reads.",
      "- Keep hidden data has a switch for each kind in the file you picked, off each time. What you switch on is copied to the website's file, where anyone who saves it can read it; the warning sign beside each switch says what it gives away. A grey switch is a kind Studio cannot copy.",
      "- Keep sound is off each time. Without it, the sound is taken out of the website's copy. A video with sound still starts silent on the page, with a button that turns the sound on.",
      "- Cancel skips that video and goes on to the next.",
      "- A file over 100 MB cannot be used, because GitHub refuses it. Orange text marks a file over 50 MB, a video over 60 seconds, and a project whose videos pass 20 MB together. HDR videos are not supported.",
      "- Each item has alt text, a caption, a credit line, a position, a prominence and a crop mode. Alt text is the same on every page that uses the file; an image without one is marked No description.",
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
      "- Optimize makes a video smaller. It opens the same window as importing one, comparing with the file on the site now, and Keep sound starts as the video is now. The version you choose replaces the file at once and is saved; the old file goes to the Trash, and Undo does not bring it back. Save or discard your edits first.",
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
      "The table under the preview compares your original with the website image, measured on both files; what changes is in bold. Images have no bit rate. WebP is saved at quality 78 of 100 and JPEG at 90, and PNG loses nothing. Color is listed when it changes: the website images are always sRGB, 8-bit. Hidden data is what a file says besides its picture; yours is removed, and the copyright and AI notice are written instead. Your original is never changed.",
      "Protect with has a switch for each protection, set as in Settings. Change them for this photo only; switch off all four to leave the photo unprotected. The choice is saved with the draft, and Add all drafts has the same switches.",
      "- Corner watermark: the grape logo and your text, bottom right unless you pick another corner beside the switch. A very small image has no room for it.",
      "- Tiled watermark: your text repeated across the photo as a faint change of color, hard to notice at the size the site shows and readable when zoomed in. Black, white and very dark areas cannot hold it, and someone who knows how can still remove it.",
      "- Copyright: your name and copyright line, inside the file.",
      "- AI notice: your usage terms and a note for software that AI training is not allowed, inside the file. It asks, and cannot stop anyone.",
      "Keep hidden data copies the kinds you switch on: Place, Date, Camera, or Other for captions, keywords and notes. Anyone who saves the website image can then read them, so each switch has a warning sign that says what it gives away. The choice is saved with the draft, and Add all drafts has the same switches. Never copied: the rights in your original, its small preview, the camera maker's own block and the editing history.",
      "Name, Filename suffix and Output filetype decide the website file. Pages chooses where the photo goes: Photography (which also needs at least one tag), Engineering, Design, or several. Add needs a name, a description and a page, and saves right away, so Save or reload other edits first. With two or more drafts, Add all drafts adds each with its saved edits: choose the pages, tags and filetype once, and give each photo a name and description. Resolution is how long the long side of the website image may be: up to 1000 px unless you choose 1600, 2400 or Original size. Nothing is enlarged. A larger file loads slower, and is easier to copy in full quality.",
    ],
  },
  {
    id: "settings",
    title: "Settings",
    text: [
      "Appearance is Light, Dark or System (follows your computer). Choose folder changes the website folder.",
      "Author, Copyright, Usage terms and Watermark text are the words that the protections use. Protections on new files sets which of the four each new image and video starts with; each window can change them for one file.",
    ],
  },
  {
    id: "shortcuts",
    title: "Keyboard shortcuts",
    text: [
      "Shortcuts use Ctrl on Windows and Linux and Cmd on macOS.",
      "- Ctrl or Cmd + S: Save.",
      "- Ctrl or Cmd + Z: undo a catalog edit. Ctrl or Cmd + Shift + Z, or Y: redo.",
      "- Esc in the Photo Editor: back to moving the photo.",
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
