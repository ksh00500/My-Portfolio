# KIM SIHO Portfolio — PostgreSQL 17 existing-DB refactor

Next.js 16 + React 19 + TypeScript, PostgreSQL-backed public pages and administrator CRUD. The portfolio now focuses on full-stack internship/job applications: selected projects, role and implementation details, work and education, skills, awards, and contact. Korean/English routes and existing DB compatibility are retained.

## Production deploy tracking

The server runs `~/services/portfolio/deploy-portfolio.sh` outside this checkout.
Its versioned source and isolated regression tests are `scripts/deploy-portfolio.sh`
and `scripts/check-deploy.py`; see [deployment setup and retry rules](db/DEPLOYMENT.md).
Deployment is skipped only when the recorded successful commit, running image/container,
Docker health and both APIs match. Pulling Git first or retrying a failed deployment
does not count as a successful deployment. The deployment default is `main`.
Reconcile the existing PostgreSQL 17 compatibility branch into `main` before
switching an existing server; do not deploy the older DB/bootstrap Compose stack.

## Local design preview (no Docker or production database)

```bash
npm ci
npm run preview
```

Open `http://127.0.0.1:3100/ko` or `/en`. This **explicit preview command** creates a disposable, in-memory PGlite database on loopback port `55439`. It ignores the existing `DATABASE_URL`, generates temporary administrator secrets, does not persist data, and displays a preview notice. Close with Ctrl+C. `PREVIEW_PORT` can override the web port. Set `PREVIEW_DB_PORT` to a free local port when running multiple previews.

The local preview starts with 19 projects and 27 skills from the repository fixture. For comparison examples, `scripts/preview-projects.mjs` supplies 41 recorded links across 17 projects and 22 skills from the public November 10, 2026 snapshot. It uses the fixture's slugs and names, adds English titles and summarizes contributions for 11 projects. The nine original links in the historical seed are unchanged. The preview covers a subset of the historical public data and does not reflect the current live database.

The preview also uses a small public selection in `scripts/preview-history.mjs` from the same November snapshot. It adds six skills, eight paraphrased evidence notes and four explicit project–experience pairs. The local preview now has 33 skills. Set `PORTFOLIO_PREVIEW=1` when running the read-only smoke check against this disposable database. The historical seed remains unchanged.

For a production-build preview, run `npm run build` followed by `npm run preview:production`. This runs the standalone server with the same temporary fixture. These preview commands are never called by Docker, `npm start`, or production startup.

## Project photos and videos

In `/admin`, open **프로젝트 → 프로젝트 사진·영상 관리**, select the project, and choose **파일 업로드** or **링크 추가**. Add a short caption and display order. Each upload accepts one JPEG, PNG, WebP, MP4 or WebM file up to 48 MiB. HTTPS links support direct image or video files and YouTube watch, short and embed URLs. A YouTube player loads only after the visitor presses play.

New items start private unless you select **저장과 동시에 상세 창에 공개**. Use **공개하기** or **숨기기** for assets managed here. Hiding a local upload blocks subsequent requests to its file URL. It cannot revoke existing downloads or change permissions at external sites. Only use links intended for public viewing. The bundled SENRO images and the Postit Meeting portfolio demo are static examples in `lib/project-media.ts`. They follow any published project uploads.

The existing `media_assets` and `asset_links` tables store metadata. Docker Compose mounts the persistent `project-media` volume at `/var/lib/portfolio/media`. Outside Docker, set `PROJECT_MEDIA_DIR` to a writable persistent directory outside the web root. It defaults to `.project-media` under the server working directory. Include the volume in backups alongside PostgreSQL. Allow multipart request overhead above the file limit at the reverse proxy.

After `npm run build`, run `npm run check:media` to test administrator uploads, HTTP MCP, the stdio adapter, CLI, private access, publication, byte ranges and hiding in a disposable local preview. It defaults to loopback ports 5341 and 55440 and uses temporary file storage.

