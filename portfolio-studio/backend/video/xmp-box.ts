import { appendFile, open } from "node:fs/promises";

/** The number that marks a box as XMP in an MP4 or MOV file, from the XMP specification, part 3. */
const XMP_BOX = Buffer.from("be7acfcb97a942e89c71999491e3afac", "hex");
const MAX_BYTES = 1024 * 1024;

/** Adds an XMP block to the end of an MP4 file, where it moves nothing that the file points to. */
export async function appendXmp(file: string, xmp: string): Promise<void> {
  const body = Buffer.from(xmp, "utf8");
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + XMP_BOX.length + body.length);
  head.write("uuid", 4, "latin1");
  await appendFile(file, Buffer.concat([head, XMP_BOX, body]));
}

/** The XMP block of an MP4 or MOV file, or "" when it has none, or for another format. */
export async function readXmp(file: string): Promise<string> {
  const handle = await open(file);
  try {
    const { size: end } = await handle.stat();
    const head = Buffer.alloc(32);
    for (let at = 0; at + 8 <= end;) {
      const { bytesRead } = await handle.read(head, 0, head.length, at);
      const type = head.toString("latin1", 4, 8);
      if (!/^[\w ]{4}$/.test(type)) return "";
      let size = head.readUInt32BE(0);
      // 1 means that a longer number follows; 0 means the rest of the file.
      if (size === 1) size = Number(head.readBigUInt64BE(8));
      else if (size === 0) size = end - at;
      if (size < 8) return "";
      if (type === "uuid" && bytesRead >= 24 && head.subarray(8, 24).equals(XMP_BOX)) {
        const length = size - 24;
        if (length < 0 || length > MAX_BYTES || at + size > end) return "";
        const body = Buffer.alloc(length);
        await handle.read(body, 0, length, at + 24);
        return body.toString("utf8");
      }
      at += size;
    }
    return "";
  } finally {
    await handle.close();
  }
}
