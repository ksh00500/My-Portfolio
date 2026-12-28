import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { rows } from "@/lib/db";
import { fileVisible } from "@/lib/media-catalog";
import { byteRange, mediaPath, publicPath, storedMime } from "@/lib/media-storage";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(req: Request, { params }: { params: Promise<{ name: string }> }) {
  const { name } = await params;
  const mime = storedMime(name);
  const missing = () => new Response(null, { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!mime) return missing();
  // A copied URL must stop working when the owner unpublishes the project or asset.
  const links = await rows<{ project: string; asset: string }>(
    `SELECT p.id AS project, a.id AS asset FROM media_assets a
       JOIN asset_links l ON a.id = l.asset_id JOIN projects p ON p.id = l.project_id
     WHERE a.storage_key = $1 AND a.external_url = $2 AND a.mime_type = $3
       AND a.is_public AND p.is_public AND a.source = 'portfolio-upload'
       AND l.profile_id IS NULL AND l.experience_id IS NULL
       AND l.recognition_id IS NULL AND l.certification_id IS NULL
       AND (NOT (to_jsonb(l) ? 'is_public') OR (to_jsonb(l)->>'is_public')::boolean IS TRUE)
     `, [name, publicPath(name), mime]);
  const visible = await fileVisible(name, links, async id =>
    (await rows("SELECT 1 FROM projects WHERE id = $1 AND is_public", [id])).length > 0);
  if (!visible) return missing();
  const file = mediaPath(name);
  const info = await stat(file).catch(() => null);
  if (!info?.isFile() || !info.size) return missing();

  const range = req.headers.get("range");
  const bounds = byteRange(range, info.size);
  if (!bounds) return new Response(null, { status: 416, headers: { "Content-Range": "bytes */" + info.size } });
  const { start, end } = bounds;
  const headers = new Headers({
    "Content-Type": mime,
    "Content-Length": String(end - start + 1),
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, no-store",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
  });
  if (range) headers.set("Content-Range", `bytes ${start}-${end}/${info.size}`);
  const body = req.method === "HEAD" ? null : Readable.toWeb(createReadStream(file, bounds)) as ReadableStream;
  return new Response(body, { status: range ? 206 : 200, headers });
}

export const HEAD = GET;