## Portfolio media MCP

The optional [bot setup guide](docs/PORTFOLIO-MEDIA.md) covers the media-only secret, attachments and recovery. See the [Korean bot prompt](docs/GROK-PROMPT.md). Without a dedicated token the bot endpoints are disabled. The bot reads public projects and records its own uploads and display choices in the existing persistent media volume. It does not write SQL. Existing administrator uploads keep their database visibility checks.

## Presentation and content

- Self-hosted Pretendard variable font, with its OFL license under `public/fonts/`; no external font CSS requests.
- Shared Korean word wrapping covers titles, prose, roles, and metadata. Headings balance lines, paragraphs avoid short trailing lines where supported, and compact actions wrap as whole controls. Narrow screens release decorative hard breaks; long email addresses and filenames retain overflow protection.
- The opening pairs “셈을 못하는 상인” with a mountain portrait. The photo sits beside the introduction on desktop and above it on mobile. Home is a text link in the navigation. Up to four public projects appear together on desktop. On smaller screens the arrows and horizontal swipes move through the selection.
- The featured project has keyboard and touch controls for overview, role, and results. Sections without records stay hidden. Printing includes all populated panels. Only the public SENRO project with its matching service URL receives the lobby preview. The mobile image in `public/images/senro-lobby.jpg` is a static capture of the [public lobby](https://senro.site/). The wooden board, project illustrations, and award seal are original decorative graphics. They never determine project claims or skill counts.
- Search Korean or English names, descriptions, roles, and linked skills. Filters include type, status, and the presence of a service or store URL. The last filter checks for a recorded URL and does not test uptime.
- In-app project links open a dialog over the list. Closing restores focus and scroll position. Direct links open the standalone page. Link copying uses only the origin, language and encoded slug. Search and selection stay in memory until a full reload.
- The skill mind map connects the profile to projects and their explicitly recorded technologies. Each project illustration links to its case study. Selecting a skill redraws the branches around that skill, showing each project's usage note and other recorded technologies. Escape returns to the overview. Small screens use a vertical tree. Search also matches project names in Korean and English. Projects without skill records are shown separately when searched by name.
- Compare appears when at least two distinct public projects share a skill. Select a skill and, when available, change either project. The center shows other skills recorded for both projects. Select one to compare the same pair by that skill. Skills listed under each project open that skill's map. The preview includes 11 skills with two or more projects. Counts and choices on the site follow the public relations it receives.
- Select Search portfolio at `/ko#tech` to browse all public entries. `/ko?view=directory#tech` opens the index directly. The index includes projects and skills without links, work, education, awards, credentials and activities. A shared experience ID groups records from multiple tables. Only confirmed attendance and acquired credentials qualify. The search matches names, roles, categories and titles one recorded link away. Switching views keeps choices in the current document only. On mobile, open one entry at a time and use Back or Escape to return.
- Connections (`/ko#tech`) links the central project to its skills and the selected skill to every project using it. The preview opens on SENRO and React, with seven skills and four projects including SENRO. Choose a project to change the center while retaining the common skill. On wide screens, the small icons below the title also select a project and a skill together. On narrow screens the branches point down toward the same projects. The illustrated center opens the case study.
- Use the two menus to jump to any public project or skill. Records without direct project–skill links open in the portfolio index. Only explicit public links contribute to the diagram. The wheel shows up to seven skills at once. Use Tab or arrow keys, Enter to select and Escape or Back to undo up to 12 selections.
- Select a skill on the wheel, in the skill picker or beside a project to open all matching categories together. Linked also opens this view for the current skill. Each category contains only projects that use that skill. Short groups open automatically. Longer groups preview one row and show the remaining count. Choose a heading to focus on that category. Other categories fold as the names appear below the selected heading. Select the same heading to fold it, or reselect the skill to restore the automatic previews.
- Choose All to browse the catalogue by project type. Products and startups, personal work, teams and competitions, academic and capstone projects, and professional work each have a folder. Unrecognized types appear in Other. Only nonempty groups appear. A single group opens directly.
- A folder previews the selected project and linked names first. In All, a dot and count indicate direct matches within each category. Select a heading to reveal project names underneath it. The other headings stay visible. Opening another folder closes the previous one in the same transition. Names wrap to fit and long lists extend the page. Expand all shows the grouped list in place of the diagram.
- Choose a title to see its stack. Tab enters an open folder. Arrow keys, Home and End navigate headings or names. Escape closes the full list, then the inline folder, then steps back through selections. Reduced motion skips the transition.
- The project menu and gallery search accept names, categories and stacks in combination. Switch between the current skill and all projects. A unique match opens with Enter.
- The wheel takes the shortest turn, preserving clockwise order. A short highlight follows the selected path toward projects or back toward the skill. Keyboard navigation and immediate state changes also work with reduced motion.
- In Project summary, use the project menu or arrows to change the featured project. Its skills are shown in groups of seven and the related projects in groups of three. Choose a skill beside another project to follow that connection. Back restores the previous project, skill, group of matches and keyboard focus. The tab keeps up to 12 of these steps. Choosing a project or skill directly starts a new trail.
- Select a project name in the list or the project details link to open the case study. The Demo label identifies interactive examples. Postit Meeting has a vote, SetStop has a three-second timer and MUNGSIL has a checklist. Each appears in the corresponding detail dialog and on its full page. Choices stay on the screen, reset on leaving and never call the original services.
- `/en#tech` has the same controls. The existing `?view=orbit` and `?view=lines` entries and unknown views open Connections. The mind map (`?view=mind`) remains available. If there are no links, the portfolio index opens instead. In Connections, More (…) opens Project summary, the abacus, usage chart and list. Print uses the text skill list.
- The abacus, usage map, and full list remain available. Skills without project links are still searchable. Only the usage map scales circle area by the number of distinct linked projects. A zero count describes the available links only.
- Explicit `technology_evidence` links connect skills to work, education, awards, activities and acquired credentials. The detail panel separates practice, learning, attendance and credentials; skills with only non-project evidence appear in their own group. The same event is deduplicated through experience/project references. These records do not increase the bubble's project count. No keywords or related-project stacks are automatically converted into experience.
- Bubble diameters are now 45–47% of the initial map at the same chart width. Desktop names use native 13px HTML text, independent of circle scaling. A ResizeObserver adapts seeded organic packing to the available width; circle and label shapes are tested separately, and the result is vertically cropped to remove empty space. There is no regular-grid fallback.
- The awards section uses one abacus seal and a chronological list. Entries with an explicit project reference link back to the matching case study.
- Confirmed participation only in the public experience page. Unconfirmed program records remain in the database and administrator; they are not presented as achievements.
- Email is configured through `contact.email` in `lib/site-content.ts`. The user-provided default is `ksh@keyda.site`; the exact previous Gmail address is replaced at read time without modifying DB rows.
- The PDF button opens the browser print dialog. Print styles remove navigation and decorative covers. It does not claim that a separate PDF has already been generated.
- `resolveSiteContent()` replaces exact retired template phrases at read time while preserving custom text and database rows. No migration or seed runs as part of this change.
- Missing contributions and results are not invented. Populate project roles, technical decisions, outcomes, and supporting materials using actual records.

> **Preservation rules:** Existing `portfolio-postgres` (PostgreSQL 17), the `portfolio` database and its records are never reset. The historical fixture has 19 projects/27 technologies; verified live maintenance on 2026-10-22 preserved 19 projects/41 project links and added 6 technologies/8 evidence rows. This version does **not** create any Postgres service, run schema.sql, bootstrap, seed or migration during deployment.

## Backup before agent DB maintenance

Every agent-executed DB change requires a fresh, verified backup **before** writing. Configure the ignored local `.env`, install PostgreSQL 17+ client tools, then run `npm run db:snapshot -- before operation-slug`. This read-only command creates a full local recovery archive, a public portfolio JSON export and a verification manifest in ignored `.backups/`. It does not modify portfolio rows or automatically upload data to Obsidian.

The agent must review and mirror the public JSON/manifest into a new timestamped Basic Memory note in project `my-portfolio`, read it back, perform the scoped transaction, and record a new after-snapshot and change log. No credentials, private rows or raw dumps go to Obsidian/Git. Failed backups or failed pre-change memory storage block writes. The administrator UI does not automatically implement this maintenance workflow. See [the complete workflow](db/BACKUP_WORKFLOW.md) and `AGENTS.md`.

Run `npm run check:snapshot` for disposable-memory-DB tests of export privacy and backup preflight. Archive readability/hash verification is separate from a real restore test in an isolated DB.

When the user authenticates an SSH agent, `npm run db:snapshot:ssh -- before operation-slug` uses SSH plus the existing container's `pg_dump`, `pg_restore` and `psql`, without reading DB connection secrets. The default SSH alias is `ksh@kshserver`; `PORTFOLIO_SSH_TARGET` can override it. Both transports export the archive and JSON from the same PostgreSQL snapshot and require reviewed Obsidian mirroring/read-back before any mutation.

The additive `db/technology-evidence.sql` defines the optional evidence table. It was manually applied to the live DB on 2026-10-22 in a backed-up, validated transaction; never run it automatically or reapply it. Public projection fails closed for private, ambiguous, unknown-attendance and unearned-credential references. An older DB without this table still returns an empty evidence list. See `db/TECHNOLOGY_EVIDENCE.md`.

## Deployment on existing Ubuntu host

Prerequisites: existing running `portfolio-postgres` container accessible on external Docker network `portfolio-net`; existing `keyda-tunnel` running in host network mode. `docker network inspect portfolio-net` and `docker ps` may be used to inspect. Do not remove volumes or containers.

```bash
# From a newly cloned/refactored working directory
test -f .env || cp .env.example .env
# Edit .env using an editor. Do not print credentials in terminal logs.
# Set DATABASE_URL with URL-encoded password, ADMIN_PASSWORD and SESSION_SECRET (>=32 chars).
# Example format: postgresql://portfolio_admin:<URL_ENCODED_PASSWORD>@portfolio-postgres:5432/portfolio

# Non-destructive validation of the project source
npm run check:static

# Optional READ-ONLY DB introspection; run only where PostgreSQL can be reached
# (node_modules / pg must have been installed by npm install first)
npm install
npm run db:verify

# Build and run ONLY the web container, bound to host loopback
# Existing database container and volume are not touched.
docker compose config --quiet
docker compose up -d --build web

docker compose ps
docker compose logs --tail=80 web
npm run check:smoke
```

Do **not** use `docker compose down -v`, `docker volume rm`, `DROP`, `TRUNCATE` or initialization scripts. `down` without `-v` will only stop Compose-managed web container, but avoid it if other services share Compose files. `docker compose up -d --build web` targets the web service only.

Existing Cloudflare Tunnel service URL: **`http://127.0.0.1:3001`**, since `keyda-tunnel` uses `network_mode: host`. Public target: `https://ksh.keyda.site/ko`. Do not change the tunnel destination to the container hostname in this topology.

## Application routes

| Path | Purpose |
|---|---|
| `/ko`, `/en` | Bilingual home |
| `/ko/projects`, `/en/projects` | Project archive |
| `/ko/projects/senro` | SENRO case study |
| `/ko/experience`, `/ko/recognition` | Experience and honors |
| `/admin` | Cookie-authenticated content administrator |
| `/api/health`, `/api/portfolio`, `/api/projects`, `/api/technologies`, `/api/experience`, `/api/recognition` | Public read-only APIs |
| `/api/admin/resources` | Authenticated list of tables actually available in DB |
| `/api/admin/schema` | Authenticated read-only table/column inspection |

Public pages use `is_public = true`, and project source links are exposed only when `source_code_visibility='public'`. Relations use exactly the columns `project_id`, `technology_id`, `usage_note`, `is_primary` — no unverified `confirmed` markers or made-up weights. Circle size is computed from project link counts.

The admin uses server-side entity allowlists with writable columns discovered from live `information_schema.columns` (generated, system and sensitive fields excluded) and validates required columns based on the live schema. PostgreSQL applies FK, unique, enum and CHECK constraints. If `site_content` is unavailable, the administrator hides that resource and the public site uses Korean/English defaults in `lib/site-content.ts` without inserting rows.

### Security

- Keep `.env` off Git. Never commit a populated config or database dump.
- `/admin` and `/api/admin/*` require authentication; POST/PUT/DELETE also verify request origin. Session cookies are HttpOnly, SameSite=Strict and Secure behind HTTPS forwarding.
- Recommended **Cloudflare Access** application policy: protect BOTH `/admin*` **and** `/api/admin/*` with your identity policy. Configure externally in Cloudflare before public administrative use.
- Admin APIs return generic DB errors; logs include SQLSTATE and constraint name but never credentials, query parameters or request bodies.
- `ksh.keyda.site` is reachable over Cloudflare Tunnel; local Docker port only listens on `127.0.0.1:3001`.

### Tests & DB read-only verification

```bash
npm run check:static      # source schema contract / dangerous compose pattern / source baseline
npm run check:content     # retired copy, custom copy, locale fallback regression checks
npm run check:connections # stack/project pairs, ring order, grouping and search through 1001 projects
npm run check:directory   # public index, search, source filtering, direct links and preview totals
npm run check:evidence    # evidence privacy, event deduplication, FK/check/unique constraints
npm run check:snapshot    # public backup export and fail-closed preflight
npm run data:check        # checks historical imported JSON, not the production database
npm run typecheck         # TypeScript check (requires installed packages)
npm run build             # Next.js production build (requires installed packages)
npm run db:verify         # SELECT-only information_schema and row counts (requires DB connectivity)
npm run check:smoke       # GET-only API and page checks (requires running server)
```

No CRUD test is run against the production database. Use a separate disposable test database to perform insert/update/delete tests. Do not assume the historical seed data equals the live DB. See `db/SCHEMA_COMPATIBILITY.md` for reported schema differences and verification limitations.

### Source code structure

- `lib/repository.ts` — public data read, optional table handling, privacy filtering, bilingual copy fallback
- `lib/schema-introspection.ts` — read-only DB catalog inspection and safe error metadata
- `lib/admin-data.ts` / `lib/admin-resources.ts` — schema-aware admin CRUD, PK/FK handling
- `app/api/*` — public read APIs and protected administrator APIs
- `components/TechAtlas.tsx`, `components/ProjectMindMap.tsx` and `components/ProjectComparison.tsx` — interactive project and skill branches, side-by-side comparison, abacus, usage map, and list
- `components/SkillJourneys.tsx`, `components/ProjectLab.tsx` and `lib/tech-atlas.ts` — project and skill navigation, interactive examples and graph queries
- `docker-compose.yml` — existing external `portfolio-net`, web-only deploy
- `scripts/verify-existing-db.mjs` — PostgreSQL read-only verification

### Status and limitations

At refactor time the real PostgreSQL schema dump `001_portfolio_schema.sql` and remote DB connection were not provided inside this execution environment, so physical DB validation, full Next.js typecheck/build, real API smoke tests and Cloudflare live verification are **not claimed as completed**. Application performs run-time live column inspection for safety, but deployments should run `db:verify` and smoke checks in the host environment before promoting to production.

The historical `db/schema.sql` is a **reference from the initial prototype**. Never run it against the existing production database. An optional future `site_content` migration could enable editing bilingual strings in DB, but is not required for the current site and must be reviewed separately before any manual application.
