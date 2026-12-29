/** No DB access. Optionally accepts an exported set of proposed public entries. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import ts from "typescript";

async function readTS(name) {
  const src = readFileSync(new URL("../lib/" + name + ".ts", import.meta.url), "utf8");
  const out = ts.transpileModule(src, { compilerOptions: {
    module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022,
  }});
  return import("data:text/javascript;base64," + Buffer.from(out.outputText).toString("base64"));
}
const { formatStudy, parseStudy, publishedStudy, projectUrl } = await readTS("study");
const { selectedProjects, bySelection } = await readTS("presentation");

const body = "기존 소개\r\n\r\n## 구조\r\n\r\nA\r\n\r\n## [off] [issue] 초안\r\n\r\nPRIVATE\r\n## [issue] 첫째\n\nB\n\n## [issue] 둘째\n\nC\n\n## [flow] 구성\n\nA → B";
const parsed = parseStudy(body);
assert.deepEqual(parseStudy(formatStudy(parsed)), parsed);
assert.equal(parseStudy(publishedStudy(body)).filter(s => s.kind === "issue").length, 2);
assert.ok(!publishedStudy(body).includes("PRIVATE"));
assert.equal(publishedStudy("## [off] 숨김\n\nDRAFT"), null);
assert.equal(publishedStudy("## [flow] 빈 항목\n\n"), null);
assert.equal(publishedStudy(null), null);
assert.equal(publishedStudy("legacy plain text"), "legacy plain text");
for (const value of ["javascript:alert(1)", "//example.org", "https://me@example.org", "https://github.com/test/test", "https://raw.githubusercontent.com/test/test"]) {
  assert.equal(projectUrl(value, false), null);
}
assert.equal(projectUrl("https://github.com/test/test", true), "https://github.com/test/test");
const test = [3,4,2,1].map(i=>({id:String(i),slug:String(i),display_order:5-i,featured_order:i,is_featured:i<=3}));
const { featured, selected } = selectedProjects(test);
assert.deepEqual([featured,...selected].map(p=>p.id), ["1","2","3"]);
assert.deepEqual([...test].sort(bySelection).map(p=>p.id), ["1","2","3","4"]);
console.log("PASS Markdown, private sections, legacy text, links, featured priority.");

if (process.argv[2]) {
  const {version, entries, hidden, merges} = JSON.parse(readFileSync(process.argv[2], "utf8"));
  const order = "senro zerotoken illang judgefight workflo skillmcp index-survey-reward nrctech-ddss martial-roguelike ysu-cloud-mlops fresk gecko-village cannonball setstop meet-keyda portfolio-aws".split(" ");
  assert.equal(version,1);
  assert.deepEqual(entries.map(r=>r.project.slug),order);
  assert.equal(hidden.length,8);
  assert.deepEqual(merges,{mungsil:"illang","portfolio-original":"portfolio-aws"});
  assert.equal(new Set([...order,...hidden,...Object.keys(merges)]).size,26);
  for (const [i, { project:p, tags, metrics }] of entries.entries()) {
    assert.ok(p.is_public===true && p.display_order===i && p.is_featured===(i<3) && p.featured_order===(i<3?i+1:null),p.slug);
    assert.ok(!p.ended_at || !p.started_at || p.ended_at >= p.started_at,p.slug);
    assert.ok(p.source_code_visibility==="public" || !p.github_url,p.slug);
    const text = JSON.stringify({p,tags,metrics});
    assert.ok(!/drive\.google\.com|docs\.google\.com|source_notion|source_url|(?:^|[\\/])\.env\b|BEGIN PRIVATE|[?&](?:token|key|signature)=/i.test(text),p.slug);
    if (p.source_code_visibility!=="public") assert.ok(!/github(?:usercontent)?\.com\//i.test(text),p.slug);
    for (const key of ["github_url","store_url","live_url","evidence_url"]) {
      if(p[key]) assert.ok(projectUrl(p[key],p.source_code_visibility==="public"),p.slug+" "+key);
    }
    for(const k of "name summary description content_markdown role period_label team_label organization key_contributions tech_stack_summary result_summary lessons_learned".split(" ")){
      assert.equal(!!p[k],!!p[k+"_en"],p.slug+" "+k);
      assert.ok(!/[가-힣]/.test(p[k+"_en"]??""),p.slug+" "+k);
    }
    const parts = text => parseStudy(text).map(s=>[s.kind,s.hidden]);
    assert.deepEqual(parts(p.content_markdown),parts(p.content_markdown_en));
    assert.equal(tags.length,new Set(tags.map(t=>t.name)).size);
    assert.equal(metrics.length,new Set(metrics.map(m=>m.metric_key)).size);
    for (const m of metrics) {
      assert.ok(m.metric_name && m.metric_name_en && m.display_value && m.display_value_en,p.slug);
      if (p.slug==="senro") assert.equal(m.measured_at,"2026-10-20");
    }
  }
  assert.deepEqual(entries[0].metrics.map(m=>m.numeric_value),[500,36,15,12]);
  assert.equal(entries[2].project.store_url,null);
  console.log("PASS 16 public projects, 8 hidden, 2 merges, bilingual pairs, tag and metric uniqueness, link visibility.");
}
