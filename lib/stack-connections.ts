import type { buildTechAtlas, projectOrbit } from "./tech-atlas";
import type { Project, Technology } from "./types";

export type Atlas = ReturnType<typeof buildTechAtlas>;
export type Pair = NonNullable<ReturnType<typeof projectOrbit>>;

// The opening diagram keeps its short branches until a skill is explicitly chosen.
export type ProjectScope = "intro" | "matches" | "all";
// A fresh skill shows previews until the visitor chooses a single category.
export type FolderSelection = "auto" | "closed" | FolderKey;
type Browsing = { scope: ProjectScope; folder?: FolderSelection; order: string[] };
export type Visit = Browsing & { project: string; skill: string; target: string; top: number };
export type ConnectionState = Browsing & { visits: Visit[] };

// These are presentation groups only. The recorded project type and the
// explicit project/technology edges never depend on the grouping.
const folders = [
  { key: "products", ko: "서비스 · 창업", en: "Products & startups", types: ["product", "startup"] },
  { key: "personal", ko: "개인 프로젝트", en: "Personal", types: ["personal"] },
  { key: "teams", ko: "팀 · 대회", en: "Teams & competitions", types: ["team", "competition"] },
  { key: "academic", ko: "교과 · 캡스톤", en: "Academic & capstone", types: ["academic", "capstone"] },
  { key: "work", ko: "실무", en: "Work", types: ["work"] },
  { key: "other", ko: "기타", en: "Other", types: [] },
] as const;
export type FolderKey = typeof folders[number]["key"];
const typeFolders = new Map<string, FolderKey>(folders.flatMap(f => f.types.map(t => [t, f.key] as const)));

export function folderFor(project: Project): FolderKey {
  return typeFolders.get(project.project_type?.trim().toLowerCase()) ?? "other";
}

export function projectFolders(projects: Project[], matches: Set<string>, currentId: string) {
  const groups = new Map(folders.map(f => [f.key, {
    ...f, projects: [] as Project[], linked: [] as Project[], active: false,
  }]));
  for (const p of projects) {
    const group = groups.get(folderFor(p))!;
    group.projects.push(p);
    if (matches.has(p.id)) group.linked.push(p);
    if (p.id === currentId) group.active = true;
  }
  return [...groups.values()].filter(g => g.projects.length).map(group => {
    const featured = group.linked.find(p => p.id === currentId);
    // Keep the full list in its original order. Only the short preview
    // promotes the current project and direct matches.
    const preview = [...new Set([...(featured ? [featured] : []), ...group.linked.slice(0, 4),
      ...group.projects.slice(0, 4)])].slice(0, 4);
    return { ...group, preview };
  });
}

const wheelSize = 7;
// A rough line-width estimate lets a catalogue of long Korean or English
// titles use fewer columns. Wrapping, not the estimate, determines row height.
export function needsWideNames(titles: string[]) {
  return titles.length > 0 && titles.filter(title => {
    let width = 0;
    for (const ch of title) width += ch.charCodeAt(0) < 128 ? 1 : 2;
    return width > 24;
  }).length >= titles.length / 4;
}

// Split only after a complete row. The same column count drives both grids.
export function folderLayout(total: number, width: number, wide: boolean, linked: boolean) {
  const columns = wide ? (width >= 460 ? 2 : 1) : width >= 560 ? 4 : width >= 348 ? 3 : 2;
  const preview = linked && total > columns ? columns : 0;
  return { columns, preview };
}

// A visible short row in a skill overview can be selected just like a long one.
// After that, only the selected heading controls an open panel.
export function folderDisclosure(folder: FolderSelection, key: FolderKey, initial: boolean, only: boolean) {
  const open = folder === "auto" ? initial : folder === key;
  const focused = open && (only || folder === key);
  const next: FolderSelection = focused ? "closed" : key;
  return { open, focused, next };
}

// Keep the clockwise order intact when turning the wheel to a new skill.
export function wheelFor(data: Pair, previous: string[] = []) {
  const page = Math.floor(data.skills.indexOf(data.skill) / wheelSize);
  const slice = data.skills.slice(page * wheelSize, (page + 1) * wheelSize);
  const byId = new Map(slice.map(t => [t.id, t]));
  const keep = previous.length === slice.length && new Set(previous).size === slice.length
    && previous.every(id => byId.has(id));
  const ring = keep ? previous.map(id => byId.get(id)!) : slice;
  const index = ring.indexOf(data.skill);
  const slots = ring.slice(index).concat(ring.slice(0, index));
  return {
    slots,
    page,
    pages: Math.ceil(data.skills.length / wheelSize),
    first: (n: number) => data.skills[n * wheelSize],
  };
}

// A change of project keeps the current skill when it is a direct link.
// A change of skill keeps the current project under the same condition.
export function followSkill(pair: Pair, skill: Technology) {
  return {
    skill: skill.id,
    project: pair.skills.some(t => t.id === skill.id) ? pair.project.id : undefined,
  };
}

export function projectsUsing(atlas: Atlas, data: Pair, scope: ProjectScope = "intro") {
  const ids = new Set(atlas.byTech.get(data.skill.id)?.map(link => link.projectId));
  const matches = atlas.projects.filter(project => ids.has(project.id));
  const gallery = scope !== "intro" || matches.length > 4;
  // The gallery only needs membership. Avoid rebuilding every project's mini-stack.
  const items = gallery ? [] : matches.map(project => {
    const linked = new Set(atlas.byProject.get(project.id)?.map(link => link.technologyId));
    return { project, skills: atlas.techs.filter(t => linked.has(t.id)) };
  });
  return { gallery, items, ids, matches, total: matches.length };
}

// Coordinates are relative to the wheel, independently of viewport size.
// The active node on the right becomes the bottom node on narrow screens.
export function wheelPoint(position: number, count: number) {
  const angle = (position / count) * Math.PI * 2;
  const x = Math.cos(angle), y = Math.sin(angle);
  const pct = (unit: number) => (50 + unit * 37).toFixed(3) + "%";
  return { "--x": pct(x), "--y": pct(y), "--mobile-x": pct(-y), "--mobile-y": pct(x) };
}

export function shortStack(stack: Technology[], current: string) {
  if (stack.length <= 7) return stack;
  const visible = stack.slice(0, 6);
  const match = stack.find(t => t.id === current);
  if (match && !visible.includes(match)) visible[visible.length - 1] = match;
  return visible;
}

/** Match a public title, alternate language or explicit technology, including multi-word queries. */
export function projectResults(atlas: Atlas, projects: Atlas["projects"], query: string) {
  const words = query.normalize("NFC").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const names = new Map(atlas.techs.map(t => [t.id, t.name]));
  const list = !words.length ? projects : projects.filter(p => {
    const stack = atlas.byProject.get(p.id)?.map(link => names.get(link.technologyId));
    const folder = folders.find(f => f.key === folderFor(p))!;
    const text = [p.name, p.name_en, p.slug, p.project_type, folder.ko, folder.en, ...(stack ?? [])].join(" ").normalize("NFC").toLowerCase();
    return words.every(word => text.includes(word));
  });
  return { items: list, total: list.length };
}
