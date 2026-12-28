// Types only. The frontend imports this file with `import type`, so nothing here reaches the renderer bundle.
import type { z } from "zod";
import type { Catalogs as CatalogsSchema } from "../catalogs/schema";
import type { PhotoOutputFormat } from "../../shared/photo-format";

type R<T> = Promise<Result<T>>;

export interface PortfolioApi {
  /** Null when no folder is set or the folder is gone. */
  "portfolio.load"(): R<PortfolioView | null>;
  /** Asks for a folder and remembers it, or returns null when the owner cancels. */
  "portfolio.choose"(): R<PortfolioView | null>;
  "catalogs.save"(revision: Revision, catalogs: Catalogs): R<PortfolioView>;
  /** Asks for one or more originals and keeps a draft of each, or returns null when the owner cancels. */
  "photos.import"(): R<SourceHandle[] | null>;
  /** The original and recipe saved when the photo was added; "source-missing" when there is none or the file moved. */
  "photos.openSaved"(photoKey: string): R<SavedSource>;
  /** Asks for the photo's original and remembers it, or returns null when the owner cancels. */
  "photos.relink"(photoKey: string): R<SavedSource | null>;
  /** Screen-sized preview of the straightened original, uncropped. */
  "photos.proxy"(sourceId: string, orientation: Orientation): R<ImageRef>;
  /** Screen-sized preview of the unedited original, for the hold-to-compare eye button. */
  "photos.original"(sourceId: string): R<ImageRef>;
  /** The straighten value that levels the photo's dominant lines, or null when no clear lines are found. */
  "photos.autoLevel"(sourceId: string, orientation: Orientation): R<{ straighten: number | null }>;
  "photos.render"(sourceId: string, recipe: Recipe, format: PhotoOutputFormat): R<ImageRef>;
  /** What that render would change, without keeping it for `photos.add`. */
  "photos.change"(sourceId: string, recipe: Recipe, format: PhotoOutputFormat): R<ImageChange>;
  /** Stops the running proxy or render, which then returns "cancelled". */
  "photos.cancel"(): R<null>;
  /** Writes the source's latest render to the site. */
  "photos.add"(request: AddRequest): R<Added>;
  /** Reads thumbnail color statistics in the image worker; originals remain private. */
  "photos.appearance"(): R<Record<string, PhotoAppearance>>;
  /** The shape and version of a site image, so a file can join Photography. */
  "photos.measure"(src: string): R<{ width: number; height: number; version: string }>;
  /** Renames a catalog entry and its public derivative, never the private original. */
  "photos.rename"(revision: Revision, oldName: string, newName: string): R<PhotoChange>;
  /** Removes an entry and moves its unshared site derivatives to the OS Trash. */
  "photos.delete"(revision: Revision, photoName: string): R<PhotoChange>;
  /** The saved drafts whose originals still exist, each with a fresh source id. */
  "photos.drafts"(): R<Draft[]>;
  "photos.saveDraft"(sourceId: string, recipe: Recipe): R<null>;
  "photos.discardDraft"(sourceId: string): R<null>;
  /**
   * Asks for images and videos, or returns null when the owner cancels. Nothing enters the website
   * folder yet: images are converted by the photo rules and wait for `media.add`, and each video
   * waits in `clips`. The catalog itself changes only on Save.
   */
  "media.import"(section: MediaSection, ownerId: string): R<ImportedFiles | null>;
  /** Converts the image at this place in the list again with these choices. */
  "media.change"(index: number, choices: FileChoices): R<ImageChange>;
  /** Writes the converted images under the site and returns their catalog paths. */
  "media.add"(): R<ImportedMedia[]>;
  /** Forgets the converted images. */
  "media.discard"(): R<null>;
  /** The size on disk of these videos of the site together. */
  "media.videoBytes"(sources: string[]): R<number>;
  /** How far the smaller version of a chosen video is. The window asks repeatedly. */
  "clips.status"(clipId: string): R<ClipStatus>;
  /** Starts a smaller version of a video that is already on the site. */
  "clips.optimize"(src: string): R<ClipHandle>;
  /** Puts one version of an optimized video in its old file's place, which goes to the Trash. */
  "clips.replace"(
    revision: Revision,
    clipId: string,
    version: ClipVersion,
    keepSound: boolean,
  ): R<PhotoChange>;
  /** Copies one version of an imported video into the website folder and forgets the clip. */
  "clips.use"(clipId: string, version: ClipVersion, keepSound: boolean): R<ImportedMedia>;
  /**
   * Makes every finished version again with these choices. A visible mark or another size needs
   * a new conversion, and `clips.status` then says how far it is.
   */
  "clips.change"(clipId: string, choices: ClipChoices): R<ClipReady>;
  /** Stops the work on a clip and deletes what was made. The chosen file stays. */
  "clips.cancel"(clipId: string): R<null>;
  /** Opens the saved page in the default browser. */
  "site.open"(page: SitePage): R<null>;
  /** The home page these unsaved catalogs would make, written nowhere. */
  "home.preview"(home: Catalogs["home"], photography: Catalogs["photography"]): R<HomePreview>;
  "settings.get"(): R<AppSettings>;
  /** Changes the image settings; only "Choose folder" changes the folder. */
  "settings.set"(settings: ImageSettings): R<AppSettings>;
  "app.info"(): R<AppInfo>;
}

