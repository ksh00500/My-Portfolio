import type { Project, Relation, Technology } from "./types";

export interface AtlasLink {
  projectId: string;
  technologyId: string;
  note: string | null;
  primary: boolean;
}

/** Keep each rail readable and avoid an isolated last item. Never mutate the ranking. */
export function skillRows(technologies: readonly Technology[]) {
  const items = [...technologies];
  const rows: Technology[][] = [];
  // Center the initial example when it is already among the highlights.
  const socket = items.findIndex((item) => item.name === "Socket.IO");
  if (items.length >= 9 && socket >= 0 && socket < 9) {
    [items[4], items[socket]] = [items[socket], items[4]];
  }
  for (let i = 0; i < items.length;) {
    const amount = items.length - i === 4 ? 2 : 3;
    rows.push(items.slice(i, i + amount));
    i += amount;
  }
  return rows;
}

export const BUBBLE_MIN_RADIUS = 16;
export const BUBBLE_MAX_RADIUS = 40;
export const TECH_CATEGORY_COLORS = [
  "#a2dcf1",
  "#b9d4ff",
  "#b5dfc7",
  "#e2c9f1",
  "#ddcd9e",
  "#92d4d0",
  "#d8b5c8",
  "#b8cce2",
  "#c9dca6",
];

/** A visible zero baseline plus equal area increments for each distinct project. */
export function techBubbleRadius(count: number, maximum: number) {
  const value = Math.max(0, count);
  const scale = Math.max(1, maximum, value);
  return Math.sqrt(
    BUBBLE_MIN_RADIUS ** 2 +
      ((BUBBLE_MAX_RADIUS ** 2 - BUBBLE_MIN_RADIUS ** 2) * value) / scale,
  );
}

export interface TechBubble {
  id: string;
  count: number;
  x: number;
  y: number;
  r: number;
  left: number;
  right: number;
  top: number;
  bottom: number;
  labelLeft: number;
  labelRight: number;
  labelTop: number;
  labelBottom: number;
}

function rectanglesOverlap(
  a: { left: number; right: number; top: number; bottom: number },
  b: { left: number; right: number; top: number; bottom: number },
) {
  return !(
    a.right + 5 <= b.left ||
    b.right + 5 <= a.left ||
    a.bottom + 5 <= b.top ||
    b.bottom + 5 <= a.top
  );
}

function circleTouchesLabel(circle: TechBubble, label: TechBubble) {
  const nearestX = Math.max(
    label.labelLeft - 4,
    Math.min(circle.x, label.labelRight + 4),
  );
  const nearestY = Math.max(
    label.labelTop - 4,
    Math.min(circle.y, label.labelBottom + 4),
  );
  return Math.hypot(circle.x - nearestX, circle.y - nearestY) < circle.r + 5;
}

/** Test circles and label rectangles separately instead of treating both as a cell. */
export function techBubblesOverlap(a: TechBubble, b: TechBubble) {
  if (Math.hypot(a.x - b.x, a.y - b.y) < a.r + b.r + 12) return true;
  if (
    rectanglesOverlap(
      {
        left: a.labelLeft,
        right: a.labelRight,
        top: a.labelTop,
        bottom: a.labelBottom,
      },
      {
        left: b.labelLeft,
        right: b.labelRight,
        top: b.labelTop,
        bottom: b.labelBottom,
      },
    )
  )
    return true;
  return circleTouchesLabel(a, b) || circleTouchesLabel(b, a);
}

