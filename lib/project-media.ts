import type { Locale, PortfolioData, Project, Copy } from "./types";
import { defaultSiteContent } from "./site-content";

export type ProjectSlide = {
  id?: string;
  kind: "image" | "video" | "youtube";
  url: string;
  caption: string;
  poster?: string;
  artwork?: "lobby" | "board";
};

export const mediaLimit = 48 * 1024 * 1024;
export const mediaFormats = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp",
  mp4: "video/mp4", webm: "video/webm",
} as const;

const label = (v: unknown) => typeof v === "string" ? v.trim() : "";

export function mediaUrl(input: unknown) {
  const value = label(input);
  if (!value || /[\u0000-\u001f\\]/.test(value)) return "";
  try {
    if (/^\/(?!\/)/.test(value)) {
      const local = new URL(value, "https://local.invalid");
      return local.pathname.startsWith("//") ? "" : local.pathname + local.search + local.hash;
    }
    const url = new URL(value);
    return url.protocol === "https:" && !url.username && !url.password ? url.href : "";
  } catch { return ""; }
}

export function youtubeId(input: string) {
  if (!input.startsWith("https://")) return "";
  const url = new URL(input);
  const host = url.hostname.replace(/^(www|m)\./, "");
  let id = "";
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = url.pathname === "/watch" ? url.searchParams.get("v") ?? ""
      : url.pathname.match(/^\/(?:embed|shorts)\/([^/]+)/)?.[1] ?? "";
  }
  return /^[\w-]{11}$/.test(id) ? id : "";
}

export function mediaKind(url: string, type = "", mime = ""): ProjectSlide["kind"] | undefined {
  if (!url) return;
  if (youtubeId(url)) return "youtube";
  const path = url.split(/[?#]/)[0];
  if (type === "video" || mime.startsWith("video/") || /\.(mp4|webm|m4v)$/i.test(path)) return "video";
  if (type === "image" || mime.startsWith("image/") || /\.(png|jpe?g|webp|avif|gif)$/i.test(path)) return "image";
}

// Bundled examples are portfolio assets, never inferred from certificates or event records.
function samples(slug: string, lang: Locale, copy: Copy = defaultSiteContent): ProjectSlide[] {
  const caption = (key: string) => copy[key]?.[lang] ?? defaultSiteContent[key][lang]!;
  if (slug === "senro") return [
    { kind: "image", url: "/images/senro-lobby.jpg", artwork: "lobby",
      caption: (lang === "ko" ? "이전 버전 · " : "Earlier version · ") + caption("media.senro.lobby") },
    { kind: "image", url: "/images/senro-board.svg", artwork: "board",
      caption: (lang === "ko" ? "이전 버전 · " : "Earlier version · ") + caption("media.senro.board") },
  ];
  if (slug === "postit-meeting") return [
    { kind: "video", url: "/media/postit-vote.mp4", poster: "/media/postit-vote.jpg",
      caption: caption("media.postit-meeting") },
  ];
  return [];
}

export function projectMedia(data: Pick<PortfolioData,"mediaAssets" | "assetLinks"> & {content?: Copy}, project: Pick<Project,"id"|"slug"|"gallery">, lang: Locale) {
  const slides: ProjectSlide[] = [];
  const files: { id: string; caption: string; url: string }[] = [];
  const assets = new Map(data.mediaAssets.map(a => [String(a.id), a]));
  const ordered = data.assetLinks.filter(l => l.is_public !== false && String(l.project_id) === project.id)
    .sort((a, b) => Number(b.is_primary === true) - Number(a.is_primary === true)
      || Number(a.display_order ?? 0) - Number(b.display_order ?? 0)
      || String(a.created_at ?? "").localeCompare(String(b.created_at ?? "")));
  const seen = new Set<string>();
  for (const link of ordered) {
    const id = String(link.asset_id ?? link.media_asset_id);
    const asset = assets.get(id);
    if (!asset || seen.has(id) || asset.is_public === false) continue;
    seen.add(id);
    const url = mediaUrl(asset.external_url);
    const kind = mediaKind(url, label(asset.media_type), label(asset.mime_type));
    const caption = (lang === "en" && label(asset.caption_en)) || label(asset.caption)
      || label(asset.file_name) || (lang === "ko" ? "프로젝트 자료" : "Project resource");
    if (kind) slides.push({ id: "db:" + id, kind, url, caption });
    else files.push({ id, url, caption });
  }
  for (const slide of samples(project.slug, lang, data.content)) {
    if (!slides.some(item => item.url === slide.url)) slides.push({ ...slide, id: "builtin:" + (slide.artwork || project.slug) });
  }
  return { slides: project.gallery?.[lang] ?? slides, files };
}
