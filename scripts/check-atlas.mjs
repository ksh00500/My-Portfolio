/** Verify relationship semantics; visual appearance is not asserted here. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { previewPairs } from "./preview-projects.mjs";
const source = readFileSync(
  new URL("../lib/tech-atlas.ts", import.meta.url),
  "utf8",
);
const { outputText } = ts.transpileModule(source, {
  compilerOptions: {
    module: ts.ModuleKind.ESNext,
    target: ts.ScriptTarget.ES2022,
  },
});
const {
  buildTechAtlas,
  compareProjects,
  projectOrbit,
  skillRoute,
  mindBranches,
  skillExamples,
  skillRows,
  techBubbleRadius,
  layoutTechBubbles,
  techBubblesOverlap,
} = await import(
  "data:text/javascript;base64," + Buffer.from(outputText).toString("base64")
);
const technologies = [
  {
    id: "t:1",
    name: "Next.js",
    category: "Web",
    display_order: 2,
    proficiency: "usable",
  },
  {
    id: "t2",
    name: "Python",
    category: "Language",
    display_order: 1,
    proficiency: "learning",
  },
  {
    id: "t3",
    name: "Isolated",
    category: "Web",
    display_order: 3,
    proficiency: "planned",
  },
];
const projects = [
  { id: "p1", display_order: 1 },
  { id: "p2", display_order: 2 },
];
const relations = [
  {
    technology_id: "t:1",
    project_id: "p1",
    usage_note: null,
    is_primary: false,
  },
  {
    technology_id: "t:1",
    project_id: "p1",
    usage_note: "UI implementation",
    is_primary: true,
  },
  {
    technology_id: "t2",
    project_id: "p1",
    usage_note: null,
    is_primary: false,
  },
  {
    technology_id: "private-tech",
    project_id: "p1",
    usage_note: null,
    is_primary: false,
  },
  {
    technology_id: "t2",
    project_id: "private-project",
    usage_note: null,
    is_primary: false,
  },
];
const snapshot = structuredClone({ technologies, projects, relations });
const graph = buildTechAtlas(technologies, projects, relations);
assert.deepEqual(
  graph.techs.map((t) => t.id),
  ["t2", "t:1", "t3"],
);
assert.deepEqual(graph.categories, ["Language", "Web"]);
assert.equal(
  graph.links.length,
  2,
  "duplicate and unavailable records must not inflate counts",
);
assert.equal(graph.byTech.get("t:1").length, 1);
assert.equal(graph.byTech.get("t:1")[0].note, "UI implementation");
assert.equal(graph.byTech.get("t:1")[0].primary, true);
assert.equal(graph.byProject.get("p1").length, 2);
assert.deepEqual(
  graph.byProject.get("p2"),
  [],
  "projects without records remain visible",
);
assert.deepEqual(
  graph.byTech.get("t3"),
  [],
  "planned and disconnected technologies remain visible",
);
assert.deepEqual(
  { technologies, projects, relations },
  snapshot,
  "building the map must not mutate repository data",
);
assert.equal(buildTechAtlas([], [], relations).links.length, 0);
for (let n = 0; n <= 36; n++) {
  const items = Array.from({ length: n }, (_, id) => ({
    id, name: id === 5 ? "Socket.IO" : "Skill " + id,
  }));
  const before = structuredClone(items);
  const rows = skillRows(items);
  assert.deepEqual(items, before);
  assert.deepEqual(rows.flat().sort((a, b) => a.id - b.id), before);
  assert.ok(rows.every((row) => row.length <= 3 && (n === 1 || row.length >= 2)));
  if (n >= 9) assert.equal(rows[1][1].name, "Socket.IO");
}
const multiple = buildTechAtlas(technologies, projects, [
  { ...relations[0], project_id: "p2", usage_note: "Dashboard" },
  { ...relations[2], project_id: "p2" },
  ...relations,
]);
const second = skillExamples(multiple, "t:1", "p2");
assert.deepEqual(second.options.map((item) => item.id), ["p1", "p2"]);
assert.equal(second.index, 1);
assert.equal(second.note, "Dashboard");
assert.deepEqual([...second.peers], ["t2"]);
assert.equal(skillExamples(multiple, "t2", second.active.id).active.id, "p2");
assert.equal(skillExamples(multiple, "t:1", "private-project").note, "UI implementation");
assert.equal(skillExamples(multiple, "t3", "p1").active, undefined);
assert.equal(skillExamples(multiple, "t3").peers.size, 0);
const branches = (atlas, matches = atlas.techs, focusId, search) =>
  mindBranches(atlas, matches, focusId, search).map(({ project, note, skills }) =>
    [project.id, note, skills.map((skill) => skill.id)]);
assert.deepEqual(branches(graph), [["p1", undefined, ["t2", "t:1"]]]);
assert.deepEqual(branches(graph, [technologies[1]]), [["p1", undefined, ["t2"]]]);
assert.deepEqual(branches(multiple, multiple.techs, "t3"), []);
assert.deepEqual(branches(multiple, [], "t:1"), []);
const oneProject = { direct: new Set(), projectHits: new Set(["p2"]) };
assert.deepEqual(branches(multiple, multiple.techs, undefined, oneProject),
  [["p2", undefined, ["t2", "t:1"]]], "project searches must not leak into other branches");
const varied = buildTechAtlas(technologies, projects, [
  ...relations, { ...relations[0], project_id: "p2", usage_note: "Dashboard" },
]);
assert.deepEqual(branches(varied, [technologies[0]], "t:1"), [
  ["p1", "UI implementation", ["t2"]], ["p2", "Dashboard", []],
], "focus shows companions and notes separately for each public project");
assert.deepEqual(branches(buildTechAtlas([], [], relations)), []);
assert.equal(compareProjects(graph), null, "a second distinct public project is required");
assert.equal(compareProjects(buildTechAtlas([], [], relations)), null);
const repeated = compareProjects(multiple, { skill: "t:1", left: "p2", right: "p2" });
assert.equal(repeated.left.project.id, "p2");
assert.equal(repeated.right.project.id, "p1");
assert.equal(repeated.left.note, "Dashboard");
assert.equal(repeated.right.note, "UI implementation");
assert.deepEqual(repeated.common.map((item) => item.id), ["t2"]);
assert.deepEqual(repeated.left.skills, []);
assert.deepEqual(repeated.right.skills, []);
const stale = compareProjects(varied, { skill: "t3", left: "private-project", right: "p1" });
assert.equal(stale.skill.id, "t:1");
assert.equal(stale.left.project.id, "p2");
assert.equal(stale.right.project.id, "p1");
assert.deepEqual(stale.common, []);
assert.deepEqual(stale.right.skills.map((item) => item.id), ["t2"]);
assert.deepEqual({ technologies, projects, relations }, snapshot);

// Check every selectable pair against the fixture, independent of the UI.
const fixture = JSON.parse(readFileSync(new URL("../seed/source-data.json", import.meta.url), "utf8"));
const ordered = (items) => items.map((item, display_order) => ({ ...item, display_order }));
const demo = buildTechAtlas(ordered(fixture.technologies), ordered(fixture.projects),
  previewPairs.map(([slug, name, is_primary]) => ({
    project_id: fixture.projects.find((p) => p.slug === slug).id,
    technology_id: fixture.technologies.find((t) => t.name === name).id,
    is_primary,
  })));
assert.equal(previewPairs.length, 41);
assert.equal(demo.links.length, previewPairs.length);
assert.equal(new Set(demo.links.map((r) => r.projectId)).size, 17);
assert.equal(new Set(demo.links.map((r) => r.technologyId)).size, 22);
const initial = compareProjects(demo);
assert.equal(initial.skills.length, 11);
assert.equal(initial.skill.name, "Socket.IO");
assert.deepEqual([initial.left.project.slug, initial.right.project.slug], ["senro", "postit-meeting"]);
assert.deepEqual(initial.common.map((t) => t.name), ["Node.js · Fastify"]);
let comparisons = 0;
for (const { id: skill, name } of initial.skills) {
  const { options } = compareProjects(demo, { skill });
  if (name === "React") assert.equal(options.length, 4);
  for (const a of options) for (const b of options) {
    if (a.id === b.id) continue;
    const pair = compareProjects(demo, { skill, left: a.id, right: b.id });
    assert.equal(pair.left.project, a);
    assert.equal(pair.right.project, b);
    assert.equal(pair.skill.id, skill);
    for (const side of [pair.left, pair.right]) {
      const expected = previewPairs.filter(([slug]) => slug === side.project.slug).map(([, t]) => t);
      const actual = [pair.skill, ...pair.common, ...side.skills].map((t) => t.name);
      assert.deepEqual(actual.sort(), expected.sort());
    }
    assert.ok(!pair.left.skills.some((t) => pair.right.skills.includes(t)));
    comparisons++;
  }
}
console.log(`Verified ${comparisons} ordered project comparisons across ${initial.skills.length} skills.`);
assert.equal(projectOrbit(buildTechAtlas([], [], relations)), null);
assert.equal(skillRoute(graph), null);
assert.equal(projectOrbit(graph, "private-project", "private-tech").project.id, "p1");
assert.equal(projectOrbit(graph).others.length, 0);
assert.equal(projectOrbit(multiple, "p2", "t:1").note, "Dashboard");
const opening = projectOrbit(demo);
assert.equal(opening.project.slug, "senro");
assert.equal(opening.skill.name, "React");
assert.equal(opening.route.skill, opening.skill);
assert.deepEqual(opening.others.map((p) => p.slug), ["skillmcp", "setstop", "florence"]);
assert.equal(projectOrbit(demo, opening.project.id, initial.skill.id).others[0].slug, "postit-meeting");
assert.equal(projectOrbit(demo).options.length, 17);
const graphBefore = structuredClone(demo);
for (const edge of demo.links) {
  const orbit = projectOrbit(demo, edge.projectId, edge.technologyId);
  assert.equal(orbit.project.id, edge.projectId);
  assert.equal(orbit.skill.id, edge.technologyId);
  if (orbit.others.length) {
    assert.equal(orbit.route.skill, orbit.skill);
    assert(orbit.route.stops.some((stop) => stop.project.id === edge.projectId));
  } else {
    assert.equal(orbit.route, null, "a solo skill cannot borrow a shared line");
  }
  assert.deepEqual(orbit.others.map((p) => p.id).sort(),
    demo.links.filter((r) => r.technologyId === edge.technologyId && r.projectId !== edge.projectId)
      .map((r) => r.projectId).sort());
}
const route = skillRoute(demo, "stale");
assert.equal(route.skill.name, "React");
assert.equal(route.lines.length, 11);
assert.equal(route.stops.find((s) => s.project.slug === "senro").transfer.next.slug, "postit-meeting");
for (const line of route.lines) {
  const { skill, stops } = skillRoute(demo, line.id);
  const switched = projectOrbit(demo, undefined, line.id);
  assert.equal(switched.project.id, stops[0].project.id);
  assert.equal(switched.skill.id, line.id);
  assert.equal(skill.id, line.id);
  const ids = stops.map((s) => s.project.id);
  assert.deepEqual([...ids].sort(), demo.byTech.get(line.id).map((r) => r.projectId).sort());
  for (const { project, transfer } of stops) {
    if (!transfer) continue;
    assert.ok(!ids.includes(transfer.next.id), "a transfer must lead outside the current line");
    ids.push(transfer.next.id);
    const connected = projectOrbit(demo, project.id, transfer.via.id);
    assert.equal(connected.project, project, "keep the transfer station in the center");
    assert.equal(connected.skill, transfer.via);
    assert(connected.route.stops.some((s) => s.project === transfer.next));
    for (const stop of [project, transfer.next]) {
      assert.ok(demo.byProject.get(stop.id).some((r) => r.technologyId === transfer.via.id));
    }
  }
}
assert.deepEqual(demo, graphBefore);
console.log("Verified all 41 orbit selections, 11 complete routes and their direct transfer links.");
const radii = [0, 1, 2, 5, 10].map((count) => techBubbleRadius(count, 10));
for (let count = 0; count <= 10; count++) {
  const previousRadius = Math.sqrt(
    34 ** 2 + ((88 ** 2 - 34 ** 2) * count) / 10,
  );
  assert.ok(
    techBubbleRadius(count, 10) <= previousRadius * 0.5,
    "every circle must be at most half its previous diameter",
  );
}
assert.ok(radii.every((radius) => Number.isFinite(radius) && radius > 0));
assert.ok(
  radii.every((radius, index) => !index || radius > radii[index - 1]),
  "more projects must produce a strictly larger circle",
);
const areaSteps = [1, 2, 3].map(
  (count) =>
    techBubbleRadius(count, 10) ** 2 - techBubbleRadius(count - 1, 10) ** 2,
);
assert.ok(
  Math.max(...areaSteps) - Math.min(...areaSteps) < 1e-8,
  "equal usage increments must add equal area, not equal radius",
);
for (const width of [480, 760, 900])
  for (const size of [0, 1, 8, 27, 50]) {
    const items = Array.from({ length: size }, (_, index) => ({
      id: `t${index}`,
      count: 1 + (index % 10),
    }));
    const before = structuredClone(items);
    const map = layoutTechBubbles(items, 10, width);
    assert.equal(map.nodes.length, size);
    assert.deepEqual(
      layoutTechBubbles(items, 10, width),
      map,
      "layout must be stable across server/client renders",
    );
    assert.deepEqual(items, before);
    if (size)
      assert.ok(
        Math.min(...map.nodes.map((node) => node.top)) <= 16,
        "crop the top whitespace to the actual content",
      );
    if (size === 27 && width === 760) {
      assert.ok(
        map.height <= 580,
        `27 technologies should fit a compact chart, got ${map.height}`,
      );
      assert.ok(
        new Set(map.nodes.map((node) => Math.round(node.y))).size >= 22,
        "avoid aligned grid rows",
      );
    }
    for (const node of map.nodes) {
      assert.ok(
        node.left >= 0 &&
          node.right <= map.width &&
          node.top >= 0 &&
          node.bottom <= map.height,
        "labels and circles must stay inside the chart",
      );
      for (const other of map.nodes) {
        if (node.id === other.id) continue;
        assert.ok(
          !techBubblesOverlap(node, other),
          "circles and label rectangles must not overlap",
        );
      }
    }
  }
console.log(
  "Atlas checks passed: mind map, project searches, per-project companions, skill rails, linked notes, deduplicated counts, area scaling, deterministic packing, immutable inputs.",
);