/** Native-pixel labels, seeded elliptical packing, and a tight vertical crop. */
export function layoutTechBubbles(
  items: { id: string; count: number }[],
  maximum: number,
  availableWidth = 760,
) {
  const width = Math.max(320, Math.round(availableWidth));
  const visualScale = width / 1000;
  const ordered = [...items].sort(
    (a, b) => b.count - a.count || a.id.localeCompare(b.id),
  );
  if (!items.length) return { width, height: 0, nodes: [] as TechBubble[] };
  const baseHeight = Math.max(
    180,
    Math.ceil((items.length * 118 * 88) / (width * 0.68)),
  );
  for (let attempt = 0; attempt < 12; attempt++) {
    const height = baseHeight * (1 + attempt * 0.25);
    const placed: TechBubble[] = [];
    for (const item of ordered) {
      const r = techBubbleRadius(item.count, maximum) * visualScale;
      let hash = 2166136261;
      for (const char of item.id)
        hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
      const phase = ((hash >>> 0) / 4294967296) * Math.PI * 2;
      let found = false;
      for (let step = 0; step < 9000; step++) {
        const distance = Math.sqrt(step / 9000) * 0.75;
        const theta = phase + step * 2.3999632297;
        const x = width / 2 + Math.cos(theta) * distance * width;
        const y = height / 2 + Math.sin(theta) * distance * height;
        const labelTop = y + r + 7;
        const node = {
          ...item,
          r,
          x,
          y,
          left: x - Math.max(59, r + 5),
          right: x + Math.max(59, r + 5),
          top: y - r - 5,
          bottom: labelTop + 34,
          labelLeft: x - 59,
          labelRight: x + 59,
          labelTop,
          labelBottom: labelTop + 34,
        };
        if (
          node.left < 12 ||
          node.right > width - 12 ||
          node.top < 12 ||
          node.bottom > height - 12
        )
          continue;
        if (placed.some((other) => techBubblesOverlap(node, other))) continue;
        placed.push(node);
        found = true;
        break;
      }
      if (!found) break;
    }
    if (placed.length === ordered.length) {
      const offset = Math.min(...placed.map((node) => node.top)) - 12;
      return {
        width,
        height: Math.ceil(
          Math.max(...placed.map((node) => node.bottom)) - offset + 12,
        ),
        nodes: placed.map((node) => ({
          ...node,
          y: node.y - offset,
          top: node.top - offset,
          bottom: node.bottom - offset,
          labelTop: node.labelTop - offset,
          labelBottom: node.labelBottom - offset,
        })),
      };
    }
  }
  // A staggered, non-grid fallback remains readable for extreme record counts.
  let cursorY = 16;
  const nodes = ordered.map((item, i) => {
    const r = techBubbleRadius(item.count, maximum) * visualScale;
    const x = width * (0.35 + (i % 3) * 0.15),
      y = cursorY + r;
    cursorY = y + r + 57;
    return {
      ...item,
      r,
      x,
      y,
      left: x - 59,
      right: x + 59,
      top: y - r - 5,
      bottom: y + r + 41,
      labelLeft: x - 59,
      labelRight: x + 59,
      labelTop: y + r + 7,
      labelBottom: y + r + 41,
    };
  });
  return { width, height: cursorY + 12, nodes };
}

/** The map represents recorded relations, including disconnected nodes. */
export function buildTechAtlas(
  technologies: Technology[],
  projects: Project[],
  relations: Relation[],
) {
  const techs = [...technologies].sort(
    (a, b) => a.display_order - b.display_order || a.id.localeCompare(b.id),
  );
  const products = [...projects].sort(
    (a, b) => a.display_order - b.display_order || a.id.localeCompare(b.id),
  );
  const techIds = new Set(techs.map((t) => t.id));
  const projectIds = new Set(products.map((p) => p.id));
  const unique = new Map<string, AtlasLink>();
  for (const relation of relations) {
    if (
      !techIds.has(relation.technology_id) ||
      !projectIds.has(relation.project_id)
    )
      continue;
    const key = JSON.stringify([relation.technology_id, relation.project_id]);
    const previous = unique.get(key);
    unique.set(key, {
      technologyId: relation.technology_id,
      projectId: relation.project_id,
      note: previous?.note || relation.usage_note || null,
      primary: Boolean(previous?.primary || relation.is_primary),
    });
  }
  const links = [...unique.values()];
  const byTech = new Map<string, AtlasLink[]>(techs.map(t => [t.id, []]));
  const byProject = new Map<string, AtlasLink[]>(products.map(p => [p.id, []]));
  for (const link of links) {
    byTech.get(link.technologyId)!.push(link);
    byProject.get(link.projectId)!.push(link);
  }
  const categories = [...new Set(techs.map((t) => t.category))];
  return { techs, projects: products, links, byTech, byProject, categories };
}

/** Use stable project IDs so a companion skill can open on the same example. */
export function skillExamples(
  atlas: ReturnType<typeof buildTechAtlas>,
  technologyId?: string,
  preferredProjectId?: string,
) {
  const links = technologyId ? atlas.byTech.get(technologyId) ?? [] : [];
  const byId = new Map(links.map((link) => [link.projectId, link]));
  const options = atlas.projects.filter((project) => byId.has(project.id));
  const index = Math.max(0, options.findIndex((project) => project.id === preferredProjectId));
  const active = options[index];
  const peers = new Set(links.flatMap(({ projectId }) =>
    atlas.byProject.get(projectId)?.map((link) => link.technologyId) ?? [],
  ));
  if (technologyId) peers.delete(technologyId);
  return { options, index, active, peers, note: active && byId.get(active.id)?.note };
}

export type ComparisonChoice = { skill?: string; left?: string; right?: string };

type Atlas = ReturnType<typeof buildTechAtlas>;

export function sharedSkills(atlas: Atlas) {
  return atlas.techs.filter((t) => (atlas.byTech.get(t.id)?.length ?? 0) >= 2);
}

/** A project can only be reached via an explicit edge. The labels and artwork
 * in the UI never contribute to this graph. */
