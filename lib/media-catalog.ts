import "server-only";
import { createHash, randomUUID } from "node:crypto";
import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { z } from "zod";
import { rows } from "./db";
import { tableInfo } from "./schema-introspection";
import { mediaPath, mediaRoot, publicPath, storedMime } from "./media-storage";
import { mediaKind, mediaUrl, projectMedia, type ProjectSlide } from "./project-media";
import type { PhotoFocus, PortfolioData, Project } from "./types";

export class MediaError extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

const text = z.string().trim().min(1).max(300);
export const targetSchema = z.string().trim().min(1).max(200).describe("home 또는 portfolio_projects에서 받은 공개 프로젝트 slug");
const id = z.string().min(1).max(200);
const percent = z.number().int().min(0).max(100);
const point = z.strictObject({ x: percent, y: percent });
const fields = {
  focus: point.optional().describe("사용자 메인 사진 PC 초점. 왼쪽 위가 (0, 0), 중앙이 (50, 50)"),
  mobile_focus: point.optional().describe("사용자 메인 사진 모바일 초점. PC와 독립적으로 적용"),
  caption: text.optional(),
  caption_en: text.optional().describe("영문 설명. 등록하거나 한국어 설명을 바꿀 때 함께 전송"),
  order: z.number().int().min(0).max(99999).optional(),
  publish: z.boolean().optional().describe("새 항목은 기본 비공개. true는 즉시 공개, false는 숨김"),
};
const mutation = {
  target: targetSchema,
  revision: z.string().min(1).max(256).describe("해당 목록의 최신 revision"),
  ...fields,
  cover: z.boolean().optional().describe("공개 이미지에만 true. false는 대표 이미지 해제"),
  replace_id: id.optional().describe("공개와 동시에 같은 대상의 기존 항목을 숨기고 순서와 대표 지정을 승계"),
};
export const uploadSchema = z.strictObject({ ...mutation, caption: text, caption_en: text });
export const linkSchema = uploadSchema.extend({ url: z.string().max(2048) });
export const updateSchema = z.strictObject({ ...mutation, id });

const editSchema = z.strictObject({ id, ...fields });
const sourceSchema = z.strictObject({ id, url: z.string(), caption: text });
const groupSchema = z.strictObject({
  key: z.string(),
  version: z.number().int().nonnegative(),
  added: z.array(sourceSchema),
  edits: z.array(editSchema),
  cover: id.optional(),
});
const catalogSchema = z.strictObject({ format: z.literal(1), groups: z.array(groupSchema) });
type Group = z.infer<typeof groupSchema>;
type Catalog = z.infer<typeof catalogSchema>;
type Source = z.infer<typeof sourceSchema>;
type Entry = ProjectSlide & {
  id: string; order: number; publish: boolean; cover: boolean; caption_en?: string;
  focus?: PhotoFocus; mobile_focus?: PhotoFocus;
};
const file = mediaPath("catalog-v1.json");
const lockFile = mediaPath(".catalog.lock");
const defaultHome = "builtin:home";
const projectKey = (id: string) => "project:" + id;

async function readCatalog(): Promise<Catalog> {
  try {
    if ((await tableInfo("portfolio_media_catalog")).exists) {
      const [record] = await rows<{manifest: unknown}>("SELECT manifest FROM portfolio_media_catalog WHERE singleton");
      if (!record) throw new MediaError("미디어 목록을 먼저 이관하세요.", 503);
      return catalogSchema.parse(record.manifest);
    }
    return catalogSchema.parse(JSON.parse(await readFile(file, "utf8")));
  } catch (e) {
    if ((e as NodeJS.ErrnoException).code === "ENOENT") return { format: 1, groups: [] };
    // Never overwrite an invalid manifest or silently reveal hidden media.
    throw new MediaError("미디어 목록을 읽을 수 없습니다. 운영자에게 저장소 점검을 요청하세요.", 503);
  }
}

async function writeCatalog(catalog: Catalog) {
  if ((await tableInfo("portfolio_media_catalog")).exists) {
    const saved = await rows("UPDATE portfolio_media_catalog SET manifest=$1::jsonb WHERE singleton RETURNING singleton",
      [JSON.stringify(catalogSchema.parse(catalog))]);
    if (saved.length !== 1) throw new MediaError("미디어 목록 저장 실패", 503);
    return;
  }
  const tmp = mediaPath("." + randomUUID() + ".tmp");
  try {
    await writeFile(tmp, JSON.stringify(catalogSchema.parse(catalog)), { flag: "wx", mode: 0o600 });
    await rename(tmp, file);
  } finally {
    await unlink(tmp).catch(() => {});
  }
}

