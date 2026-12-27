import type { buildTechAtlas, projectOrbit } from "./tech-atlas";
import type { Technology } from "./types";

export type Atlas = ReturnType<typeof buildTechAtlas>;
export type Pair = NonNullable<ReturnType<typeof projectOrbit>>;

export type Visit = {
  project: string; skill: string; page: number; order: string[];
  target: string; top: number;
};
export type ConnectionState = { visits: Visit[]; order: string[] };

const wheelSize = 7;
const projectsPerPage = 4;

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

export function projectsUsing(atlas: Atlas, data: Pair, requestedPage?: number) {
  const ids = new Set(atlas.byTech.get(data.skill.id)?.map(link => link.projectId));
  const matches = atlas.projects.filter(project => ids.has(project.id));
  const pages = Math.ceil(matches.length / projectsPerPage);
  const selected = Math.floor(matches.indexOf(data.project) / projectsPerPage);
  const page = Math.max(0, Math.min(requestedPage ?? selected, pages - 1));
  const items = matches.slice(page * projectsPerPage, (page + 1) * projectsPerPage).map(project => {
    const linked = new Set(atlas.byProject.get(project.id)?.map(link => link.technologyId));
    return { project, skills: atlas.techs.filter(t => linked.has(t.id)) };
  });
  return { items, page, pages, selected, matches, total: matches.length,
    start: page * projectsPerPage + 1, end: page * projectsPerPage + items.length };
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
export function projectResults(atlas: Atlas, projects: Atlas["projects"], query: string, index: number) {
  const words = query.normalize("NFC").toLowerCase().trim().split(/\s+/).filter(Boolean);
  const names = new Map(atlas.techs.map(t => [t.id, t.name]));
  const list = !words.length ? projects : projects.filter(p => {
    const stack = atlas.byProject.get(p.id)?.map(link => names.get(link.technologyId));
    const text = [p.name, p.name_en, p.slug, ...(stack ?? [])].join(" ").normalize("NFC").toLowerCase();
    return words.every(word => text.includes(word));
  });
  const pages = Math.ceil(list.length / 6);
  const page = Math.max(0, Math.min(index, pages - 1));
  return { items: list.slice(page * 6, page * 6 + 6), total: list.length, pages, page };
}
