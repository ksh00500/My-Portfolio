/** Only invoked from preview.mjs with a disposable PGlite fixture and fresh credentials. */
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { setTimeout as pause } from "node:timers/promises";

export async function checkProjectMedia(port, password) {
  const origin = "http://127.0.0.1:" + port;
  const endpoint = "/api/admin/project-media";
  const request = async (path, expected, options = {}) => {
    const res = await fetch(origin + path, { redirect: "error", ...options });
    assert.equal(res.status, expected, (options.method || "GET") + " " + path + " returned " + res.status + ", expected " + expected);
    return res;
  };
  for (let i = 0; i < 100; i++) {
    if (await fetch(origin + "/api/health").then(r => r.ok).catch(() => false)) break;
    await pause(100);
  }
  const { projects } = await (await request("/api/portfolio", 200)).json();
  const { id: project, slug } = projects.find(p => p.slug === "skillmcp") ?? projects[0];
  const other = projects.find(p => p.id !== project).id;
  const listing = endpoint + "?project=" + project;
  const publicItems = async () => (await (await request("/api/projects/" + slug, 200)).json()).media;
  await request(listing, 401);
  const session = await request("/api/admin/auth", 200, {
    method: "POST", headers: { origin, "content-type": "application/json" },
    body: JSON.stringify({ password }),
  });
  const headers = { origin, cookie: session.headers.get("set-cookie").split(";")[0] };
  const { resources } = await (await request("/api/admin/resources", 200, { headers })).json();
  for (const name of ["projects", "media_assets", "asset_links", "dev_logs"]) {
    assert.ok(resources.some(item => item.name === name && item.available), name + " is not available to the editor");
  }
  const editStudy = (values, status) => request("/api/admin/projects/" + project, status, {
    method: "PUT", headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify(values),
  });
  const previous = projects.find(p => p.id === project);
  const koStudy = "## [flow] 구성\n\n화면 → 서버\n\n## [off] [issue] 내부\n\nHIDDEN_KO";
  const enStudy = "## [flow] Design\n\nClient → Server\n\n## [off] [issue] Private\n\nHIDDEN_EN";
  await editStudy({content_markdown:koStudy,content_markdown_en:enStudy.replace("[off] ","")},400);
  await editStudy({content_markdown:koStudy,content_markdown_en:enStudy},200);
  for (const source of ["/api/portfolio","/api/projects","/api/projects/"+slug,"/ko/projects/"+slug,"/en/projects/"+slug]) {
    const text = await (await request(source,200)).text();
    assert.doesNotMatch(text,/HIDDEN_KO|HIDDEN_EN/);
    if (!source.startsWith("/api/")) assert.match(text,/study-system/);
  }
  await editStudy({content_markdown:previous.content_markdown || null,
    content_markdown_en:previous.content_markdown ? previous.content_markdown_en || "Test fixture" : null},200);
  console.log("PASS paired section updates, hidden-block mismatch rejection and draft removal from public API and pages.");
  const logs = "/api/admin/dev_logs";
  await request(logs, 401);
  await request(logs, 401, { method: "POST" });
  const writeLog = (record, status, id) => request(logs + (id ? "/" + id : ""), status, {
    method: id ? "PUT" : "POST", headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify(record),
  });
  const draft = {slug: "test-diary", title: "테스트 개발 기록", body: "## 실험\n\n- 첫 단계", project_id: project};
  const { item } = await (await writeLog(draft, 201)).json();
  assert.equal(item.is_public, false);
  const pageText = async route => (await request(route, 200)).text();
  assert.ok(!(await pageText("/ko/devlog")).includes(draft.title));
  await request("/en/devlog/test-diary", 404);
  await writeLog({is_public:true},400,item.id);
  const translation = {title_en: "My development diary", body_en: "## Experiment\n\n- First step\n\n<script>unsafe()</script>"};
  await writeLog({...translation, is_public:true}, 200,item.id);
  const english = await pageText("/en/devlog/test-diary");
  assert.match(english, /<html[^>]*lang="en"/);
  assert.match(await pageText("/ko/devlog"), /<html[^>]*lang="ko"/);
  assert.ok(english.includes(translation.title_en) && !english.includes(draft.title));
  assert.ok(english.includes("<li>First step</li>") && !english.includes("<script>unsafe()</script>"));
  assert.ok((await pageText("/ko/devlog/test-diary")).includes(draft.title));
  assert.ok((await pageText("/en/devlog?project=" + slug + "&q=experiment")).includes(translation.title_en));
  assert.ok(!(await pageText("/en/devlog?project=unrelated")).includes(translation.title_en));
  assert.ok(!(await pageText("/en/devlog?q=no-match")).includes(translation.title_en));
  assert.ok((await pageText("/ko/projects/" + slug)).includes(draft.title));
  await writeLog({is_public:false},200,item.id);
  await request("/ko/devlog/test-diary", 404);
  assert.ok(!(await pageText("/en/projects/" + slug)).includes(translation.title_en));
  const pictures = (label,part = "01") => "\n\n![" + label + "](/images/rebuild/" + part + "-before.webp)\n![" + label + "](/images/rebuild/01-after.webp)";
  const first = { ...draft, ...translation, slug: "portfolio-rebuild-01", project_id: null, is_public: true,
    body: "이전과 이후" + pictures("한글 설명"), body_en: "Our changes" + pictures("English caption") };
  const second = { ...first, slug: "portfolio-rebuild-02", title_en: "Two", is_public: false,
    body: "안전 확인" + pictures("쌍이 맞지 않음","02"), body_en: "![Remote](https://example.invalid/image)" };
  const one = (await (await writeLog(first, 201)).json()).item;
  const two = (await (await writeLog(second, 201)).json()).item;
  const part = "/en/devlog/" + first.slug;
  const article = await pageText(part);
  assert.ok(!article.includes(second.slug));
  assert.ok(article.includes('class="journal-comparison"') && article.includes("English caption") && !article.includes("한글 설명"));
  assert.ok((await pageText("/ko/devlog/" + first.slug)).includes("한글 설명"));
  assert.ok((await pageText("/ko/devlog")).includes('class="jc-thumbs"'));
  assert.ok((await pageText("/en/devlog?q=English%20caption")).includes(first.slug));
  await writeLog({is_public:true},200,two.id);
  assert.ok((await pageText(part)).includes(second.slug));
  assert.ok((await pageText("/ko/devlog/" + second.slug)).includes(first.slug));
  assert.ok(!(await pageText("/ko/devlog/" + second.slug)).includes('class="journal-comparison"'));
  assert.ok(!(await pageText("/en/devlog/" + second.slug)).includes('src="https://example.invalid/image"'));
  await writeLog({is_public:false},200,one.id);
  assert.ok(!(await pageText("/ko/devlog")).includes('class="jc-thumbs"'));
  await request(part, 404);
  await writeLog({is_public:false},200,two.id);
  console.log("PASS bilingual journal, authentication, draft privacy, publication guard, safe rendering, search, project links and unpublishing.");
  await request(endpoint, 403, { method: "POST", headers: { ...headers, origin: "https://example.invalid" } });
  const add = (value, caption, expected, visible = false) => {
    const body = new FormData();
    body.set("project", project);
    body.set("caption", caption);
    body.set("caption_en", "English " + caption);
    body.set("order", "3");
    if (visible) body.set("public", "yes");
    body.set(typeof value === "string" ? "url" : "file", value);
    return request(endpoint, expected, { method: "POST", headers, body });
  };
  const change = (id, visible, target = project, expected = 200) => request(endpoint, expected, {
    method: "PATCH", headers: { ...headers, "content-type": "application/json" },
    body: JSON.stringify({ id, project: target, visible }),
  });
  await add("http://example.invalid/image.jpg", "Invalid scheme", 400);
  await add(new File(["not a valid image"], "invalid.jpg", { type: "image/jpeg" }), "Invalid content", 400);
  for (const [ext, mime] of [["jpg", "image/jpeg"], ["mp4", "video/mp4"]]) {
    const caption = "Test project media " + ext;
    const bytes = await readFile(new URL("../public/media/postit-vote." + ext, import.meta.url));
    const { id } = await (await add(new File([bytes], "test." + ext, { type: mime }), caption, 201)).json();
    const { items } = await (await request(listing, 200, { headers })).json();
    assert.ok(items.some(a => a.id === id && a.editable && !a.is_public && a.display_order === 3));
    assert.ok(!(await publicItems()).some(a => a.id === id));
    await change(id, true, other, 409);
    await change(id, true);
    const asset = (await publicItems()).find(a => a.id === id);
    assert.equal(asset.caption, caption);
    assert.equal(asset.caption_en, "English " + caption);
    if (ext === "jpg") {
      const gallery = listing + "&view=gallery";
      await request(gallery, 401);
      const getGallery = async () => (await request(gallery, 200, { headers })).json();
      const before = await getGallery();
      const update = (revision, cover, expected) => request(endpoint, expected, {
        method: "PATCH", headers: { ...headers, "content-type": "application/json" },
        body: JSON.stringify({ view: "gallery", project, id: "db:" + id, revision, order: 17, cover }),
      });
      await update(before.revision, true, 200);
      await update(before.revision, false, 409);
      const after = await getGallery();
      assert.ok(after.entries.some(e => e.id === "db:" + id && e.order === 17 && e.cover));
      const detail = await (await request("/api/projects/" + slug, 200)).json();
      assert.equal(detail.project.coverUrl, asset.external_url);
      await update(after.revision, false, 200);
      console.log("PASS admin and MCP gallery order, cover and stale edit rejection.");
    }
    const path = asset.external_url;
    assert.ok(path.startsWith("/api/project-media/"));
    const page = await (await request("/ko/projects/" + slug, 200)).text();
    assert.ok(page.includes(path) && page.includes(caption));
    const head = await request(path, 200, { method: "HEAD" });
    assert.equal(head.headers.get("content-type"), mime);
    assert.equal(head.headers.get("accept-ranges"), "bytes");
    assert.equal(head.body, null);
    assert.match(head.headers.get("cache-control"), /no-store/);
    // Next strips Content-Length when streaming. Verify size via Content-Range and exact bytes below.
    assert.ok(Buffer.from(await (await request(path, 200)).arrayBuffer()).equals(bytes));
    for (const [range, start, end] of [["4-14", 4, 15], ["-17", bytes.length - 17, bytes.length], ["32-", 32, bytes.length]]) {
      const part = await request(path, 206, { headers: { range: "bytes=" + range } });
      assert.equal(part.headers.get("content-range"), "bytes " + start + "-" + (end - 1) + "/" + bytes.length);
      assert.ok(Buffer.from(await part.arrayBuffer()).equals(bytes.subarray(start, end)));
    }
    await request(path, 416, { headers: { range: "bytes=" + bytes.length + "-" } });
    await change(id, false);
    assert.ok(!(await publicItems()).some(a => a.id === id));
    await request(path, 404);
    await request(path, 404, { method: "HEAD" });
    await request(path, 404, { headers: { range: "bytes=0-1" } });
  }
  const { id } = await (await add("https://youtu.be/abcdefghijk", "Video link", 201, true)).json();
  assert.ok((await publicItems()).some(a => a.id === id && a.media_type === "video"));
  await change(id, false);
  console.log("PASS media uploads, links, access checks, private defaults, detail rendering, byte ranges and unpublishing.");
}
