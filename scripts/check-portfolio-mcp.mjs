/** Only run from preview.mjs, with random secrets, a disposable volume and a local PGlite fixture. */
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { copyFile, mkdir, readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { StdioClientTransport } from "@modelcontextprotocol/sdk/client/stdio.js";

const script = fileURLToPath(new URL("./portfolio-media-stdio.mjs", import.meta.url));
function runCli(env, args, input = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [script, ...args], { env: { ...process.env, ...env } });
    let out = "";
    child.stdout.setEncoding("utf8").on("data", chunk => { out += chunk; });
    child.on("error", reject);
    child.on("close", code => code === 0 ? resolve(out) : reject(new Error("Media CLI failed")));
    child.stdin.end(JSON.stringify(input));
  });
}

export async function checkPortfolioMcp(port, token, volume, adminPassword) {
  const origin = "http://127.0.0.1:" + port;
  const url = new URL("/api/mcp/portfolio-media", origin);
  const headers = { Authorization: "Bearer " + token };
  const http = new Client({ name: "portfolio-http-test", version: "1.0.0" });
  const bot = new Client({ name: "portfolio-stdio-test", version: "1.0.0" });
  const inbox = join(volume, "test-inbox");
  await mkdir(inbox);
  for (const ext of ["jpg", "mp4"]) {
    await copyFile(new URL("../public/media/postit-vote." + ext, import.meta.url), join(inbox, "test." + ext));
  }
  await writeFile(join(inbox, "invalid.jpg"), "not a jpeg");
  const page = async path => {
    const res = await fetch(origin + path);
    assert.equal(res.status, 200, path);
    return res.text();
  };
  const project = async target => JSON.parse(await page("/api/projects/" + target)).project;
  const file = async (path, expected, init) => {
    const res = await fetch(origin + path, init);
    assert.equal(res.status, expected, path);
    await res.body?.cancel();
  };
  const call = async (name, args = {}, error = false) => {
    const client = name === "portfolio_media_upload" ? bot : http;
    const reply = await client.callTool({ name, arguments: args });
    assert.equal(!!reply.isError, error, name + " " + (reply.isError ? reply.content[0].text.slice(0, 160) : "unexpected success"));
    return error ? reply.content[0].text : JSON.parse(reply.content[0].text);
  };
  const list = target => call("portfolio_media_list", { target });
  const write = (name, { target, revision }, args, error) => call("portfolio_media_" + name,
    { target, revision, ...(args.caption && { caption_en: "Demo" }), ...args }, error);
  const upload = (view, args, error) => write("upload", view, { filename: "test.jpg", caption: "포트폴리오 사진", ...args }, error);
  const update = (view, args, error) => write("update", view, { id: view.id, ...args }, error);
  const changed = view => view.entries.find(item => item.id === view.id);
  const publicItem = view => view.entries.find(item => item.publish);
  const countFiles = async () => (await readdir(volume)).filter(name => /\.(jpg|mp4)$/.test(name)).length;
  try {
    await file(url.pathname, 401, { method: "POST" });
    await file(url.pathname + "/upload", 401, { method: "POST", headers: { Authorization: "Bearer invalid" } });
    await file(url.pathname, 403, { method: "POST", headers: { ...headers, Origin: "https://elsewhere.invalid" } });
    await file(url.pathname, 405);
    await http.connect(new StreamableHTTPClientTransport(url, { requestInit: { headers } }));
    assert.equal((await http.listTools()).tools.length, 4);
    const env = { PORTFOLIO_MEDIA_URL: url.href, PORTFOLIO_MEDIA_TOKEN: token, PORTFOLIO_MEDIA_INBOX: inbox };
    await bot.connect(new StdioClientTransport({ command: process.execPath, args: [script], env }));
    const tool = (await bot.listTools()).tools.find(tool => tool.name === "portfolio_media_upload");
    assert.ok(tool.inputSchema.required.includes("filename") && !tool.inputSchema.properties.url);
    const { projects } = await call("portfolio_projects");
    const status = JSON.parse(await runCli(env, ["--check"]));
    assert.ok(status.home && status.inbox && status.projects === projects.length);
    const read = await runCli(env, ["--call", "portfolio_media_list"], { target: "home" });
    assert.ok(JSON.parse(read).revision && !read.includes(token));
    assert.ok(projects.some(p => p.slug === "senro"));
    assert.deepEqual(Object.keys(projects[0]).sort(), ["name", "name_en", "slug"]);
    await call("portfolio_media_list", { target: "not-in-fixture" }, true);
    console.log("PASS MCP authentication, public projects, HTTP, stdio, CLI check and read.");

    const home = await list("home");
    assert.equal(publicItem(home).id, "builtin:home");
    const initialFiles = await countFiles();
    for (const filename of ["invalid.jpg", "../test.jpg", "test.mp4"]) await upload(home, { filename }, true);
    assert.equal(await countFiles(), initialFiles);
    await upload(home, { caption_en: undefined }, true);
    const draft = await upload(home, { caption_en: "Mountain portrait" });
    const photo = changed(draft);
    assert.equal(photo.publish, false);
    await file(photo.url, 404);
    assert.ok(!(await page("/api/portfolio")).includes(photo.url));
    await upload(home, { publish: true }, true);
    assert.equal(await countFiles(), initialFiles + 1);
    const live = await update(draft, { publish: true, focus: { x: 42, y: 55 }, mobile_focus: { x: 47, y: 64 } });
    await file(photo.url, 200);
    assert.equal(live.entries.filter(item => item.publish).length, 1);
    const ko = await page("/ko");
    assert.ok(ko.includes('src="' + photo.url + '"'));
    assert.ok(ko.includes("--photo-focus:42% 55%") && ko.includes("--photo-mobile-focus:47% 64%"));
    assert.ok((await page("/en")).includes('alt="Mountain portrait"'));
    const replacement = await write("add", live, { url: "https://example.invalid/home.jpg", caption: "Replacement", publish: true });
    await file(photo.url, 404);
    const undo = await update(replacement, { id: photo.id, publish: true });
    assert.equal(publicItem(undo).id, photo.id);
    const reset = await update(undo, { id: "builtin:home", publish: true });
    assert.equal(publicItem(reset).id, "builtin:home");
    assert.ok((await page("/ko")).includes("siho-mountain.png"));
    await file(photo.url, 404);
    console.log("PASS inbox restrictions, upload cleanup, private drafts, stale revisions, bilingual home, replace and restore.");

    const view = await list("senro");
    const builtin = view.entries.find(item => item.id === "builtin:lobby");
    assert.ok(builtin?.publish);
    await write("add", view, { url: "http://example.invalid/p.jpg", caption: "Insecure" }, true);
    await update(view, { id: photo.id, publish: true }, true);
    const cover = await upload(view, { publish: true, cover: true, order: 1, caption_en: "New cover" });
    const picture = changed(cover);
    assert.equal((await project(view.target)).coverUrl, picture.url);
    assert.ok((await page("/ko/projects")).includes('src="' + picture.url + '"'));
    const video = await upload(cover, { filename: "test.mp4", caption: "시연 영상", order: 0, publish: true });
    const clip = changed(video);
    assert.equal(clip.kind, "video");
    await file(clip.url, 206, { headers: { Range: "bytes=0-10" } });
    await update(video, { cover: true }, true);
    const p = await project(view.target);
    assert.equal(p.gallery.ko[0].url, clip.url);
    assert.equal(p.gallery.en[1].caption, "New cover");
    assert.ok((await page("/ko/projects/senro")).includes(clip.url));
    const swap = await write("add", video, {
      url: "https://example.invalid/new-cover.webp", caption: "Cover 2", replace_id: picture.id, publish: true,
    });
    assert.ok(changed(swap).cover && changed(swap).order === 1);
    await file(picture.url, 404);
    const linked = await write("add", swap, { url: "https://youtu.be/abcdefghijk", caption: "Tutorial", publish: true });
    assert.equal(changed(linked).kind, "youtube");
    const hide = await update(linked, { id: clip.id, publish: false });
    await file(clip.url, 404, { method: "HEAD" });
    assert.ok(!(await page("/api/portfolio")).includes(clip.url));
    const remove = await update(hide, { id: swap.id, publish: false });
    assert.ok(!(await project(view.target)).coverUrl);
    const last = await update(remove, { id: builtin.id, publish: false });
    assert.ok(!(await project(view.target)).gallery.ko.some(item => item.url === builtin.url));
    const recent = await list(view.target);
    assert.equal(recent.revision, last.revision);
    const concurrent = await Promise.all([1, 2].map(order => http.callTool({
      name: "portfolio_media_update", arguments: { target: view.target, revision: recent.revision, id: linked.id, order },
    })));
    assert.equal(concurrent.filter(reply => reply.isError).length, 1);
    console.log("PASS project covers, order, gallery, media playback, replacement, unpublishing and simultaneous edits.");

    // Existing administrator uploads stay under the DB visibility rule.
    const login = await fetch(origin + "/api/admin/auth", { method: "POST", headers: { origin, "content-type": "application/json" },
      body: JSON.stringify({ password: adminPassword }) });
    assert.equal(login.status, 200);
    const admin = { origin, cookie: login.headers.get("set-cookie").split(";")[0] };
    const endpoint = origin + "/api/admin/project-media";
    const beforeAdmin = await list(view.target);
    const form = new FormData();
    form.set("project", p.id);
    form.set("file", new Blob([await readFile(join(inbox, "test.jpg"))]), "db.jpg");
    form.set("caption", "Existing admin photo");
    form.set("caption_en", "Existing photo in English");
    form.set("public", "yes");
    const created = await fetch(endpoint, { method: "POST", headers: admin, body: form });
    assert.equal(created.status, 201);
    const { id } = await created.json();
    await update(beforeAdmin, { id: linked.id, order: 5 }, true);
    const postAdmin = await list(view.target);
    const dbItem = postAdmin.entries.find(item => item.id === "db:" + id);
    assert.ok(dbItem?.publish);
    const off = await update(postAdmin, { id: dbItem.id, publish: false });
    await file(dbItem.url, 404);
    assert.ok(!(await page("/api/portfolio")).includes(dbItem.url));
    await update(off, { publish: true, cover: true });
    await file(dbItem.url, 200);
    const disabled = await fetch(endpoint, { method: "PATCH", headers: { ...admin, "content-type": "application/json" },
      body: JSON.stringify({ project: p.id, id, visible: false }) });
    assert.equal(disabled.status, 200);
    await file(dbItem.url, 404);
    assert.ok(!(await project(view.target)).coverUrl);
    await update(await list(view.target), { id: dbItem.id, publish: true }, true);
    console.log("PASS existing administrator media, DB visibility precedence and revision changes.");
  } finally {
    await bot.close();
    await http.close();
  }
}
