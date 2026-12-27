import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";
import { previewPairs } from "./preview-projects.mjs";

async function load(name) {
  const source = readFileSync(new URL("../lib/" + name + ".ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 },
  });
  return import("data:text/javascript;base64," + Buffer.from(outputText).toString("base64"));
}
const { buildTechAtlas, projectOrbit } = await load("tech-atlas");
const { projectsUsing, followSkill, wheelFor, wheelPoint } = await load("stack-connections");

const records = ids => [...new Set(ids)].map((id, display_order) => ({
  id, slug: id, name: id, display_order,
}));
const atlasFor = pairs => buildTechAtlas(
  records(pairs.map(row => row[1])),
  records(pairs.map(row => row[0])),
  pairs.map(([project_id, technology_id, is_primary]) => ({
    project_id, technology_id, is_primary, usage_note: null,
  })),
);
const skillsOf = slug => new Set(previewPairs.filter(([p]) => p === slug).map(([, s]) => s));
const usersOf = name => new Set(previewPairs.filter(([, s]) => s === name).map(([p]) => p));
const ids = list => list.map(item => item.id);
const atlas = atlasFor([...previewPairs, previewPairs[0]]);
assert.equal(atlas.links.length, previewPairs.length);
assert.equal(projectOrbit(buildTechAtlas(records(["a"]), records(["b"]), [])), null);
for (const [project, skill] of previewPairs) {
  const data = projectOrbit(atlas, project, skill);
  assert.equal(data.project.id, project);
  assert.equal(data.skill.id, skill);
  assert.deepEqual(new Set(ids(data.skills)), skillsOf(project));
  const wheel = wheelFor(data);
  assert.equal(wheel.slots[0].id, skill);
  const matches = projectsUsing(atlas, data);
  assert.equal(matches.total, usersOf(skill).size);
  assert.deepEqual(new Set(matches.items.map(item => item.project.id)), usersOf(skill));
  for (const item of matches.items) {
    assert.deepEqual(new Set(ids(item.skills)), skillsOf(item.project.id));
    const next = projectOrbit(atlas, item.project.id, data.skill.id);
    assert.equal(next.skill.id, skill);
    assert.equal(next.project.id, item.project.id);
  }
  for (const t of atlas.techs) {
    const pick = followSkill(data, t);
    const next = projectOrbit(atlas, pick.project, pick.skill);
    assert.equal(next.skill.id, t.id);
    assert.equal(next.project.id === project, skillsOf(project).has(t.id));
    assert.ok(usersOf(t.id).has(next.project.id));
  }
}

const order = Object.freeze(ids(wheelFor(projectOrbit(atlas, "senro", "React")).slots));
for (const [i, skill] of order.entries()) {
  const next = wheelFor(projectOrbit(atlas, "senro", skill), order);
  const expected = [...order];
  [expected[0], expected[i]] = [expected[i], expected[0]];
  assert.deepEqual(ids(next.slots), expected);
}
assert.deepEqual(wheelPoint(0, order.length), {
  "--x": "87.000%", "--y": "50.000%", "--mobile-x": "50.000%", "--mobile-y": "87.000%",
});

const all = Array.from({ length: 9 }, (_, i) => String(i));
const large = atlasFor(all.flatMap(p => all.map(s => [p, s, true])));
const last = projectOrbit(large, "8", "8");
const wheel = wheelFor(last, order);
assert.equal(wheel.pages, 2);
assert.equal(wheel.page, 1);
assert.deepEqual(ids(wheel.slots), ["8", "7"]);
assert.deepEqual(ids(wheelFor(projectOrbit(large, "8", wheel.first(0).id)).slots), all.slice(0, 7));
const group = projectsUsing(large, last);
assert.equal(group.pages, 3);
assert.equal(group.page, 2);
assert.equal(group.items[0].project.id, "8");
assert.equal(projectsUsing(large, last, -1).page, 0);
assert.equal(projectsUsing(large, last, 90).page, 2);
assert.deepEqual([0, 1, 2].flatMap(n => projectsUsing(large, last, n).items.map(row => row.project.id)), all);
console.log("PASS", atlas.links.length, "direct links in both directions, selection, stable positions and paging");
