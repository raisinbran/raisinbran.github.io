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
