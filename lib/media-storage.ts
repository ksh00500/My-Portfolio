import "server-only";
import { randomUUID } from "node:crypto";
import { mkdir, writeFile, unlink } from "node:fs/promises";
import path from "node:path";
import { mediaFormats, mediaLimit } from "./project-media";

type Extension = keyof typeof mediaFormats;
// Runtime files live outside the application bundle, on the mounted volume.
export const mediaRoot = process.env.PROJECT_MEDIA_DIR || ".project-media";
export const mediaPath = (key: string) => path.join(/* turbopackIgnore: true */ mediaRoot, key);
export const publicPath = (key: string) => "/api/project-media/" + key;

export function storedMime(key: string) {
  const match = key.match(/^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}\.(jpg|png|webp|mp4|webm)$/);
  return match && mediaFormats[match[1] as Extension];
}

// Do not trust the file name, browser-provided content type, or client path.
function signature(bytes: Buffer): Extension | undefined {
  const ascii = (start: number, size: number) => bytes.toString("latin1", start, start + size);
  if (bytes.length < 16) return;
  if (bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255) return "jpg";
  if (bytes.toString("hex",0,8) === "89504e470d0a1a0a" && ascii(12,4) === "IHDR") return "png";
  if (ascii(0,4) === "RIFF" && ascii(8,4) === "WEBP" && ascii(12,3) === "VP8") return "webp";
  if (ascii(4,4) === "ftyp" && /^(isom|iso[2-9]|mp4[12]|avc1|M4V |dash)$/.test(ascii(8,4))) return "mp4";
  if (bytes.toString("hex",0,4) === "1a45dfa3" && ascii(0,128).includes("webm")) return "webm";
}

export async function saveMedia(file: File) {
  if (!file.size || file.size > mediaLimit) return;
  const bytes = Buffer.from(await file.arrayBuffer());
  const ext = signature(bytes);
  if (!ext) return;
  const key = randomUUID() + "." + ext;
  const mime = mediaFormats[ext];
  const target = mediaPath(key);
  await mkdir(/* turbopackIgnore: true */ mediaRoot, { recursive: true });
  await writeFile(target, bytes, { flag: "wx", mode: 0o600 });
  return { key, mime, url: publicPath(key), remove: () => unlink(target) };
}

// Native video controls use a single byte range for seeking, including suffix ranges.
export function byteRange(range: string | null, size: number) {
  if (range === null) return { start: 0, end: size - 1 };
  const match = /^bytes=(\d*)-(\d*)$/.exec(range);
  if (!match || (!match[1] && !match[2])) return null;
  const start = match[1] ? Number(match[1]) : Math.max(0, size - Number(match[2]));
  const end = match[1] && match[2] ? Math.min(Number(match[2]), size - 1) : size - 1;
  return Number.isSafeInteger(start) && start <= end && start < size ? { start, end } : null;
}
