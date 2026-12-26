import type { Locale, PortfolioData, TechnologyContext, TechnologySourceKind } from "./types";
import type { buildTechAtlas } from "./tech-atlas";
import { projectSummary } from "./types";
import { projectPeriod } from "./i18n";
import { categoryLabel, projectName, statusLabel, textValue } from "./presentation";

export const groups = {
  project: ["프로젝트", "Projects"],
  skill: ["기술", "Skills"],
  work: ["경력·교육", "Work & study"],
  award: ["수상·자격", "Honors"],
  activity: ["활동", "Activities"],
} as const;
export type Group = keyof typeof groups;
export type Filter = Group | "all";
export const evidenceLabels = {
  practice: ["실무·제작", "Hands-on"],
  learning: ["학습", "Study"],
  credential: ["자격 취득", "Credential"],
  attendance: ["참석", "Attendance"],
} as const;
type RecordRow = Record<string, unknown>;
type Base = {
  key: string; title: string; aliases: string[];
  label: string; subtitle: string; period: string; body: string;
};
export type HistoryRow = Base & {
  group: "work" | "award" | "activity";
  projects: string[]; evidence: string[];
};
const blocked = new Set(["planned", "planning", "cancelled", "canceled", "not_attended", "unknown",
  "unconfirmed", "pending", "applied", "registered"]);
const attended = new Set(["attended", "completed", "confirmed"]);
const strings = (...values: unknown[]) => [...new Set(values.map(textValue).filter(Boolean))];

// Server projection. Group only by the public experience FK, never by title,
// employer or date. A recognition and a participation may describe one event.
export function publicHistory(data: PortfolioData, lang: Locale): HistoryRow[] {
  const ko = lang === "ko";
  const local = (row: RecordRow, key: string) => textValue(row[key + "_" + lang]) || textValue(row[key]) || textValue(row[key + "_ko"]);
  const projects = new Set(data.projects.filter(p => p.is_public !== false).map(p => p.id));
  const parents = new Map(data.experiences.filter(e => e.is_public !== false && !blocked.has(e.status || "")).map(e => [e.id, e]));
  const children = new Set<string>();
  type Source = { kind: TechnologySourceKind; row: RecordRow };
  const records = new Map<string, Source[]>();
  function collect(kind: TechnologySourceKind, rows: RecordRow[]) {
    for (const row of rows) {
      const parent = textValue(row.experience_id);
      if (parent) children.add(parent);
      if (row.is_public === false || !row.id || (parent && !parents.has(parent)) || blocked.has(textValue(row.status))) continue;
      if (kind === "participation" && !attended.has(textValue(row.attendance_status))) continue;
      if (kind === "certification" && row.status !== "acquired") continue;
      if (row.related_project_id && !projects.has(textValue(row.related_project_id))) continue;
      const key = parent ? "experience:" + parent : kind + ":" + row.id;
      const list = records.get(key) ?? [];
      list.push({ kind, row });
      records.set(key, list);
    }
  }
  collect("recognition", data.recognitions);
  collect("certification", data.certifications);
  collect("employment", data.employment);
  collect("education", data.education);
  collect("leadership", data.leadership);
  collect("participation", data.participations);
  collect("experience", [...parents.values()].filter(e => !children.has(e.id) && e.category !== "Certification & Badge"));

  const result: HistoryRow[] = [];
  for (const [key, sources] of records) {
    const { kind, row } = sources[0];
    const parent = key.startsWith("experience:") ? parents.get(key.slice(11)) : undefined;
    const category = parent?.category;
    const award = kind === "recognition" || kind === "certification";
    const study = kind === "education" || category === "Education" || category === "Program & Training";
    const work = kind === "employment" || category === "Work";
    const title = (parent && !ko && parent.name_en) || local(row, "title") || local(row, "name")
      || local(row, "activity_name") || local(row, "school_name") || local(row, "company_name") || parent?.name;
    if (!title) continue;
    const label = kind === "certification" ? (ko ? "자격" : "Credential")
      : award ? (row.recognition_type === "scholarship" ? (ko ? "장학" : "Scholarship")
        : row.recognition_type === "badge" ? (ko ? "배지" : "Badge") : (ko ? "수상" : "Award"))
      : work ? (ko ? "경력" : "Work") : study ? (ko ? "교육" : "Education")
      : category === "Competition & Hackathon" ? (ko ? "대회" : "Competition")
      : category === "Event & Workshop" ? (ko ? "행사" : "Event") : (ko ? "활동" : "Activity");
    const start = textValue(row.awarded_at || row.issued_at || row.started_at || parent?.started_at);
    const end = !award ? textValue(row.ended_at || parent?.ended_at) : "";
    const present = parent?.is_ongoing || row.status === "enrolled" || row.status === "ongoing";
    const period = start ? strings(start.slice(0, 7), present ? ko ? "현재" : "Present" : end.slice(0, 7)).join(" — ")
      : textValue(parent?.period_label);
    const subtitle = strings(local(row, "award_name") || row.rank_or_result, row.issuer, row.department,
      local(row, "position") || local(row, "role") || (parent && local(parent, "role")),
      row.organization || parent?.organization).filter(s => s !== title).join(" · ");
    const related = (data.projectExperiences ?? []).filter(link => parent && link.experience_id === parent.id);
    const evidence = (data.technologyContexts ?? []).filter(ctx =>
      ctx.sourceId ? (ctx.sourceKind === "experience" && parent?.id === ctx.sourceId)
        || sources.some(s => s.kind === ctx.sourceKind && s.row.id === ctx.sourceId)
        : ctx.canonicalKey === key);
    result.push({
      key, group: award ? "award" : work || study ? "work" : "activity", title, label, subtitle, period,
      body: local(row, "description") || (parent && local(parent, "description")) || "",
      aliases: strings(parent?.name, parent?.name_en, ...sources.flatMap(({ row: r }) =>
        [r.title, r.title_en, r.award_name, r.award_name_en, r.role, r.role_en, r.name, r.name_en])),
      projects: strings(...sources.map(s => s.row.related_project_id), ...related.map(link => link.project_id))
        .filter(id => projects.has(id)),
      evidence: evidence.map(ctx => ctx.id),
    });
  }
  return result.sort((a, b) => b.period.localeCompare(a.period) || a.title.localeCompare(b.title, lang));
}

