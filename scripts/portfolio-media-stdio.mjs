#!/usr/bin/env node
// Node 22+, no npm install on the bot. Only JSON-RPC goes to stdout.
import { open, realpath, lstat, stat } from "node:fs/promises";
import { basename, dirname, join, isAbsolute } from "node:path";
import { createInterface } from "node:readline";

const token = process.env.PORTFOLIO_MEDIA_TOKEN;
const inbox = process.env.PORTFOLIO_MEDIA_INBOX;
const url = new URL(process.env.PORTFOLIO_MEDIA_URL || "about:blank");
if ((url.protocol !== "https:" && !(url.protocol === "http:" && url.hostname === "127.0.0.1")) ||
    url.pathname !== "/api/mcp/portfolio-media" || url.username || url.password || url.search || url.hash ||
    !/^[A-Za-z0-9_-]{43,128}$/.test(token || "") || (inbox && !isAbsolute(inbox))) {
  throw new Error("Check PORTFOLIO_MEDIA_URL, PORTFOLIO_MEDIA_TOKEN and the absolute PORTFOLIO_MEDIA_INBOX.");
}

const uploadTool = "portfolio_media_upload";
const limit = 48 * 1024 * 1024;
const headers = { Authorization: "Bearer " + token };
const failed = text => ({ isError: true, content: [{ type: "text", text }] });
const success = value => ({ content: [{ type: "text", text: JSON.stringify(value) }] });

async function attachment(name) {
  if (!inbox || typeof name !== "string" || !name || name.length > 240 || basename(name) !== name ||
      /[\/\\:\x00-\x1F]/.test(name) || name.startsWith(".") || !/\.(jpe?g|png|webp|mp4|webm)$/i.test(name)) return;
  const root = await realpath(inbox);
  const file = join(root, name);
  const info = await lstat(file);
  if (!info.isFile() || info.nlink !== 1 || info.size <= 0 || info.size > limit ||
      dirname(await realpath(file)) !== root) return;
  // Only open a regular attachment in the dedicated directory. Check the
  // handle still refers to that file before reading anything.
  const handle = await open(file, "r");
  try {
    const check = await handle.stat();
    // Windows lstat may return dev=0 while fstat returns the volume serial.
    const hasDevice = process.platform !== "win32" || info.dev !== 0;
    if ((hasDevice && check.dev !== info.dev) || check.ino !== info.ino || check.size !== info.size ||
        !check.isFile() || check.nlink !== 1 || dirname(await realpath(file)) !== root) return;
    const bytes = await handle.readFile();
    if (bytes.length === info.size) return new Blob([bytes]);
  } finally {
    await handle.close();
  }
}

async function upload({ filename, ...metadata }) {
  const file = await attachment(filename).catch(() => undefined);
  if (!file) return failed("전용 첨부함의 일반 파일명과 크기를 확인하세요. 하위 경로·링크는 사용할 수 없습니다.");
  const form = new FormData();
  form.append("metadata", JSON.stringify(metadata));
  form.append("file", file, filename);
  const response = await fetch(url.href + "/upload", {
    method: "POST", headers, body: form, redirect: "error", signal: AbortSignal.timeout(120000),
  });
  const result = await response.json();
  return response.ok ? success(result) : failed(result.error || "업로드를 완료하지 못했습니다.");
}

function addLocalTool(tools) {
  const add = tools.find(tool => tool.name === "portfolio_media_add");
  if (!add || !inbox) return;
  const schema = structuredClone(add.inputSchema);
  delete schema.properties.url;
  schema.properties.filename = { type: "string", description: "전용 첨부함의 파일명만 입력. 경로 제외." };
  schema.required = schema.required.map(field => field === "url" ? "filename" : field);
  tools.push({
    name: uploadTool, inputSchema: schema,
    description: "사용자가 보낸 JPG·PNG·WebP·MP4·WebM 파일 한 개를 포트폴리오에 업로드합니다. 최대 48 MiB. 기본 비공개.",
  });
}

let version;
async function handle(request) {
  const { id, method, params } = request;
  if (method === "tools/call" && params?.name === uploadTool) {
    if (id === undefined) return;
    return { jsonrpc: "2.0", id, result: await upload(params.arguments ?? {}) };
  }
  const response = await fetch(url, {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(30000),
    headers: {
      ...headers, "Content-Type": "application/json", Accept: "application/json, text/event-stream",
      ...(version && { "MCP-Protocol-Version": version }),
    },
    body: JSON.stringify(request),
  });
  if (!response.ok) throw new Error("HTTP " + response.status);
  if (id === undefined) return;
  const message = await response.json();
  if (method === "initialize") version = message.result?.protocolVersion;
  if (method === "tools/list" && message.result?.tools) addLocalTool(message.result.tools);
  return message;
}

// Hosts without native MCP can invoke exactly one tool using JSON on stdin.
// --check runs a real read-only handshake without printing media or secrets.
async function cli(mode, tool) {
  let nextId = 0;
  async function rpc(method, params) {
    const reply = await handle({ jsonrpc: "2.0", id: ++nextId, method, params });
    if (!reply.result) throw new Error("MCP");
    return reply.result;
  }
  await rpc("initialize", { protocolVersion: "2025-11-25", capabilities: {},
    clientInfo: { name: "portfolio-media-cli", version: "1.0.0" } });
  await handle({ jsonrpc: "2.0", method: "notifications/initialized" });
  const tools = (await rpc("tools/list", {})).tools.map(t => t.name);
  if (mode === "--check") {
    const names = await rpc("tools/call", { name: "portfolio_projects", arguments: {} });
    const home = await rpc("tools/call", { name: "portfolio_media_list", arguments: { target: "home" } });
    if (names.isError || home.isError) throw new Error("read failed");
    if (inbox && !(await stat(inbox)).isDirectory()) throw new Error("inbox");
    console.log(JSON.stringify({ tools, projects: JSON.parse(names.content[0].text).projects.length,
      home: JSON.parse(home.content[0].text).entries.some(item => item.publish), inbox: !!inbox }));
    return;
  }
  if (mode !== "--call" || !tools.includes(tool)) throw new Error("Usage");
  let input = "";
  for await (const chunk of process.stdin.setEncoding("utf8")) {
    input += chunk;
    if (input.length > 65536) throw new Error("Too large");
  }
  const result = await rpc("tools/call", { name: tool, arguments: JSON.parse(input || "{}") });
  console.log(result.content[0].text);
  if (result.isError) process.exitCode = 1;
}

if (process.argv[2]) {
  try { await cli(process.argv[2], process.argv[3]); }
  catch (error) {
    const status = /^HTTP \d{3}$/.test(error.message) ? " (" + error.message + ")" : "";
    console.error("미디어 연동 확인 실패" + status + ". 연결 설정, 첨부함, 호출 인자를 확인하세요.");
    process.exitCode = 1;
  }
} else {
  const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
  for await (const line of lines) await receive(line);
}

async function receive(line) {
  if (!line.trim()) return;
  let request;
  try {
    request = JSON.parse(line);
    const reply = await handle(request);
    if (reply) console.log(JSON.stringify(reply));
  } catch (err) {
    if (request && request.id === undefined) return;
    const status = /^HTTP \d{3}$/.test(err.message) ? " (" + err.message + ")" : "";
    console.log(JSON.stringify({ jsonrpc: "2.0", id: request?.id ?? null, error: {
      code: request ? -32000 : -32700, message: "미디어 연결 실패" + status + ". 설정과 최신 목록을 확인하세요.",
    } }));
  }
}