function resolveTarget(data: PortfolioData, target: string) {
  if (target === "home") return { key: "home", project: undefined };
  const project = data.projects.find(p => p.slug === target);
  if (!project) throw new MediaError("공개 프로젝트 목록에서 slug를 다시 확인하세요.", 404);
  return { key: projectKey(project.id), project };
}

export function externalSource(input: string, caption: string): Source {
  const url = mediaUrl(input);
  if (!url.startsWith("https://") || !mediaKind(url))
    throw new MediaError("공개 HTTPS 이미지·영상 직링크 또는 YouTube 영상 링크를 사용하세요.");
  return { id: "link:" + randomUUID(), url, caption };
}

function entries(data: PortfolioData, group: Group, project?: Project): Entry[] {
  const base: ProjectSlide[] = project ? projectMedia(data, project, "ko").slides
    : [{ id: defaultHome, kind: "image", url: "/images/siho-mountain.png", caption: data.content["media.home"].ko! }];
  const english = project ? projectMedia(data, project, "en").slides : [{caption: data.content["media.home"].en!}];
  const added = group.added.map(source => {
    const kind = mediaKind(source.url);
    if (!kind || mediaUrl(source.url) !== source.url ||
        (source.id.startsWith("upload:") ? !storedMime(source.id.slice(7)) || publicPath(source.id.slice(7)) !== source.url
          : !source.url.startsWith("https://"))) throw new MediaError("미디어 항목을 검증할 수 없습니다.", 503);
    return { ...source, kind };
  });
  const edits = new Map(group.edits.map(edit => [edit.id, edit]));
  const result = [...base, ...added].map((slide, index) => {
    const id = slide.id!;
    const edit = edits.get(id);
    return {
      ...slide, id,
      order: edit?.order ?? (index + 1) * 10,
      caption: edit?.caption ?? slide.caption,
      caption_en: edit?.caption_en ?? (edit?.caption ? undefined : english[index]?.caption),
      focus: edit?.focus, mobile_focus: edit?.mobile_focus,
      publish: edit?.publish ?? index < base.length,
      cover: group.cover === id,
    };
  });
  if (!project) result[0].publish = !result.slice(1).some(item => item.publish);
  return result.sort((a, b) => a.order - b.order);
}

function snapshot(data: PortfolioData, group: Group, target: string, project?: Project) {
  const items = entries(data, group, project);
  // Include the public DB projection too. An admin can edit it outside this lock.
  const revision = createHash("sha256").update(JSON.stringify([group.key, group.version, items])).digest("base64url");
  return { target, revision, entries: items };
}

function findGroup(catalog: Catalog, key: string): Group {
  const existing = catalog.groups.find(g => g.key === key);
  if (existing) return existing;
  const group = { key, added: [], edits: [], version: 0 };
  catalog.groups.push(group);
  return group;
}

export async function listMedia(data: PortfolioData, target: string) {
  const { project, key } = resolveTarget(data, target);
  return snapshot(data, findGroup(await readCatalog(), key), target, project);
}

function editItem(group: Group, id: string, fields: Partial<z.infer<typeof editSchema>>) {
  let edit = group.edits.find(item => item.id === id);
  if (!edit) {
    edit = { id };
    group.edits.push(edit);
  }
  Object.assign(edit, fields);
  if (fields.publish === false && group.cover === id) delete group.cover;
}

