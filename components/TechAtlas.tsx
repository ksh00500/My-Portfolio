"use client";

import Link from "next/link";
import { ProjectArtwork } from "./ProjectArtwork";
import { useId, useMemo, useRef } from "react";
import { ArrowRight } from "@/components/ArrowRight";
import { useTabState } from "@/components/PortfolioNavState";
import { TechBubbleMap } from "@/components/TechBubbleMap";
import { TechEvidencePanel } from "@/components/TechEvidencePanel";
import { buildTechAtlas } from "@/lib/tech-atlas";
import { technologyContextCounts } from "@/lib/technology-evidence";
import { categoryLabel, projectName, statusLabel } from "@/lib/presentation";
import { projectSummary } from "@/lib/types";
import type { Locale, Technology, Relation, Project, TechnologyContext } from "@/lib/types";

type Selection = { kind: "tech" | "project"; id: string } | null;
const EMPTY_CONTEXTS: TechnologyContext[] = [];
const VIEWS = {
  quick: ["빠른 선택", "Quick picks"],
  map: ["사용 빈도 지도", "Usage map"],
  list: ["목록", "List"],
} as const;
const STATUSES = {
  usable: ["활용 중", "In use"],
  learning: ["학습 중", "Learning"],
  planned: ["학습 예정", "Planned"],
  unknown: ["상태 미등록", "Not recorded"],
} as const;

function ProjectLink({ project, lang }: { project: Project; lang: Locale }) {
  return (
    <Link
      className="tech-project-link"
      href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}
      data-project-origin="tech"
      aria-haspopup="dialog"
      scroll={false}
    >
      <ProjectArtwork slug={project.slug} />
      <span>{projectName(project, lang)}</span>
      <ArrowRight />
    </Link>
  );
}