export type DirectoryEntry = Base & {
  group: Group; id: string; links: string[];
  proofs: { context: TechnologyContext; to?: string }[];
};
export type Directory = ReturnType<typeof buildDirectory>;

export function buildDirectory(
  model: ReturnType<typeof buildTechAtlas>, history: HistoryRow[], contexts: TechnologyContext[], lang: Locale,
) {
  const ko = lang === "ko";
  const entries = new Map<string, DirectoryEntry>();
  const add = (item: DirectoryEntry) => entries.set(item.key, item);
  for (const p of model.projects) {
    const dated = p.started_at || p.started_month || p.period_label || p.ended_month || p.ended_at;
    add({ group: "project", id: p.id, key: "project:" + p.id, title: projectName(p, lang),
      aliases: strings(p.name, p.name_en, p.role, p.role_en), label: groups.project[ko ? 0 : 1],
      subtitle: strings(statusLabel(p.status, lang), (!ko && p.role_en) || p.role).join(" · "),
      period: dated ? projectPeriod(p, lang) : "",
      body: (!ko && p.key_contributions_en) || p.key_contributions || projectSummary(p, lang), links: [], proofs: [] });
  }
  for (const t of model.techs) {
    const state = t.proficiency === "usable" ? (ko ? "활용 중" : "In use")
      : t.proficiency === "learning" ? (ko ? "학습 중" : "Learning")
      : t.proficiency === "planned" ? (ko ? "학습 예정" : "Planned") : "";
    add({ group: "skill", id: t.id, key: "skill:" + t.id, title: t.name,
      aliases: strings(categoryLabel(t.category, "ko"), categoryLabel(t.category, "en")),
      label: ko ? "기술" : "Skill", subtitle: strings(categoryLabel(t.category, lang), state).join(" · "), period: "",
      body: (ko ? t.description_ko : t.description_en) || t.description || "", links: [], proofs: [] });
  }
  const targets = new Map<string, string>();
  for (const row of history) {
    add({ ...row, id: row.key, links: [], proofs: [] });
    for (const id of row.evidence) targets.set(id, row.key);
  }
  function connect(from: string, to: string) {
    const a = entries.get(from), b = entries.get(to);
    if (!a || !b || a.links.includes(to)) return;
    a.links.push(to);
    b.links.push(from);
  }
  for (const link of model.links) connect("project:" + link.projectId, "skill:" + link.technologyId);
  for (const row of history) for (const id of row.projects) connect(row.key, "project:" + id);
  // A seminar, award or job never contributes its skills to a project's stack.
  for (const context of contexts) {
    const skill = entries.get("skill:" + context.technologyId);
    if (!skill) continue;
    const to = targets.get(context.id);
    skill.proofs.push({ context, to });
    if (to) {
      connect(skill.key, to);
      entries.get(to)?.proofs.push({ context, to: skill.key });
    }
  }
  const items = [...entries.values()];
  for (const item of items) {
    item.proofs.sort((a, b) => Number(b.context.evidenceKind === "practice") - Number(a.context.evidenceKind === "practice"));
  }
  const normalize = (s: string) => s.normalize("NFKC").toLowerCase().replace(/\s/g, "");
  const index = items.map(item => {
    const names = [item.title, ...item.aliases];
    const primary = names.map(normalize);
    const extra = [item.subtitle, item.label, item.period, ...item.proofs.map(p => p.context.title)].map(normalize);
    const related = item.links.map(key => normalize(entries.get(key)!.title));
    return { item, primary, extra, related };
  });
  function search(query: string, group: Filter) {
    const term = normalize(query);
    const matches = index.map(({ item, primary, extra, related }) => {
      const contains = (s: string) => s.includes(term);
      const rank = !term || primary[0] === term ? 0 : primary[0].startsWith(term) ? 1
        : primary.some(contains) ? 2 : extra.some(contains) ? 3 : related.some(contains) ? 4 : 5;
      return { item, rank };
    }).filter(m => m.rank < 5).sort((a, b) => a.rank - b.rank).map(m => m.item);
    const totals = { all: matches.length, project: 0, skill: 0, work: 0, award: 0, activity: 0 };
    for (const item of matches) totals[item.group]++;
    return { totals, results: group === "all" ? matches : matches.filter(item => item.group === group) };
  }
  return { entries, search };
}
