/** Explicit, disposable local preview. It never uses the user's DATABASE_URL. */
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { createRequire } from "node:module";
import { cpSync, existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { createPreviewData } from "./preview-data.mjs";

const require = createRequire(import.meta.url);
const testMedia = process.argv.includes("--check-media");
const dbPort = Number(process.env.PREVIEW_DB_PORT || (testMedia ? 55440 : 55439));
if (!Number.isInteger(dbPort) || dbPort < 1024 || dbPort > 65535)
  throw new Error("Set PREVIEW_DB_PORT to an integer between 1024 and 65535.");
const database = await PGlite.create();
await createPreviewData(database);
const server = new PGLiteSocketServer({
  db: database,
  host: "127.0.0.1",
  port: dbPort,
  maxConnections: 20,
});
await server.start();
const port = process.env.PREVIEW_PORT || (testMedia ? "5341" : "3100");
if (!/^\d{4,5}$/.test(port) || +port < 1024 || +port > 65535)
  throw new Error("Set PREVIEW_PORT to an integer between 1024 and 65535.");
const scratch = resolve(tmpdir());
const media = mkdtempSync(join(scratch, "portfolio-preview-"));
const env = {
  ...process.env,
  DATABASE_URL: `postgresql://postgres:postgres@127.0.0.1:${dbPort}/postgres`,
  PORTFOLIO_PREVIEW: "1",
  PROJECT_MEDIA_DIR: media,
  PORTFOLIO_MEDIA_TOKEN: testMedia ? randomBytes(32).toString("hex") : "",
  NEXT_TELEMETRY_DISABLED: "1",
  ADMIN_PASSWORD: randomBytes(24).toString("hex"),
  SESSION_SECRET: randomBytes(48).toString("hex"),
};
const production = process.argv.includes("--production");
const standalone = new URL("../.next/standalone/server.js", import.meta.url);
if (production) {
  if (!existsSync(standalone))
    throw new Error("Run npm run build before preview:production.");
  cpSync(
    new URL("../public", import.meta.url),
    new URL("../.next/standalone/public", import.meta.url),
    { recursive: true },
  );
  cpSync(
    new URL("../.next/static", import.meta.url),
    new URL("../.next/standalone/.next/static", import.meta.url),
    { recursive: true },
  );
}
const child = spawn(
  process.execPath,
  [
    ...(production
      ? [fileURLToPath(standalone)]
      : [
          require.resolve("next/dist/bin/next"),
          "dev",
          "--hostname",
          "127.0.0.1",
          "--port",
          port,
        ]),
  ],
  { stdio: "inherit", env: { ...env, HOSTNAME: "127.0.0.1", PORT: port } },
);
console.log(
  `Local preview: http://127.0.0.1:${port}/ko (historical fixture, NOT the production database)`,
);
let closing = false;
async function close(code = 0) {
  if (closing) return;
  closing = true;
  child.kill();
  await server.stop();
  await database.close();
  if (dirname(resolve(media)) === scratch && media.startsWith(join(scratch, "portfolio-preview-")))
    rmSync(media, { recursive: true, force: true, maxRetries: 3 });
  process.exit(code);
}
process.on("SIGINT", () => void close());
process.on("SIGTERM", () => void close());
child.on("exit", (code) => void close(code || (testMedia ? 1 : 0)));
if (testMedia) {
  try {
    const { checkProjectMedia } = await import("./check-project-media.mjs");
    await checkProjectMedia(port, env.ADMIN_PASSWORD);
    const { checkPortfolioMcp } = await import("./check-portfolio-mcp.mjs");
    await checkPortfolioMcp(port, env.PORTFOLIO_MEDIA_TOKEN, media, env.ADMIN_PASSWORD);
    await close();
  } catch (err) {
    console.error(err.message);
    await close(1);
  }
}