export type MediaSection = "engineering" | "archive";
export interface ImportedMedia {
  kind: "image" | "video";
  /** Relative to the website folder. */
  src: string;
  /** Only for a video whose sound the owner kept. */
  sound?: true;
}

export interface ImportedFiles {
  images: ConvertedImage[];
  clips: ClipHandle[];
}

/** An image waiting for `media.add`. */
export interface ConvertedImage {
  name: string;
  /** Shows the converted image. */
  url: string;
  change: ImageChange;
}

/** A kind of hidden data, which stays out of the website's files unless the owner keeps it. */
export type HiddenKind = "place" | "date" | "camera" | "other";

/** What an image file holds, read from the file itself. */
export interface ImageFacts {
  bytes: number;
  /** As shown, so a photo taken upright is taller than wide. */
  width: number;
  height: number;
  format: string;
  /** Such as "P3, 8-bit". */
  color: string;
  /** Data besides the picture: a `HiddenKind`, or "rights". */
  hidden: string[];
  /** The kinds Studio can copy to the website image. */
  keepable: HiddenKind[];
}

/** What Studio puts on a file against copying: two visible marks and two notes inside the file. */
export type Protection = "corner" | "tiled" | "copyright" | "ai";

/** Where the corner watermark goes. */
export type Corner = "bottom-right" | "bottom-left" | "top-right" | "top-left";

/** What the owner chose for one file; what is missing follows Settings. */
export interface FileChoices {
  /** The original's hidden data to copy; none when missing. */
  keep?: HiddenKind[];
  protect?: Protection[];
  /** Bottom right when missing. */
  corner?: Corner;
  /**
   * The longest side of the website's file in pixels, and null for the original's own. Nothing is
   * enlarged. When missing, `DEFAULT_IMAGE_SIZE`, or `DEFAULT_VIDEO_SIZE` for a video's smaller version.
   */
  longSide?: number | null;
}

/** The same for a video. */
export interface ClipChoices extends FileChoices {
  /** The most frames per second in the smaller version; `DEFAULT_FRAME_RATE` when missing. */
  fps?: number | null;
}

export interface ImageChange {
  /** The original, or null when its header cannot be read. */
  from: ImageFacts | null;
  to: ImageFacts;
  /** What the owner or Settings asked for. */
  protect: Protection[];
  /** What the finished image really has. */
  protections: Protection[];
}

/** A video the backend has registered. The UI never sees its path. */
export interface ClipHandle {
  /** Its versions play at `portfolio://clip/<id>/<original or smaller>[-sound]`. */
  id: string;
  name: string;
}

export type ClipVersion = "original" | "smaller";

/** What a video file holds, read from the file itself. */
export interface VideoFacts {
  bytes: number;
  /** In seconds; 0 when the file does not say. */
  duration: number;
  width: number;
  height: number;
  fps: number | null;
  format: string;
  codec: string;
  pixelFormat: string;
  audio: string | null;
  hasSound: boolean;
  /** Tags besides the picture and the sound: a `HiddenKind`, or "rights". */
  hidden: string[];
  /** The kinds Studio can copy to the website's file. */
  keepable: HiddenKind[];
  /** What the file really has. A visible mark counts only when Studio drew it. */
  protections: Protection[];
  /** Where Studio drew the corner watermark. */
  corner?: Corner;
}

