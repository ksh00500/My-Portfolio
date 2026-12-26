/** Local-only regression checks. Never uses DATABASE_URL. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import ts from "typescript";
import { createPreviewData } from "./preview-data.mjs";

function load(name) {
  const source = readFileSync(new URL("../lib/" + name + ".ts", import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  });
  const exports = {};
  new Function("require", "exports", outputText)(path => load(path.replace(/^\.\//, "")), exports);
  return exports;
}
const { buildDirectory, publicHistory } = load("portfolio-directory");
const { buildTechAtlas } = load("tech-atlas");
const { resolveTechnologyContexts } = load("technology-evidence");

const db = await PGlite.create();
const d = {};
try {
  await createPreviewData(db);
  for (const table of ["projects", "technologies", "experiences", "recognitions", "certifications", "leadership",
    "participations", "employment", "education", "technology_evidence", "project_technologies", "project_experiences"]) {
    d[table] = (await db.query("SELECT * FROM " + table)).rows.map(row =>
      Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v instanceof Date ? v.toISOString().slice(0, 10) : v])));
  }
} finally {
  await db.close();
}
d.projectExperiences = d.project_experiences;
d.technologyContexts = resolveTechnologyContexts(d.technology_evidence, d, d.projectExperiences);
assert.equal(d.technologyContexts.length, 8);
assert.equal(new Set(d.technologyContexts.map(c => c.canonicalKey)).size, 7);
const original = structuredClone(d);
const model = buildTechAtlas(d.technologies, d.projects, d.project_technologies);
for (const lang of ["ko", "en"]) {
  const history = publicHistory(d, lang);
  const { search, entries } = buildDirectory(model, history, d.technologyContexts, lang);
  const all = search("", "all");
  assert.deepEqual(all.totals, { all: 98, project: 19, skill: 33, work: 14, award: 9, activity: 23 });
  assert.equal(entries.size, all.totals.all);
  assert.equal(all.results.filter(e => e.group === "project" && !e.links.some(k => k.startsWith("skill:"))).length, 2);
  assert.equal(all.results.filter(e => e.group === "skill" && !e.links.some(k => k.startsWith("project:"))).length, 11);
  assert.equal(search(" r E A c t ", "project").results.length, 4);
  assert.equal(search("AWS", "all").results[0].group, "skill");
  assert.equal(search("missing.entry.test", "all").results.length, 0);
  assert.equal(search("SENRO", "skill").results.length, 7);
  assert.equal(search("SENRO", "activity").results.length, 1);
  assert.equal(search("AI-900", "award").results.length, 1);
  assert.equal(search("NRC테크", "work").results.length, 1);
  assert.equal(search("팀장", "project").results.length > 0, true);
  const ai = search("chatgpt", "skill").results[0];
  assert.deepEqual(ai.proofs.map(p => p.context.evidenceKind), ["practice", "attendance"]);
  assert.deepEqual(ai.links.map(k => entries.get(k).group).sort(), ["activity", "award"]);
  assert.equal(search("OpenAI Experience Lab", "all").results.filter(r => r.group !== "skill").length, 1);
  assert.equal(search("Daytona", "activity").results[0].links.length, 2);
  const job = search("MSSQL", "work").results[0];
  assert.ok(job.links.some(key => key.startsWith("project:")));
  assert.equal(job.proofs.length, 1);
  for (const row of entries.values()) {
    for (const key of row.links) assert.ok(entries.get(key).links.includes(row.key));
    assert.equal(new Set(row.links).size, row.links.length);
    for (const proof of row.proofs) assert.ok(entries.has(proof.to));
  }
  const noGraph = buildDirectory(buildTechAtlas([], [], []), history, [], lang);
  assert.ok(noGraph.search("", "all").results.every(r => r.links.length === 0));
}
assert.deepEqual(d, original);

const safety = { projects: [], education: [], leadership: [], employment: [], recognitions: [],
  experiences: ["a", "b", "private", "future", "unknown", "cert"].map(id => ({
    id, name: "Same title", is_public: id !== "private", status: id === "future" ? "planned" : "completed",
    category: id === "cert" ? "Certification & Badge" : "Work", internal_note: "never publish",
  })),
  participations: [{ id: "u", experience_id: "unknown", title: "Unconfirmed", attendance_status: "unknown" }],
  certifications: [{ id: "c", experience_id: "cert", status: "pending", name: "Pending" }],
};
const independent = publicHistory(safety, "ko");
assert.deepEqual(independent.map(e => e.key), ["experience:a", "experience:b"]);
assert.ok(!JSON.stringify(independent).includes("never publish"));
const noLinks = { ...d, projectExperiences: [], technologyContexts: [] };
const withoutEvidence = buildDirectory(model, publicHistory(noLinks, "ko"), [], "ko");
assert.deepEqual(withoutEvidence.search("ChatGPT", "skill").results[0].links, []);
const withoutStacks = buildDirectory(buildTechAtlas(d.technologies, d.projects, []), publicHistory(d, "ko"), d.technologyContexts, "ko");
assert.equal(withoutStacks.search("MSSQL", "project").results.length, 0);
console.log("PASS 98 entries KO/EN, 8 evidence sources, 7 distinct histories, bidirectional links, isolated records, hidden and pending exclusions, empty search and legacy fallback.");