export function TechAtlas({
  techs,
  relations,
  projects,
  lang,
  contexts = EMPTY_CONTEXTS,
}: {
  techs: Technology[];
  relations: Relation[];
  projects: Project[];
  lang: Locale;
  contexts?: TechnologyContext[];
}) {
  const ko = lang === "ko";
  const locale = ko ? 0 : 1;
  const id = useId();
  const detail = useRef<HTMLElement>(null);
  const choices = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const model = useMemo(
    () => buildTechAtlas(
      techs.filter((t) => t.is_public !== false),
      projects.filter((p) => p.is_public !== false),
      relations,
    ),
    [techs, projects, relations],
  );

  const [selection, setSelection] = useTabState<Selection>("tech-selection", null);
  const [view, setView] = useTabState("tech-view", "quick");
  const [expanded, setExpanded] = useTabState("tech-expanded", false);
  const [filtersOpen, setFiltersOpen] = useTabState("tech-filters-open", false);
  const [query, setQuery] = useTabState("tech-query", "");
  const [proficiency, setProficiency] = useTabState("tech-proficiency", "all");
  const [category, setCategory] = useTabState("tech-category", "all");

  // Counts and the map scale always refer to the complete, deduplicated public graph.
  const counts = useMemo(
    () => Object.fromEntries(model.techs.map((t) => [t.id, model.byTech.get(t.id)?.length ?? 0])),
    [model],
  );
  const contextCounts = useMemo(() => technologyContextCounts(contexts), [contexts]);
  const activeCategory = model.categories.includes(category) ? category : "all";
  const term = query.trim().toLowerCase();
  const filtered = !!term || proficiency !== "all" || activeCategory !== "all";
  const matches = useMemo(
    () => model.techs.filter((t) =>
      (proficiency === "all" || (t.proficiency ?? "unknown") === proficiency) &&
      (activeCategory === "all" || t.category === activeCategory) &&
      [t.name, t.category, categoryLabel(t.category, "ko"), categoryLabel(t.category, "en")]
        .some((value) => value.toLowerCase().includes(term)),
    ),
    [model, proficiency, activeCategory, term],
  );
  const ranked = [...matches].sort((a, b) => counts[b.id] - counts[a.id]);
  const linked = ranked.filter((t) => counts[t.id] > 0);
  const canExpand = !filtered && linked.length > 0 && linked.length < ranked.length;
  const selectedProject = selection?.kind === "project"
    ? model.projects.find((p) => p.id === selection.id)
    : undefined;
  const selectedTech = selectedProject
    ? undefined
    : (selection?.kind === "tech" && matches.find((t) => t.id === selection.id)) ||
      matches.find((t) => t.name.toLowerCase() === term) ||
      linked.find((t) => t.name === "Socket.IO") ||
      ranked[0];
  const showAll = !canExpand || expanded || Boolean(selectedTech && !counts[selectedTech.id]);
  const linkedProjects = selectedTech
    ? model.byTech.get(selectedTech.id) ?? []
    : [];
  const linkedIds = new Set(selectedProject
    ? model.byProject.get(selectedProject.id)?.map((link) => link.technologyId)
    : []);
  const stack = (projectId: string) =>
    model.techs.filter((t) => model.byProject.get(projectId)?.some((link) => link.technologyId === t.id));
  const peers = new Set(linkedProjects.flatMap(({ projectId }) => stack(projectId).map((t) => t.id)));
  const selectedContexts = contexts.filter((row) => row.technologyId === selectedTech?.id);
  const description = selectedTech && (
    (ko ? selectedTech.description_ko : selectedTech.description_en) || selectedTech.description
  );
  const status = (t: Technology) => (STATUSES[t.proficiency ?? "unknown"] ?? STATUSES.unknown)[locale];

  function focusChoice(firstNew = false) {
    requestAnimationFrame(() => {
      const button = choices.current?.querySelector<HTMLButtonElement>(
        firstNew ? '[data-projects="0"]' : '[data-skill][aria-pressed="true"]',
      ) ?? choices.current?.querySelector<HTMLButtonElement>("[data-skill]");
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    });
  }

  function revealDetail() {
    requestAnimationFrame(() => {
      // Keyboard users can open the project with the next Tab, even on long lists.
      const panel = detail.current;
      if (!panel) return;
      panel.focus({ preventScroll: true });
      const { top } = panel.getBoundingClientRect();
      if (top < 76 || top + 190 > window.innerHeight) {
        panel.scrollIntoView({ block: "start" });
      }
    });
  }

  function selectTech(t: Technology) {
    setSelection({ kind: "tech", id: t.id });
    if (!counts[t.id]) setExpanded(true);
    revealDetail();
  }

  function clearFilters() {
    setQuery("");
    setCategory("all");
    setProficiency("all");
  }

  function skillButton(t: Technology, list = false) {
    return (
      <button
        key={t.id}
        type="button"
        data-skill={t.id}
        data-projects={counts[t.id]}
        data-linked={linkedIds.has(t.id) || undefined}
        aria-controls={`${id}-detail`}
        aria-pressed={selectedTech?.id === t.id}
        onClick={() => selectTech(t)}
      >
        <span>{t.name}</span>
        {list && <span>{status(t)}</span>}
        <small>{counts[t.id]}</small>
      </button>
    );
  }

  if (!model.techs.length) {
    return <p className="tech-hint">{ko ? "아직 공개된 기술이 없습니다." : "No skills published yet."}</p>;
  }

  return (
    <div className="tech-atlas">
      <div className="tech-browser">
        <div className="tech-toolbar">
          <div role="group" aria-label={ko ? "기술 보기 방식" : "Skill view"}>
            {Object.entries(VIEWS).map(([value, labels]) => (
              <button key={value} type="button" aria-pressed={view === value} onClick={() => setView(value)}>
                {labels[locale]}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="tech-search-toggle"
            aria-label={ko ? "검색·필터" : "Search and filters"}
            aria-controls={`${id}-filters`}
            aria-expanded={filtersOpen}
            data-active={filtered || undefined}
            onClick={() => {
              setFiltersOpen(!filtersOpen);
              if (!filtersOpen) requestAnimationFrame(() => search.current?.focus());
            }}
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <circle cx="10.5" cy="10.5" r="7.5" />
              <path d="m16 16 5 5" />
            </svg>
            <span>{ko ? "검색·필터" : "Search and filters"}</span>
          </button>
        </div>
        <div id={`${id}-filters`} className="tech-filters" hidden={!filtersOpen}>
          <input
            ref={search}
            type="search"
            autoComplete="off"
            aria-label={ko ? "기술 찾기" : "Find a skill"}
            placeholder={ko ? "기술명 또는 분야 검색" : "Search skills or categories"}
            value={query}
            onChange={(e) => { setQuery(e.target.value); setSelection(null); }}
          />
          <select
            aria-label={ko ? "활용 상태" : "Skill status"}
            value={proficiency}
            onChange={(e) => { setProficiency(e.target.value); setSelection(null); }}
          >
            <option value="all">{ko ? "모든 상태" : "Any status"}</option>
            {Object.entries(STATUSES).map(([value, labels]) => (
              <option value={value} key={value}>{labels[locale]}</option>
            ))}
          </select>
          <select
            aria-label={ko ? "기술 분야" : "Skill category"}
            value={activeCategory}
            onChange={(e) => { setCategory(e.target.value); setSelection(null); }}
          >
            <option value="all">{ko ? "모든 분야" : "All categories"}</option>
            {model.categories.map((name) => (
              <option key={name} value={name}>{categoryLabel(name, lang)}</option>
            ))}
          </select>
        </div>
        {filtered && (
          <div className="tech-filter-summary">
            <span role="status">
              {matches.length
                ? ko ? `전체 ${model.techs.length}개 중 ${matches.length}개` : `${matches.length} of ${model.techs.length} skills`
                : ko ? "조건에 맞는 기술이 없습니다." : "No matching skills."}
            </span>
            <button type="button" onClick={() => {
              clearFilters();
              setFiltersOpen(true);
              requestAnimationFrame(() => search.current?.focus());
            }}>
              {ko ? "필터 초기화" : "Clear filters"}
            </button>
          </div>
        )}
        <div ref={choices} id={`${id}-choices`} role="group" aria-label={ko ? "기술 선택" : "Select skill"}>
          {view === "quick" && (
            <div className="tech-picks">
              {(showAll ? ranked : linked).map((t) => skillButton(t))}
              {canExpand && (
                <button
                  type="button"
                  className="tech-expand"
                  aria-expanded={showAll}
                  aria-controls={`${id}-choices`}
                  onClick={() => {
                    setExpanded(!showAll);
                    if (showAll && selectedTech && !counts[selectedTech.id]) setSelection(null);
                    focusChoice(!showAll);
                  }}
                >
                  {showAll
                    ? ko ? "프로젝트가 연결된 기술만 보기" : "Show linked skills only"
                    : ko ? `기술 ${ranked.length}개 모두 보기` : `Show all ${ranked.length} skills`}
                </button>
              )}
            </div>
          )}
          {view === "map" && (
            <TechBubbleMap
              technologies={matches}
              categories={model.categories}
              counts={counts}
              contextCounts={contextCounts}
              maximum={Math.max(1, ...Object.values(counts))}
              selectedId={selectedTech?.id}
              projectSelected={Boolean(selectedProject)}
              linkedIds={linkedIds}
              peers={peers}
              detailId={`${id}-detail`}
              lang={lang}
              onSelect={selectTech}
            />
          )}
          {view === "list" && model.categories.map((name) => {
            const nodes = matches.filter((t) => t.category === name);
            return nodes.length > 0 && (
              <section key={name} className="tech-family">
                <h3>{categoryLabel(name, lang)}</h3>
                <div className="tech-rows">{nodes.map((t) => skillButton(t, true))}</div>
              </section>
            );
          })}
        </div>
        {model.projects.length > 0 && (
          <select
            className="tech-by-project"
            aria-controls={`${id}-detail`}
            aria-label={ko ? "프로젝트별 기술 보기" : "Find skills by project"}
            value={selectedProject?.id ?? ""}
            onChange={(e) => {
              clearFilters();
              setSelection(e.target.value ? { kind: "project", id: e.target.value } : null);
            }}
          >
            <option value="">{ko ? "프로젝트별 기술 보기" : "Find skills by project"}</option>
            {model.projects.map((p) => (
              <option key={p.id} value={p.id}>{projectName(p, lang)}</option>
            ))}
          </select>
        )}
        {selectedProject && (
          <button
            type="button"
            className="tech-reselect"
            aria-controls={`${id}-detail`}
            onClick={revealDetail}
          >
            {ko ? "선택한 프로젝트의 기술 보기" : "View skills for this project"}
          </button>
        )}
      </div>

      <aside
        id={`${id}-detail`}
        className="tech-detail"
        aria-label={ko ? "프로젝트와 기술 이력" : "Projects and technology records"}
        tabIndex={-1}
        ref={detail}
        hidden={!selectedTech && !selectedProject}
      >
        {selectedTech && (
          <>
            <div role="status">
              <div className="tech-current">
                <h3>{selectedTech.name}</h3>
                <span>{categoryLabel(selectedTech.category, lang)} · {status(selectedTech)}</span>
              </div>
              <p>
                {linkedProjects.length
                  ? ko ? `연결된 프로젝트 ${linkedProjects.length}개` : `${linkedProjects.length} linked project${linkedProjects.length === 1 ? "" : "s"}`
                  : ko ? "아직 연결된 프로젝트가 없습니다." : "No projects linked yet."}
              </p>
            </div>
            {description && <p className="tech-description">{description}</p>}
            {model.projects.map((project) => {
              const link = linkedProjects.find((entry) => entry.projectId === project.id);
              if (!link) return null;
              const others = stack(project.id).filter((t) => t.id !== selectedTech.id);
              return (
                <div className="tech-project" key={project.id}>
                  <ProjectLink project={project} lang={lang} />
                  {link.note && <p>{link.note}</p>}
                  {others.length > 0 && (
                    <p>{ko ? "함께 쓴 기술 " : "Also used "}{others.map((t) => t.name).join(", ")}</p>
                  )}
                </div>
              );
            })}
            <TechEvidencePanel contexts={selectedContexts} lang={lang} />
          </>
        )}
        {selectedProject && (
          <>
            <div role="status">
              <h3><ProjectLink project={selectedProject} lang={lang} /></h3>
              <p>{statusLabel(selectedProject.status, lang)}</p>
              <p>{projectSummary(selectedProject, lang)}</p>
            </div>
            {linkedIds.size ? (
              <div className="tech-picks">
                {stack(selectedProject.id).map((t) => (
                  <button key={t.id} type="button" onClick={() => selectTech(t)}>{t.name}</button>
                ))}
              </div>
            ) : (
              <p>{ko ? "아직 연결된 기술이 없습니다." : "No skills linked yet."}</p>
            )}
          </>
        )}
        <button type="button" className="tech-reselect" onClick={() => focusChoice()}>
          {ko ? "기술 다시 선택" : "Back to skills"}
        </button>
      </aside>

      <dl className="tech-print">
        {model.categories.map((name) => (
          <div key={name}>
            <dt>{categoryLabel(name, lang)}</dt>
            <dd>{model.techs
              .filter((t) => t.category === name)
              .map((t) => `${t.name} (${counts[t.id]})`)
              .join(", ")}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