type Change = z.infer<typeof uploadSchema> | z.infer<typeof updateSchema>;
export async function changeMedia(data: PortfolioData, change: Change, source?: Source) {
  const { target, revision, replace_id, cover, publish, order, caption, caption_en, focus, mobile_focus } = change;
  const { project, key } = resolveTarget(data, target);
  await mkdir(/* turbopackIgnore: true */ mediaRoot, { recursive: true });
  // Serialize the read/check/save across workers sharing the same volume.
  const lock = await open(lockFile, "wx", 0o600).catch(e => {
    if (e.code === "EEXIST") throw new MediaError("다른 변경이 진행 중입니다. 목록을 다시 확인하세요.", 409);
    throw e;
  });
  try {
    const catalog = await readCatalog();
    const group = findGroup(catalog, key);
    const before = snapshot(data, group, target, project);
    if (revision !== before.revision) throw new MediaError("목록이 바뀌었습니다. 최신 목록을 다시 확인하세요.", 409);
    const current = "id" in change ? before.entries.find(item => item.id === change.id) : undefined;
    if (!source && !current) throw new MediaError("대상에 해당 항목이 없습니다.", 404);
    if (Boolean(caption) !== Boolean(caption_en))
      throw new MediaError("설명을 추가하거나 바꿀 때 caption과 caption_en을 함께 보내 주세요.");
    const itemId = source?.id ?? current!.id;
    const kind = source ? mediaKind(source.url) : current!.kind;
    const replaced = before.entries.find(item => item.id === replace_id);
    if (replace_id && (!replaced?.publish || itemId === replace_id || publish !== true))
      throw new MediaError("교체하려면 같은 목록에서 기존 공개 항목을 지정하고 publish=true로 설정하세요.");
    if (!project && (kind !== "image" || cover !== undefined || order !== undefined))
      throw new MediaError("메인에는 이미지 한 장만 공개할 수 있습니다. cover와 order는 프로젝트 전용입니다.");
    if ((project || itemId === defaultHome) && (focus || mobile_focus))
      throw new MediaError("초점은 별도로 등록한 메인 사진에 설정하세요.");
    if (itemId === defaultHome && (publish !== true || caption || caption_en))
      throw new MediaError("기본 사진은 publish=true로 복원할 수 있습니다.");
    const isCover = cover ?? (replaced?.cover && kind === "image");
    if (isCover && (kind !== "image" || !(publish ?? current?.publish)))
      throw new MediaError("공개된 이미지만 대표로 지정할 수 있습니다.");
    if (source) group.added.push(source);
    if (!project && publish) {
      for (const item of before.entries) {
        if (item.publish && item.id !== defaultHome) editItem(group, item.id, { publish: false });
      }
    }
    if (replaced && replaced.id !== defaultHome) editItem(group, replaced.id, { publish: false });
    if (itemId !== defaultHome) {
      const patch = { publish, order: order ?? replaced?.order, caption, caption_en, focus, mobile_focus };
      const supplied = Object.fromEntries(Object.entries(patch).filter(([, v]) => v !== undefined));
      if (!Object.keys(supplied).length && cover === undefined) throw new MediaError("변경할 값을 지정하세요.");
      editItem(group, itemId, supplied);
    }
    if (isCover) group.cover = itemId;
    if (cover === false && group.cover === itemId) delete group.cover;
    group.version++;
    const after = snapshot(data, group, target, project);
    await writeCatalog(catalog);
    return { ...after, id: itemId };
  } finally {
    // A cleanup failure after save must never delete a committed upload.
    await lock.close().catch(() => console.error("[media] catalog lock close failed"));
    await unlink(lockFile).catch(() => console.error("[media] catalog lock removal failed"));
  }
}

// Always start with the repository's public projection. Bot edits cannot expose a
// private project, a private administrator upload or an unlinked database asset.
export async function applyMedia(data: PortfolioData): Promise<PortfolioData> {
  const catalog = await readCatalog();
  if (!catalog.groups.length) return data;
  const groups = new Map(catalog.groups.map(g => [g.key, g]));
  const home = groups.get("home");
  const photo = home && entries(data, home).find(item => item.publish && item.id !== defaultHome);
  const projects = data.projects.map(project => {
    const group = groups.get(projectKey(project.id));
    if (!group) return project;
    const visible = entries(data, group, project).filter(item => item.publish);
    // The SENRO lobby layout also embeds the board as a background image.
    const board = visible.some(item => item.artwork === "board");
    const slides = (en: boolean) => visible.map(({ kind, url, poster, artwork, caption, caption_en }) =>
      ({ kind, url, poster, artwork: !board && artwork === "lobby" ? undefined : artwork,
        caption: en && caption_en || caption }));
    return { ...project, coverUrl: visible.find(item => item.cover)?.url, gallery: { ko: slides(false), en: slides(true) } };
  });
  const assetLinks = data.assetLinks.filter(link => !link.project_id || !hidden(groups.get(projectKey(String(link.project_id))),
    String(link.asset_id ?? link.media_asset_id)));
  const linked = new Set(assetLinks.map(link => String(link.asset_id ?? link.media_asset_id)));
  return {
    ...data, projects, assetLinks, mediaAssets: data.mediaAssets.filter(asset => linked.has(String(asset.id))),
    homePhoto: photo ? { url: photo.url, caption: photo.caption, caption_en: photo.caption_en,
      focus: photo.focus, mobile_focus: photo.mobile_focus } : undefined,
  };
}

function hidden(group: Group | undefined, id: string) {
  return group?.edits.some(edit => edit.id === "db:" + id && edit.publish === false);
}

export async function fileVisible(name: string, links: { project: string; asset: string }[],
  projectPublic: (id: string) => Promise<boolean>) {
  const { groups } = await readCatalog();
  if (links.some(link => !hidden(groups.find(g => g.key === projectKey(link.project)), link.asset))) return true;
  const id = "upload:" + name;
  const group = groups.find(g => g.added.some(item => item.id === id && item.url === publicPath(name)));
  if (!group?.edits.some(edit => edit.id === id && edit.publish)) return false;
  return group.key === "home" || (group.key.startsWith("project:") && projectPublic(group.key.slice(8)));
}