export function projectOrbit(atlas: Atlas, projectId?: string, skillId?: string, includeRoutes = true) {
  const options = atlas.projects.filter((p) => atlas.byProject.get(p.id)?.length);
  // Picking a different line without a junction moves to its first station.
  const target = projectId ?? (skillId && skillExamples(atlas, skillId).active?.id);
  const index = Math.max(0, options.findIndex((p) => p.id === target));
  const project = options[index];
  if (!project) return null;
  const links = new Map(atlas.byProject.get(project.id)?.map((l) => [l.technologyId, l]));
  const skills = atlas.techs.filter((t) => links.has(t.id));
  const shared = skills.filter((t) => (atlas.byTech.get(t.id)?.length ?? 0) > 1);
  const skill = skills.find((t) => t.id === skillId) ??
    shared.find((t) => t.name === "React") ?? shared[0] ?? skills[0];
  const others = includeRoutes ? skillExamples(atlas, skill.id).options.filter((p) => p.id !== project.id) : [];
  // A single-project skill has no route. Never substitute a different line.
  const route = others.length ? skillRoute(atlas, skill.id) : null;
  const lines = includeRoutes ? route?.lines ?? sharedSkills(atlas) : [];
  return { options, project, index, skills, skill, note: links.get(skill.id)?.note, others, route, lines };
}

/** All stops on the main line use the selected skill. Show at most one
 * transfer per stop, preferring a new destination and a distinct skill.
 * This is a set of examples, not a claim about the order projects were built. */
export function skillRoute(atlas: Atlas, selectedId?: string) {
  const lines = sharedSkills(atlas);
  const skill = lines.find((t) => t.id === selectedId) ??
    lines.find((t) => t.name === "React") ?? lines[0];
  if (!skill) return null;
  const { options } = skillExamples(atlas, skill.id);
  const visited = new Set(options.map((p) => p.id));
  const used = new Set([skill.id]);
  const stops = options.map((project) => {
    const links = atlas.byProject.get(project.id) ?? [];
    const candidates = lines.filter((t) =>
      !used.has(t.id) && links.some((link) => link.technologyId === t.id));
    candidates.sort((a, b) => Number(b.name === "Socket.IO") - Number(a.name === "Socket.IO"));
    for (const via of candidates) {
      const next = skillExamples(atlas, via.id).options.find((p) => !visited.has(p.id));
      if (!next) continue;
      visited.add(next.id);
      used.add(via.id);
      return { project, transfer: { via, next } };
    }
    return { project, transfer: null };
  });
  return { lines, skill, index: lines.indexOf(skill), stops };
}

/** Resolve choices against the current public graph. A stale or repeated ID
 * must never produce an unrelated project, or two copies of the same one. */
export function compareProjects(
  atlas: ReturnType<typeof buildTechAtlas>,
  choice: ComparisonChoice = {},
) {
  const skills = sharedSkills(atlas);
  const skill = skills.find((t) => t.id === choice.skill) ??
    skills.find((t) => t.name === "Socket.IO") ?? skills[0];
  if (!skill) return null;
  const { options } = skillExamples(atlas, skill.id);
  const left = options.find((p) => p.id === choice.left) ??
    options.find((p) => p.id !== choice.right) ?? options[0];
  const right = options.find((p) => p.id === choice.right && p !== left) ??
    options.find((p) => p !== left);
  if (!right) return null;
  const records = (project: Project) => new Map(
    atlas.byProject.get(project.id)?.map((link) => [link.technologyId, link]),
  );
  const a = records(left);
  const b = records(right);
  const other = atlas.techs.filter((t) => t.id !== skill.id);
  const describe = (project: Project, own: typeof a, opposite: typeof b) => ({
    project,
    note: own.get(skill.id)?.note,
    skills: other.filter((t) => own.has(t.id) && !opposite.has(t.id)),
  });
  return {
    skill, skills, options,
    left: describe(left, a, b),
    right: describe(right, b, a),
    common: other.filter((t) => a.has(t.id) && b.has(t.id)),
  };
}

/** The overview shows matching edges. A focused skill shows all its projects
 * and the other recorded skills of each individual project, never a union. */
export function mindBranches(
  atlas: ReturnType<typeof buildTechAtlas>,
  matches: readonly Technology[],
  focusId?: string,
  search?: { direct: Set<string>; projectHits: Set<string> },
) {
  const matching = new Set(matches.map((tech) => tech.id));
  if (focusId && !matching.has(focusId)) return [];
  return atlas.projects.flatMap((project) => {
    const links = atlas.byProject.get(project.id) ?? [];
    const active = links.find((link) => link.technologyId === focusId);
    if (focusId && !active) return [];
    const ids = new Set(links.map((link) => link.technologyId));
    const skills = atlas.techs.filter((t) => {
      if (!ids.has(t.id)) return false;
      if (focusId) return t.id !== focusId;
      // Searching a project name should not pull in other projects sharing a skill.
      return matching.has(t.id) &&
        (!search || search.direct.has(t.id) || search.projectHits.has(project.id));
    });
    if (!active && !skills.length) return [];
    return [{ project, skills, note: active?.note }];
  });
}