/** The files with the clip's sound taken out and kept; the same one when there is none. */
export interface ClipFiles {
  silent: VideoFacts;
  withSound: VideoFacts;
}

export interface ClipReady {
  state: "ready";
  /** The file the owner picked, which is only read. */
  chosen: VideoFacts;
  /** Null when some browsers cannot play it; `portfolio://clip/<id>/still` then shows it. */
  original: ClipFiles | null;
  smaller: ClipFiles;
  /** What the owner or Settings asked for. */
  protect: Protection[];
  /** Changes when the pictures do, so that the window loads them again. */
  pictures: string;
}

export type ClipStatus =
  { state: "working"; progress: number } | { state: "failed"; message: string } | ClipReady;

export type Result<T> = { ok: true; value: T } | { ok: false; error: ApiError };

export interface ApiError {
  code:
    "changed-outside" | "invalid" | "name-conflict" | "source-missing" | "cancelled" | "internal";
  message: string;
  /**
   * "invalid" only, such as
   * `data/media-catalog.json photos #1 (DSCF3655_crop.jpg) alt: description is required`.
   */
  problems?: string[];
}

export type Catalogs = z.infer<typeof CatalogsSchema>;

/** The hash of each file as loaded; a save refuses to run when any file no longer matches. */
export type Revision = Record<string, string>;

export interface PortfolioView {
  folder: string;
  revision: Revision;
  catalogs: Catalogs;
}

/** The pages a photo can be added to. */
export type Page = "photography" | "engineering" | "archive";
export type SitePage = Page | "home";

export interface HomePreview {
  html: string;
  /** The page's stylesheets, in order. */
  styles: string;
}

export interface PhotoAppearance {
  rgb: [number, number, number];
  brightness: number;
  saturation: number;
}

/** An original the backend has registered. The UI never sees its path. */
export interface SourceHandle {
  id: string;
  /** The original's full filename, from which the editor proposes an extension-free Name. */
  name: string;
}

export interface SavedSource {
  source: SourceHandle;
  recipe: Recipe;
}

export type Draft = SavedSource;

export interface Orientation {
  /** Quarter turns clockwise, in degrees. */
  rotation: 0 | 90 | 180 | 270;
  /** Degrees clockwise, from -90 to 90. */
  straighten: number;
}

export interface Recipe extends Orientation, FileChoices {
  /** Fractions of the proxy image, which shows the safe rectangle; none keeps all of it. */
  crop?: { x: number; y: number; width: number; height: number };
}

/** A `portfolio://preview/` image held in memory by the backend. */
export interface ImageRef {
  url: string;
  width: number;
  height: number;
  bytes: number;
  /** Of `photos.render` only. */
  change?: ImageChange;
}

export type AddRequest =
  // A new photo: Name contains no extension; Format controls the actual file type.
  | {
      kind: "new";
      revision: Revision;
      sourceId: string;
      name: string;
      format: PhotoOutputFormat;
      alt: string;
      /** Needed only when Photography is one of the pages. */
      tags: string[];
      /** The pages the photo is assigned to; Photography alone when omitted. */
      pages?: Page[];
      overwrite?: boolean;
    }
  // Edit Image replaces the gallery image of an existing photo, keeping its record.
  | { kind: "replace"; revision: Revision; sourceId: string; photoKey: string };

export interface Added {
  view: PortfolioView;
  photoKey: string;
}

/** A change to a site file that saved the catalogs with it. */
export interface PhotoChange {
  view: PortfolioView;
  /** Remaining site files need manual cleanup when the system Trash rejects a file. */
  warning?: string;
}

export interface ImageSettings {
  /** The words of the copyright and the AI notice, written into the file. */
  rights: { author: string; copyright: string; usageTerms: string };
  /** Stands beside the grape logo in the corner, and alone in the tiles. */
  watermark: { text: string };
  /** What a new file gets unless its own choices differ. */
  protect: { images: Protection[]; videos: Protection[] };
}

export interface AppSettings extends ImageSettings {
  /** The portfolio folder, the root of the website repository. */
  folder: string | null;
}

export interface AppInfo {
  app: string;
  electron: string;
  sharp: string;
  libvips: string;
  /** Null when the copy that ships beside the app is missing. */
  ffmpeg: string | null;
}
