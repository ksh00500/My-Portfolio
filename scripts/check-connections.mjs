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
const { projectsUsing, followSkill, wheelFor, wheelPoint, projectResults, shortStack, folderFor, projectFolders, folderDisclosure, folderLayout, needsWideNames } = await load("stack-connections");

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
  const expected = [...order.slice(i), ...order.slice(0, i)];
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
assert.equal(group.gallery, true);
assert.deepEqual(ids(group.matches), all);
assert.deepEqual(group.items, []);
const senro = projectOrbit(atlas, "senro", "React");
assert.equal(projectsUsing(atlas, senro).gallery, false);
assert.equal(projectsUsing(atlas, senro, "all").gallery, true);
assert.equal(projectsUsing(atlas, senro, "all").ids.size, 4);
const seed = JSON.parse(readFileSync(new URL("../seed/source-data.json", import.meta.url), "utf8"));
const publicProjects = seed.projects.filter(p => p.is_public).map(p => ({ ...p, id: p.slug }));
// Picking a skill always requests its categories, even for the active skill,
// a single result, or a project with more than one technology.
const recorded = { ...atlas, projects: publicProjects };
for (const [project, skill] of previewPairs) {
  const pair = projectOrbit(recorded, project, skill);
  const result = projectsUsing(recorded, pair, "matches");
  assert.equal(result.gallery, true);
  const groups = projectFolders(result.matches, result.ids, project);
  const titles = groups.flatMap(g => ids(g.projects));
  assert.equal(titles.length, usersOf(skill).size);
  assert.deepEqual(new Set(titles), usersOf(skill));
  assert.ok(groups.every(g => g.projects.length && g.linked.length === g.projects.length));
  assert.equal(groups.filter(g => g.active).length, 1);
}
const folders = projectFolders(publicProjects, usersOf("React"), "senro");
assert.deepEqual(folders.map(g => [g.key, g.projects.length, g.linked.length]), [
  ["products", 4, 1], ["personal", 8, 1], ["teams", 2, 2], ["academic", 4, 0], ["work", 1, 0],
]);
assert.equal(folders.filter(g => g.active).length, 1);
assert.equal(folders[1].preview[0].id, "florence");
assert.deepEqual(new Set(folders.flatMap(g => ids(g.projects))), new Set(ids(publicProjects)));
assert.deepEqual(ids(projectResults(atlas, publicProjects, "대회 React").items), ["skillmcp", "setstop"]);
assert.deepEqual(ids(projectResults(atlas, publicProjects, "Academic AWS").items), ["blueprinter"]);
assert.equal(folderFor({project_type:" Personal "}), "personal");
for (const type of ["", null, "Future", undefined]) assert.equal(folderFor({ project_type: type }), "other");
assert.deepEqual(projectFolders([], new Set(), "none"), []);
const related = publicProjects.filter(p => usersOf("React").has(p.id));
const aws = projectOrbit(recorded, "senro", "AWS (EC2 · S3 · RDS · Lambda)");
const deployed = projectsUsing(recorded, aws, "matches");
assert.deepEqual(projectFolders(deployed.matches, deployed.ids, aws.project.id).map(g => g.key),
  ["products", "personal", "teams", "academic"]);
assert.equal(deployed.ids.has("setstop"), false);
assert.equal(deployed.ids.has("blueprinter"), true);
assert.deepEqual(projectFolders(related, usersOf("React"), "setstop").map(g => g.key), ["products","personal","teams"]);
const team = projectFolders(related, usersOf("React"), "setstop")[2];
assert.equal(team.preview[0].id, "setstop");
assert.equal(team.projects[0].id, "skillmcp");
assert.equal(needsWideNames([]), false);
assert.equal(needsWideNames(["SENRO", "뭉실", "Postit Meeting", "프로젝트 모음"]), false);
assert.equal(needsWideNames(["Research collaboration workspace", "긴 프로젝트 이름을 끝까지 읽을 수 있는지 확인"]), true);
// A skill starts with short groups open and long groups previewed. Once
// a heading is chosen, the same single selection drives every panel.
const keys = ["products", "personal", "teams", "academic", "work"];
for (const linked of [false, true]) {
  for (const [width, wide, columns] of [[320,false,2],[375,false,3],[590,false,4],[340,true,1],[560,true,2]]) {
    assert.deepEqual(folderLayout(15, width, wide, linked), {columns, preview:linked ? columns : 0});
    const state = (selection, key) => {
      const size = ["teams", "work"].includes(key) ? 1 : 15;
      const {preview} = folderLayout(size, width, wide, linked);
      return folderDisclosure(selection, key, linked && !preview, false);
    };
    const open = selection => keys.filter(key => state(selection, key).open);
    let selection = "auto";
    assert.deepEqual(open(selection), linked ? ["teams","work"] : []);
    for (const key of ["personal","teams","academic","products","work","work","teams","teams"]) {
      const old = selection;
      selection = state(old, key).next;
      assert.deepEqual(open(selection), old === key ? [] : [key]);
      assert.equal(state(selection, key).focused, old !== key);
    }
  }
}
assert.equal(folderDisclosure("auto", "teams", true, true).next, "closed");
assert.equal(folderDisclosure("closed", "teams", true, true).open, false);
// The performance fixture exists only in this test. No invented public records.
const many = Array.from({length: 1001}, (_, i) => "item-" + String(i + 1).padStart(4, "0"));
const full = atlasFor(many.flatMap((name, i) => [[name, "Shared"], [name, "group" + (i % 4)]]));
const focused = projectOrbit(full, many.at(-1), "Shared", false);
const tail = projectsUsing(full, focused);
assert.deepEqual(ids(tail.matches), many);
assert.equal(tail.ids.size, 1001);
for (const count of [21, 33, 57, 128, 129, 1001]) {
  const list = tail.matches.slice(0, count);
  const [one] = projectFolders(list, tail.ids, list.at(-1).id);
  assert.deepEqual(ids(one.projects), many.slice(0, count));
  for (const width of [265, 360, 600]) {
    const {preview} = folderLayout(count, width, false, true);
    const row = one.projects.slice(0, preview);
    const remainder = one.projects.slice(preview);
    assert.deepEqual(ids([...row, ...remainder]), many.slice(0, count));
  }
  assert.equal(one.preview.length, 4);
  assert.equal(one.preview[0].id, list.at(-1).id);
  const groups = projectFolders(list.map((p,i) => ({ ...p, project_type: publicProjects[i%19].project_type })), tail.ids, list.at(-1).id);
  assert.equal(groups.length, 5);
  assert.equal(new Set(groups.flatMap(g => ids(g.projects))).size, count);
  assert.equal(groups.reduce((n,g) => n + g.linked.length, 0), count);
}
assert.ok(tail.ids.has(focused.project.id));
assert.deepEqual(tail.items, []);
const scope = projectsUsing(full, projectOrbit(full, many[1], "group1", false)).matches;
assert.equal(projectResults(full, scope, "").total, 250);
assert.equal(projectResults(full, scope, "group2").total, 0);
assert.equal(projectResults(full, full.projects, "  GROUP1    item-0002").items[0].id, "item-0002");
assert.deepEqual(ids(projectResults(full, full.projects, "").items), many);
assert.equal(projectResults(full, full.projects, "item-1001").items[0].id, focused.project.id);
assert.equal(shortStack(last.skills, "8").length, 6);
assert.ok(ids(shortStack(last.skills, "8")).includes("8"));
assert.equal(last.skills.length, 9);
console.log("PASS", atlas.links.length, "direct links, 5 groups, accordion switches, vertical previews, 19 public projects, search and 1001 grouped projects");
