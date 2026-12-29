import { CORNERS } from "../../shared/protections";
import type { Corner, ImageSettings, Protection } from "../api/api";

const TEXTS = ["title", "description", "subject"] as const;

/**
 * The title, description and keywords of an XMP block, written out again as new elements, or "".
 * Everything else, such as Lightroom's editing history, is left behind.
 */
export function textsInXmp(xmp: string): string {
  return TEXTS.map((name) => {
    const element = new RegExp(`<dc:${name}[^>]*>([\\s\\S]*?)</dc:${name}>`).exec(xmp)?.[1] ?? "";
    // The text between the tags is escaped already, and cannot hold a tag of its own.
    const items = [...element.matchAll(/<rdf:li[^>]*>([^<]+)<\/rdf:li>/g)].map(([, text]) => text);
    if (!items.length) return "";
    const list =
      name === "subject"
        ? `<rdf:Bag>${items.map((text) => `<rdf:li>${text}</rdf:li>`).join("")}</rdf:Bag>`
        : `<rdf:Alt><rdf:li xml:lang="x-default">${items[0]}</rdf:li></rdf:Alt>`;
    return `<dc:${name}>${list}</dc:${name}>`;
  }).join("");
}

export const escapeXml = (text: string) =>
  text.replace(
    /[<>&"']/g,
    (character) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;" })[character]!,
  );

// The PLUS DataMining value that prohibits AI and machine learning training on the image.
const AI_TRAINING_PROHIBITED = "http://ns.useplus.org/ldf/vocab/DMI-PROHIBITED-AIMLTRAINING";

/** The copyright and the notice against AI training, as far as `protect` has them. */
export function rightsXmp(
  { author, copyright, usageTerms }: ImageSettings["rights"],
  protect: Protection[],
): string {
  const owner =
    `<dc:creator><rdf:Seq><rdf:li>${escapeXml(author)}</rdf:li></rdf:Seq></dc:creator>` +
    `<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(copyright)}</rdf:li></rdf:Alt></dc:rights>`;
  const terms =
    `<xmpRights:UsageTerms><rdf:Alt><rdf:li xml:lang="x-default">${escapeXml(usageTerms)}</rdf:li></rdf:Alt></xmpRights:UsageTerms>` +
    `<plus:DataMining rdf:resource="${AI_TRAINING_PROHIBITED}"/>`;
  return (
    (protect.includes("copyright") ? owner : "") +
    (protect.length ? `<xmpRights:Marked>True</xmpRights:Marked>` : "") +
    (protect.includes("ai") ? terms : "")
  );
}

/** An XMP block around these elements. */
export function xmpBlock(elements: string): string {
  return (
    `<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">` +
    `<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:xmpRights="http://ns.adobe.com/xap/1.0/rights/" xmlns:plus="http://ns.useplus.org/ldf/xmp/1.0/">` +
    elements +
    `</rdf:Description></rdf:RDF></x:xmpmeta>`
  );
}

const STUDIO = "https://raisinbran.github.io/ns/studio/1.0/";

/** A note of the visible marks, so that Studio does not draw them on the same file twice. */
export const marksXmp = (marks: Protection[], corner: Corner): string =>
  (marks.length ? `<studio:Marks xmlns:studio="${STUDIO}">${marks.join(" ")}</studio:Marks>` : "") +
  (marks.includes("corner")
    ? `<studio:Corner xmlns:studio="${STUDIO}">${corner}</studio:Corner>`
    : "");

export const marksInXmp = (xmp: string): Protection[] => {
  const marks = /<studio:Marks[^>]*>([^<]*)</.exec(xmp)?.[1].split(" ") ?? [];
  return (["corner", "tiled"] as const).filter((mark) => marks.includes(mark));
};

export const cornerInXmp = (xmp: string): Corner | undefined =>
  CORNERS.find((corner) => xmp.includes(`>${corner}</studio:Corner>`));

/** The protections that an XMP block really holds, whoever wrote it. */
export function rightsInXmp(xmp: string): Protection[] {
  return [
    ...(/<dc:rights>[\s\S]*?<rdf:li[^>]*>[^<]/.test(xmp) ? (["copyright"] as const) : []),
    ...(xmp.includes(AI_TRAINING_PROHIBITED) ? (["ai"] as const) : []),
  ];
}
