import { mediaAccess, mediaFailure, privateHeaders } from "@/lib/media-auth";
import { changeMedia, MediaError, uploadSchema } from "@/lib/media-catalog";
import { saveMedia } from "@/lib/media-storage";
import { mediaLimit } from "@/lib/project-media";
import { getBasePortfolioData } from "@/lib/repository";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const denied = mediaAccess(req);
  if (denied) return denied;
  const size = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(size) || size < 1) return mediaFailure(new MediaError("Content-Length가 필요합니다.", 411));
  if (size > mediaLimit + 65536) return mediaFailure(new MediaError("파일당 최대 48 MiB입니다.", 413));
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const input = form?.get("metadata");
  if (!(file instanceof File) || typeof input !== "string" || input.length > 8192 || form?.getAll("file").length !== 1)
    return mediaFailure(new MediaError("file 한 개와 metadata JSON이 필요합니다."));
  let parsed;
  try { parsed = uploadSchema.parse(JSON.parse(input)); }
  catch { return mediaFailure(new MediaError("대상, 최신 revision, 설명과 옵션을 확인하세요.")); }

  let saved;
  try {
    const data = await getBasePortfolioData();
    saved = await saveMedia(file);
    if (!saved) throw new MediaError("48 MiB 이하의 JPG, PNG, WebP, MP4, WebM 파일만 지원합니다.");
    const result = await changeMedia(data, parsed, { id: "upload:" + saved.key, url: saved.url, caption: parsed.caption });
    saved = undefined; // committed, never unlink a referenced file on response errors
    return Response.json(result, { status: 201, headers: privateHeaders });
  } catch (error) {
    await saved?.remove().catch(() => {});
    return mediaFailure(error);
  }
}
