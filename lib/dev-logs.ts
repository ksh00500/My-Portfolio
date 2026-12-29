import "server-only";
import { cache } from "react";
import { rows } from "./db";
import { tableInfo } from "./schema-introspection";
import { journalVisuals } from "./journal-visuals";
import type { Locale } from "./types";

type Entry = {
  slug: string;
  entry_date: string;
  title: string;
  body: string;
  project_slug: string | null;
  project_name: string | null;
};

const visible = `FROM dev_logs l LEFT JOIN projects p ON p.id = l.project_id
  WHERE l.is_public IS TRUE AND (l.project_id IS NULL OR p.is_public IS TRUE)
    AND nullif(btrim(l.title_en), '') IS NOT NULL AND nullif(btrim(l.body_en), '') IS NOT NULL`;
const projection = `l.slug, l.entry_date, p.slug AS project_slug,
    CASE WHEN $1 = 'en' THEN coalesce(nullif(p.name_en,''), p.name) ELSE p.name END AS project_name,
    CASE WHEN $1 = 'en' THEN l.title_en ELSE l.title END AS title`;
const body = "CASE WHEN $1 = 'en' THEN l.body_en ELSE l.body END";
export const getDevLog = cache(async (lang: Locale, slug: string) => {
  if (!(await tableInfo("dev_logs")).exists) return null;
  const [entry] = await rows<Entry>(
    `SELECT ${projection}, ${body} AS body ${visible} AND l.slug = $2 LIMIT 1`, [lang, slug],
  );
  return entry ?? null;
});

export async function logProjects(lang: Locale) {
  if (!(await tableInfo("dev_logs")).exists) return [];
  return rows<{slug: string; name: string}>(
    `SELECT DISTINCT p.slug,
      CASE WHEN $1 = 'en' THEN coalesce(nullif(p.name_en,''),p.name) ELSE p.name END AS name
      ${visible} AND p.id IS NOT NULL ORDER BY name`, [lang],
  );
}

export async function listDevLogs(lang: Locale, options: {
  project?: string; q?: string; page?: number; limit?: number;
} = {}) {
  const {project = "", q = "", page = 1, limit = 12} = options;
  if (!(await tableInfo("dev_logs")).exists) return {entries: [], more: false};
  const items = await rows<Entry>(
    `SELECT ${projection}, ${body} AS body
     ${visible} AND ($2 = '' OR p.slug = $2)
      AND ($3 = '' OR strpos(lower(CASE WHEN $1 = 'en' THEN l.title_en || ' ' || l.body_en
                                          ELSE l.title || ' ' || l.body END), lower($3)) > 0)
     ORDER BY l.entry_date DESC, l.created_at DESC, l.id DESC LIMIT $4 OFFSET $5`,
    [lang, project, q, limit + 1, (page - 1) * limit],
  );
  return {entries: items.slice(0,limit).map(item => {
    const {prose, comparison} = journalVisuals(item.body);
    return {...item, body: prose.slice(0,240), comparison};
  }), more: items.length > limit};
}

// A series is identified by its numbered, stable slugs. Never infer a
// relationship to an older project, and never link to an unpublished part.
export const rebuildParts = cache(async (lang: Locale) => {
  if (!(await tableInfo("dev_logs")).exists) return [];
  return rows<{slug: string; title: string}>(
    `SELECT l.slug, CASE WHEN $1 = 'en' THEN l.title_en ELSE l.title END AS title
     ${visible} AND l.slug ~ '^portfolio-rebuild-[0-9]{2}$' ORDER BY l.slug`,
    [lang],
  );
});

export function entryDate(date: string, lang: Locale) {
  return new Intl.DateTimeFormat(lang === "ko" ? "ko-KR" : "en-US", {
    year: "numeric", month: "short", day: "numeric", timeZone: "UTC",
  }).format(new Date(date + "T00:00:00Z"));
}
