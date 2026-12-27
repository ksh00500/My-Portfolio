/** Isolated tests for the public project browser, no database or clipboard access. */
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import ts from "typescript";

const require = createRequire(import.meta.url);
function load(path, react = {}, browser = {}) {
  const source = readFileSync(new URL("../" + path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
      jsx: ts.JsxEmit.ReactJSX,
    },
  });
  const exports = {};
  const resolve = (name) => name === "react" ? react : require(name);
  const run = new Function("exports", "require", "window", "navigator", "setTimeout", "clearTimeout", outputText);
  run(exports, resolve, browser, { clipboard: browser.clipboard }, () => 1, () => {});
  return exports;
}

const { metricLabel, projectMetrics } = load("lib/metric-label.ts");
const metrics = Object.freeze([
  { project_id: "a", metric_key: "signups" },
  { project_id: "b", metric_key: "other" },
  { project_id: "a", metric_key: "total_users" },
].map(Object.freeze));
assert.deepEqual(projectMetrics(metrics, "a"), [metrics[2], metrics[0]]);
assert.deepEqual(projectMetrics(metrics, "hidden"), []);
const ordered = metrics.map((m, display_order) => ({ ...m, display_order }));
assert.deepEqual(projectMetrics(ordered, "a"), [ordered[0], ordered[2]]);
assert.equal(metricLabel("가입자", "en"), "Sign-ups");
assert.equal(metricLabel("가입자", "ko"), "가입자");
assert.equal(metricLabel("Custom count", "en"), "Custom count");

const { useSwipe } = load("components/useSwipe.ts", { useRef: (current) => ({ current }) });
const moves = [];
const swipes = useSwipe((step) => moves.push(step));
const start = { clientX: 100, clientY: 100 };
const end = (x, y) => swipes.onTouchEnd({
  touches: [], changedTouches: [{ clientX: x, clientY: y }],
});
for (const point of [[6, 96], [198, 93], [90, 100], [20, 300], [199, 190]]) {
  swipes.onTouchStart({ touches: [start] });
  end(...point);
}
swipes.onTouchStart({ touches: [start, start] });
end(1, 100);
swipes.onTouchStart({ touches: [start] });
swipes.onTouchCancel();
end(1, 100);
assert.deepEqual(moves, [1, -1]);

for (const lang of ["ko", "en"]) {
  let blocked = true;
  let written = "";
  let selected = false;
  let cursor = 0;
  const slots = [];
  const effects = [];
  // A minimal hook harness exercises the callback without touching the user's clipboard.
  const react = {
    useRef: (current) => ({ current }),
    useState(value) {
      const index = cursor++;
      if (!(index in slots)) slots[index] = value;
      return [slots[index], (next) => { slots[index] = next; }];
    },
    useEffect: (fn) => effects.push(fn),
  };
  const browser = {
    location: { origin: "https://example.test", search: "?q=private", hash: "#tech" },
    clipboard: { async writeText(value) {
      if (blocked) throw Error("Clipboard unavailable");
      written = value;
    } },
  };
  const { CopyProjectLink } = load("components/Contact.tsx", react, browser);
  function draw() {
    cursor = 0;
    const [button, status, field] = CopyProjectLink({ lang, slug: "demo #1" }).props.children;
    if (field) field.props.ref.current = { select() { selected = true; } };
    effects.splice(0).forEach((fn) => fn());
    return { button, status, field };
  }
  const url = "https://example.test/" + lang + "/projects/demo%20%231";
  await draw().button.props.onClick();
  const manual = draw();
  assert.ok(manual.field.props.readOnly && selected);
  assert.equal(manual.field.props.value, url);
  assert.match(manual.status.props.children, /직접 복사|Copy the address/);
  blocked = false;
  await manual.button.props.onClick();
  const copied = draw();
  assert.equal(written, url);
  assert.equal(copied.field, false);
  assert.match(copied.status.props.children, /복사했습니다|copied/);
}
console.log("PASS project metrics, swipe direction and cancellation, KO/EN link copy and manual fallback");
