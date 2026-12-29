import { changeMedia, listMedia, MediaError, updateSchema } from "@/lib/media-catalog";
import { getBasePortfolioData } from "@/lib/repository";
import { isAdmin, safeOrigin } from "@/lib/auth";
import { db, rows } from "@/lib/db";
import { saveMedia } from "@/lib/media-storage";
import { mediaKind, mediaLimit, mediaUrl } from "@/lib/project-media";
import { logDatabaseError } from "@/lib/schema-introspection";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const error = (message: string, status = 400) => Response.json({ error: message }, { status });
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const uploadSources = ["portfolio-upload", "portfolio-link"];

async function authorize(req: Request) {
  if (!await isAdmin()) return error("로그인이 필요합니다.", 401);
  if (!safeOrigin(req)) return error("요청 출처가 올바르지 않습니다.", 403);
}

export async function GET(req: Request) {
  const denied = await authorize(req);
  if (denied) return denied;
  const project = new URL(req.url).searchParams.get("project") ?? "";
  if (!uuid.test(project)) return error("프로젝트를 선택해 주세요.");
  if (new URL(req.url).searchParams.get("view") === "gallery") {
    const data = await getBasePortfolioData();
    const p = data.projects.find(item => item.id === project);
    if (!p) return error("공개 프로젝트만 갤러리를 편집할 수 있습니다.", 404);
    const gallery = await listMedia(data, p.slug);
    return Response.json({
      revision: gallery.revision,
      entries: gallery.entries.filter(item => item.publish).map(({ id, caption, order, cover, kind }) =>
        ({ id, caption, order, cover, kind })),
    });
  }
  const items = await rows(
    `SELECT a.id, a.caption, a.caption_en, a.file_name, a.media_type, a.is_public, l.display_order,
       (a.source = ANY($2::text[]) AND NOT EXISTS (
         SELECT 1 FROM asset_links other WHERE other.asset_id = a.id AND other.id <> l.id
       )) AS editable
     FROM media_assets a JOIN asset_links l ON a.id = l.asset_id
     WHERE l.project_id = $1 AND a.media_type IN ('image', 'video')
     ORDER BY l.is_primary DESC, l.display_order, l.created_at`, [project, uploadSources]);
  return Response.json({ items });
}

export async function POST(req: Request) {
  const denied = await authorize(req);
  if (denied) return denied;
  const length = Number(req.headers.get("content-length"));
  if (!Number.isSafeInteger(length) || length < 1) return error("파일 크기를 확인할 수 없습니다.", 411);
  if (length > mediaLimit + 65536) return error("파일은 48MB까지 올릴 수 있습니다.", 413);
  const form = await req.formData().catch(() => null);
  if (!form) return error("첨부 자료를 확인해 주세요.");
  const project = String(form.get("project") ?? "");
  const english = String(form.get("caption_en") ?? "").trim();
  const caption = String(form.get("caption") ?? "").trim();
  const order = Number(form.get("order") ?? 0);
  const file = form.get("file");
  const input = String(form.get("url") ?? "").trim();
  const upload = file instanceof File && file.size > 0 ? file : null;
  if (!uuid.test(project) || !caption || !english || english.length > 240 || caption.length > 240 || !Number.isInteger(order) || order < 0 || order > 9999)
    return error("프로젝트와 한국어·영어 설명, 표시 순서를 확인해 주세요.");
  if (Boolean(upload) === Boolean(input)) return error("파일과 링크 중 하나를 선택해 주세요.");
  if (upload && upload.size > mediaLimit) return error("파일은 48MB까지 올릴 수 있습니다.", 413);
  const external = mediaUrl(input);
  if (!upload && (input.length > 2048 || !external.startsWith("https://") || !mediaKind(external)))
    return error("이미지·동영상의 HTTPS 주소 또는 YouTube 주소를 확인해 주세요.");

  let saved;
  const client = await db().connect();
  try {
    await client.query("BEGIN");
    const row = await client.query("SELECT id, is_public FROM projects WHERE id=$1 FOR KEY SHARE", [project]);
    if (!row.rowCount) {
      await client.query("ROLLBACK");
      return error("프로젝트가 없습니다.", 404);
    }
    if (upload) {
      saved = await saveMedia(upload);
      if (!saved) {
        await client.query("ROLLBACK");
        return error("지원하는 형식은 JPG, PNG, WebP, MP4, WebM입니다.");
      }
    }
    const url = saved?.url ?? external;
    const image = mediaKind(url) === "image";
    const asset = await client.query<{id: string}>(
      `INSERT INTO media_assets (file_name,media_type,mime_type,storage_key,external_url,caption,source,is_public,caption_en)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`,
      [upload?.name.slice(0,240) || caption, image ? "image" : "video", saved?.mime ?? null,
        saved?.key ?? null, url, caption, saved ? "portfolio-upload" : "portfolio-link",
        row.rows[0].is_public === true && form.get("public") === "yes", english]);
    const id = asset.rows[0].id;
    await client.query(
      `INSERT INTO asset_links (asset_id,project_id,asset_role,display_order)
       VALUES ($1,$2,$3,$4)`, [id, project, image ? "screenshot" : "demo", order]);
    await client.query("COMMIT");
    return Response.json({ id }, { status: 201 });
  } catch (err) {
    await client.query("ROLLBACK").catch(() => {});
    await saved?.remove().catch(() => {});
    logDatabaseError("admin-project-media", err);
    return error("자료를 저장하지 못했습니다. 서버 저장 공간과 연결 상태를 확인해 주세요.", 500);
  } finally {
    client.release();
  }
}

// A shared asset's visibility must not be changed from a single project.
export async function PATCH(req: Request) {
  const denied = await authorize(req);
  if (denied) return denied;
  const data = await req.json().catch(() => null);
  if (data?.view === "gallery") {
    if (!uuid.test(data.project)) return error("프로젝트를 선택해 주세요.");
    const base = await getBasePortfolioData();
    const p = base.projects.find(item => item.id === data.project);
    if (!p) return error("공개 프로젝트를 선택해 주세요.", 404);
    const change = updateSchema.safeParse({
      target: p.slug, revision: data.revision, id: data.id, order: data.order, cover: data.cover,
    });
    if (!change.success) return error("갤러리 항목과 순서를 확인해 주세요.");
    try {
      const current = await listMedia(base, p.slug);
      if (!current.entries.some(e => e.id === change.data.id && e.publish)) return error("공개된 자료를 선택해 주세요.", 409);
      await changeMedia(base, change.data);
      return Response.json({ saved: true });
    } catch (err) {
      if (err instanceof MediaError) return error(err.message, err.status);
      return error("갤러리를 저장하지 못했습니다.", 500);
    }
  }
  if (!uuid.test(data?.id) || !uuid.test(data?.project) || typeof data?.visible !== "boolean")
    return error("자료와 공개 설정을 확인해 주세요.");
  const result = await db().query(
    `UPDATE media_assets a SET is_public=$3
     WHERE a.id=$1 AND a.source=ANY($4::text[]) AND EXISTS (
       SELECT 1 FROM asset_links l JOIN projects p ON p.id=l.project_id
       WHERE l.asset_id=a.id AND l.project_id=$2 AND (NOT $3 OR p.is_public)
     ) AND (SELECT count(*) FROM asset_links l WHERE l.asset_id=a.id)=1`,
    [data.id, data.project, data.visible, uploadSources]);
  if (result.rowCount !== 1) return error("이 프로젝트에만 연결된 자료인지 확인해 주세요.", 409);
  return Response.json({ visible: data.visible });
}
