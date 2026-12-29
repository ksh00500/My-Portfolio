"use client";
import Link from "next/link";
import { useMemo, useRef, type ReactNode } from "react";
import { projectSummary, type Project, type Locale } from "@/lib/types";
import { bySelection, categoryLabel, projectName, statusLabel } from "@/lib/presentation";
import { projectRole } from "./ProjectCard";
import { ProjectArtwork } from "./ProjectArtwork";
import { useTabState } from "./PortfolioNavState";

const defaults = { search: "", status: "", type: "", sort: "featured", expanded: false, live: false };
const normalize = (value: string) => value.trim().normalize("NFC").toLowerCase();

function Pick({ label, value, change, children }: {
  label: string;
  value: string;
  change: (value: string) => void;
  children: ReactNode;
}) {
  return (
    <label className="project-pick">
      <select aria-label={label} value={value} onChange={(e) => change(e.target.value)}>
        {children}
      </select>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg>
    </label>
  );
}

export function ArchiveFilters({
  projects, lang, skillsByProject, limit,
}: {
  projects: Project[];
  lang: Locale;
  skillsByProject: Record<string, string[]>;
  limit?: number;
}) {
  const ko = lang === "ko";
  const input = useRef<HTMLInputElement>(null);
  const firstAdded = useRef<HTMLAnchorElement>(null);
  const more = useRef<HTMLButtonElement>(null);
  const [filters, setFilters] = useTabState("archive", defaults);
  const {search, status, type, sort, expanded, live} = filters;
  const types = Array.from(new Set(projects.map((p) => p.project_type))).filter(Boolean);
  const statuses = Array.from(new Set(projects.map((p) => p.status))).filter(Boolean);
  const index = useMemo(() => projects.map((p) => ({
    project: p,
    text: normalize([
      p.name, p.name_en, p.summary, p.summary_ko, p.summary_en,
      p.description, p.description_ko, p.description_en, p.team_label, p.organization, p.tech_stack_summary, p.result_summary,
      projectRole(p, "ko"), projectRole(p, "en"),
      categoryLabel(p.project_type, "ko"), categoryLabel(p.project_type, "en"),
      ...(skillsByProject[p.id] ?? []),
    ].filter(Boolean).join(" ")),
  })), [projects, skillsByProject]);

  const query = normalize(search);
  const filtered = index
    .filter(({project, text}) =>
      (!live || !!(project.live_url || project.store_url)) &&
      (!status || status === project.status) &&
      (!type || type === project.project_type) && text.includes(query))
    .map(({project}) => project)
    .sort((a, b) => {
      if (sort === "name") return projectName(a, lang).localeCompare(projectName(b, lang), lang);
      if (sort === "featured") return bySelection(a, b);
      const startA = a.started_at || a.started_month;
      const startB = b.started_at || b.started_month;
      if (!startA || !startB) return Number(!startA) - Number(!startB);
      return sort === "oldest" ? startA.localeCompare(startB) : startB.localeCompare(startA);
    });

  const dirty = live || !!search || !!status || !!type || sort !== defaults.sort;
  const results = limit && !expanded ? filtered.slice(0, limit) : filtered;
  const set = (field: "search" | "status" | "type" | "sort", value: string) =>
    setFilters((prev) => ({ ...prev, [field]: value }));

  function toggleResults() {
    setFilters((prev) => ({ ...prev, expanded: !prev.expanded }));
    requestAnimationFrame(() => {
      const next = expanded ? more.current : firstAdded.current;
      next?.focus({ preventScroll: true });
      next?.scrollIntoView({ block: "center", behavior: "instant" });
    });
  }

  return (
    <div className="project-browser">
      <div className="project-filters" role="search" aria-label={ko ? "프로젝트" : "Projects"}>
        <label className="project-search">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="10.5" cy="10.5" r="7.5" /><path d="m16 16 5 5" />
          </svg>
          <input
            ref={input}
            type="search"
            autoComplete="off"
            maxLength={100}
            aria-label={ko ? "프로젝트 검색" : "Search projects"}
            value={search}
            onChange={(event) => set("search", event.target.value)}
            placeholder={ko ? "이름, 역할, 기술로 검색" : "Search by name, role or skill"}
          />
        </label>
        <div className="project-selects">
          <Pick label={ko ? "상태" : "Status"} value={status} change={(v) => set("status", v)}>
            <option value="">{ko ? "모든 상태" : "Any status"}</option>
            {statuses.map((s) => <option key={s} value={s}>{statusLabel(s, lang)}</option>)}
          </Pick>
          <Pick label={ko ? "유형" : "Type"} value={type} change={(v) => set("type", v)}>
            <option value="">{ko ? "모든 유형" : "Any type"}</option>
            {types.map((t) => <option key={t} value={t}>{categoryLabel(t, lang)}</option>)}
          </Pick>
          <Pick label={ko ? "정렬" : "Sort"} value={sort} change={(v) => set("sort", v)}>
            <option value="featured">{ko ? "추천순" : "Featured"}</option>
            <option value="latest">{ko ? "최신순" : "Newest"}</option>
            <option value="oldest">{ko ? "오래된순" : "Oldest"}</option>
            <option value="name">{ko ? "이름순" : "Name"}</option>
          </Pick>
        </div>
      </div>
      <div className="project-result">
        {projects.some((p) => p.live_url || p.store_url) && (
          <label className="live-filter">
            <input type="checkbox" checked={live}
              onChange={() => setFilters((prev) => ({ ...prev, live: !prev.live }))} />
            {ko ? "서비스 링크 있는 작품만" : "With a live or store link"}
          </label>
        )}
        <span role="status" aria-atomic="true">
          {ko
            ? `전체 ${projects.length}개 중 ${filtered.length}개`
            : `${filtered.length} of ${projects.length} projects`}
        </span>
        {dirty && (
          <button type="button" onClick={() => { setFilters(defaults); input.current?.focus(); }}>
            {ko ? "조건 초기화" : "Reset filters"}
          </button>
        )}
      </div>
      <div id="project-results">
        {results.map((p, i) => (
          <Link
            key={p.id}
            ref={i === limit ? firstAdded : undefined}
            className="project-result-link"
            href={`/${lang}/projects/${encodeURIComponent(p.slug)}`}
            scroll={false}
            aria-haspopup="dialog"
            data-project-origin="projects"
          >
            <ProjectArtwork slug={p.slug} coverUrl={p.coverUrl} />
            <small>{p.is_featured && <span className="archive-pick">{ko ? "대표작" : "Featured"}{p.featured_order ? " 0" + p.featured_order : ""}</span>}{categoryLabel(p.project_type, lang)}</small>
            <strong>{projectName(p, lang)}</strong>
            <span className="project-summary">
              {projectSummary(p, lang)}
              {(p.team_size || skillsByProject[p.id]?.length > 0) && (
                <em>{[p.team_size === 1 ? (ko ? "개인" : "Solo") : p.team_size ? (ko ? p.team_size + "인 팀" : "Team of " + p.team_size) : null, ...(skillsByProject[p.id] || []).slice(0, 3)].filter(Boolean).join(" · ")}</em>
              )}
            </span>
            <span className="project-status">{statusLabel(p.status, lang)}</span>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M5 19 19 5M5 5h14v14" />
            </svg>
          </Link>
        ))}
        {filtered.length === 0 && (
          <p className="project-no-results">
            {ko
              ? "검색 결과가 없어요. 검색어를 바꾸거나 조건을 초기화해 보세요."
              : "No matching projects. Try another search or reset the filters."}
          </p>
        )}
      </div>
      {limit && filtered.length > limit && (
        <button
          type="button"
          ref={more}
          className="project-more"
          aria-expanded={expanded}
          aria-controls="project-results"
          onClick={toggleResults}
        >
          {expanded
            ? ko ? "목록 접기" : "Show less"
            : ko ? `나머지 ${filtered.length - limit}개 보기` : `Show ${filtered.length - limit} more`}
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 9 7 7 7-7" /></svg>
        </button>
      )}
    </div>
  );
}
