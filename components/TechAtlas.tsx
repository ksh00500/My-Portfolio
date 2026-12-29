"use client";

import Link from "next/link";
import { ProjectLink } from "./SkillProject";
import { StackConnections } from "./StackConnections";
import { PortfolioDirectory, DirectoryIcon } from "./PortfolioDirectory";
import { buildDirectory, type HistoryRow } from "@/lib/portfolio-directory";
import { ProjectMindMap } from "./ProjectMindMap";
import { ProjectComparison } from "./ProjectComparison";
import { ProjectOrbit, type OrbitChoice } from "./SkillJourneys";
import { useId, useMemo, useRef } from "react";
import { SkillBead } from "./SkillBead";
import { useTabState } from "@/components/PortfolioNavState";
import { TechBubbleMap } from "@/components/TechBubbleMap";
import { TechEvidencePanel } from "@/components/TechEvidencePanel";
import { buildTechAtlas, compareProjects, projectOrbit, skillExamples, skillRows, type ComparisonChoice } from "@/lib/tech-atlas";
import { technologyContextCounts } from "@/lib/technology-evidence";
import { categoryLabel, projectName, statusLabel } from "@/lib/presentation";
import type { Locale, Technology, Relation, Project, TechnologyContext } from "@/lib/types";

type Selection = { kind: "tech"; id: string; projectId?: string } | { kind: "project"; id: string } | null;
const EMPTY_HISTORY: HistoryRow[] = [];
const EMPTY_CONTEXTS: TechnologyContext[] = [];
const VIEWS = {
  orbit: ["스택 연결도", "Connections"],
  index: ["프로젝트 요약", "Project summary"],
  mind: ["마인드맵", "Mind map"],
  compare: ["프로젝트 비교", "Compare"],
  quick: ["주판", "Abacus"],
  map: ["사용 빈도", "Usage"],
  list: ["전체 목록", "All skills"],
} as const;
const SECONDARY = ["quick", "map", "list"] as const;
const STATUSES = {
  usable: ["활용 중", "In use"],
  learning: ["학습 중", "Learning"],
  planned: ["학습 예정", "Planned"],
  unknown: ["상태 미등록", "Not recorded"],
} as const;

export function TechAtlas({
  title,
  introduction,
  initialView,
  name,
  techs,
  relations,
  projects,
  lang,
  contexts = EMPTY_CONTEXTS,
  history = EMPTY_HISTORY,
}: {
  title: string;
  introduction: string;
  initialView?: string;
  name: string;
  techs: Technology[];
  relations: Relation[];
  projects: Project[];
  lang: Locale;
  contexts?: TechnologyContext[];
  history?: HistoryRow[];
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

  const directory = useMemo(() => buildDirectory(model, history, contexts, lang), [model, history, contexts, lang]);
  const [selection, setSelection] = useTabState<Selection>("tech-selection", null);
  const launch = useRef<HTMLButtonElement>(null);
  const [requestedView, setView] = useTabState("tech-view", initialView && (initialView === "directory" || Object.hasOwn(VIEWS, initialView)) ? initialView : "orbit");
  const [pair, setPair] = useTabState<ComparisonChoice>("project-comparison", {});
  const comparison = useMemo(() => compareProjects(model, pair), [model, pair]);
  const available = (key: string) => {
    if (key === "compare") return !!comparison;
    if (key === "orbit" || key === "index") return !!model.links.length;
    return true;
  };
  const view = !model.techs.length || !available(requestedView) ? "directory" : requestedView;
  const searching = view === "directory";
  const mind = view === "mind";
  const comparing = view === "compare";
  const [orbitChoice, selectOrbit] = useTabState<OrbitChoice>("orbit", {});
  const diagram = view === "orbit";
  const orbit = useMemo(() => diagram || view === "index" ? projectOrbit(model, orbitChoice.project, orbitChoice.skill, !diagram) : null,
    [model, orbitChoice, view, diagram]);
  const story = !!orbit || searching;
  const browsing = !story && !comparing;
  const secondary = SECONDARY.some((key) => key === view);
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
  const results = useMemo(
    () => {
      const projectHits = new Set(term ? model.projects.filter((project) =>
        [project.name, project.name_en].some((name) => name?.toLowerCase().includes(term)),
      ).map((project) => project.id) : []);
      const direct = new Set(model.techs.filter((t) =>
        [t.name, t.category, categoryLabel(t.category, "ko"), categoryLabel(t.category, "en")]
          .some((value) => value.toLowerCase().includes(term)),
      ).map((t) => t.id));
      const matches = model.techs.filter((t) =>
        (proficiency === "all" || (t.proficiency ?? "unknown") === proficiency) &&
        (activeCategory === "all" || t.category === activeCategory) &&
        (direct.has(t.id) || model.byTech.get(t.id)?.some((link) => projectHits.has(link.projectId))),
      );
      return { matches, direct, projectHits };
    },
    [model, proficiency, activeCategory, term],
  );
  const { matches } = results;
  const unlinkedProjects = mind && proficiency === "all" && activeCategory === "all" && !selection
    ? model.projects.filter((p) => results.projectHits.has(p.id) && !model.byProject.get(p.id)?.length)
    : [];
  const ranked = [...matches].sort((a, b) => counts[b.id] - counts[a.id]);
  const linked = ranked.filter((t) => counts[t.id] > 0);
  const highlights = filtered || !linked.length ? ranked : linked;
  const preview = highlights.slice(0, 9);
  const selectedProject = selection?.kind === "project"
    ? model.projects.find((p) => p.id === selection.id)
    : undefined;
  const selectedTech = selectedProject
    ? undefined
    : (selection?.kind === "tech" && matches.find((t) => t.id === selection.id)) ||
      matches.find((t) => t.name.toLowerCase() === term) ||
      preview.find((t) => t.name === "Socket.IO" && counts[t.id]) ||
      ranked[0];
  const { options: projectOptions, index: projectIndex, active, peers, note } = skillExamples(
    model, selectedTech?.id, selection?.kind === "tech" ? selection.projectId : undefined,
  );
  const linkedIds = new Set(selectedProject
    ? model.byProject.get(selectedProject.id)?.map((link) => link.technologyId)
    : []);
  const example = selectedProject ?? active;
  const stack = example ? model.byProject.get(example.id) : undefined;
  const companions = model.techs.filter((t) =>
    t.id !== selectedTech?.id && stack?.some((link) => link.technologyId === t.id),
  );
  const showAll = expanded || !!(selectedTech && !preview.includes(selectedTech));
  const rows = skillRows(showAll ? ranked : preview);
  const selectedContexts = contexts.filter((row) => row.technologyId === selectedTech?.id);
  const description = selectedTech && (
    (ko ? selectedTech.description_ko : selectedTech.description_en) || selectedTech.description
  );
  const status = (t: Technology) => (STATUSES[t.proficiency ?? "unknown"] ?? STATUSES.unknown)[locale];

  function focusChoice(firstNew = false) {
    requestAnimationFrame(() => {
      const button = choices.current?.querySelector<HTMLButtonElement>(
        firstNew ? '[data-skill]:not([data-featured])' : '[data-skill][aria-pressed="true"]',
      ) ?? choices.current?.querySelector<HTMLButtonElement>("[data-skill]");
      button?.focus({ preventScroll: true });
      button?.scrollIntoView({ block: "nearest" });
    });
  }

  function revealDetail() {
    requestAnimationFrame(() => {
      const panel = detail.current;
      if (!panel) return;
      panel.focus({ preventScroll: true });
      const { top, height } = panel.getBoundingClientRect();
      if (top < 72 || top + Math.min(height, 315) > window.innerHeight) {
        panel.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  }

  function selectTech(t: Technology, fromProject = false) {
    if (fromProject && filtered) clearFilters();
    setSelection({ kind: "tech", id: t.id, projectId: fromProject ? example?.id : undefined });
    if (!counts[t.id]) setExpanded(true);
    revealDetail();
  }

  function turnProject(by: number) {
    if (!selectedTech || !projectOptions.length) return;
    const index = (projectIndex + by + projectOptions.length) % projectOptions.length;
    setSelection({ kind: "tech", id: selectedTech.id, projectId: projectOptions[index].id });
  }

  function clearFilters() {
    setQuery("");
    setCategory("all");
    setProficiency("all");
  }

  function showComparison(tech?: Technology, left?: string, right?: string) {
    if (comparing) return;
    if (tech && counts[tech.id] >= 2) {
      const from = left ?? (selection?.kind === "tech" ? selection.projectId : undefined);
      const same = comparison?.skill.id === tech.id;
      if (right || !same || (from && from !== comparison.left.project.id && from !== comparison.right.project.id)) {
        setPair({ skill: tech.id, left: from, right });
      }
    }
    setView("compare");
    requestAnimationFrame(() => {
      const tab = choices.current?.closest(".tech-browser")?.querySelector<HTMLButtonElement>('[data-mode="compare"]');
      tab?.focus({ preventScroll: true });
      tab?.scrollIntoView({ block: left ? "start" : "nearest", behavior: "instant" });
    });
  }

  function openConnections(project?: string, skill?: string) {
    selectOrbit({ project, skill });
    setView("orbit");
    requestAnimationFrame(() => {
      const area = choices.current?.querySelector<HTMLElement>(".stack-graph");
      area?.focus({ preventScroll: true });
      area?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  function revealOnMap(tech: Technology) {
    clearFilters();
    setSelection({ kind: "tech", id: tech.id });
    setView("mind");
    requestAnimationFrame(() => {
      const map = choices.current?.querySelector<HTMLElement>(".mind-map");
      map?.focus({ preventScroll: true });
      map?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  function skillButton(t: Technology) {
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
        <span>{status(t)}</span>
        <small>{counts[t.id]}</small>
      </button>
    );
  }

  const guide = introduction || (story ? "" : comparison
    ? ko ? "기술을 따라 프로젝트를 탐색하고, 같은 기술로 무엇을 만들었는지 비교해 보세요."
      : "Explore the projects behind each skill and compare what I built with it."
    : ko ? "프로젝트를 열어 작업 내용을 보거나, 기술을 골라 어디에 썼는지 살펴보세요."
      : "Open a project for details, or choose a skill to see where it was used.");
  const header = (
    <div className="section-heading">
      <div>
        {!story && <span className="eyebrow">04 / {ko ? "기술" : "Technical skills"}</span>}
        <h2 id="skills-title">{searching ? ko ? "전체 탐색" : "Portfolio index" : title}</h2>
      </div>
      {guide && <p>{guide}</p>}
    </div>
  );
  if (!directory.entries.size) return <>{header}<p className="tech-hint">
    {ko ? "아직 공개된 기술이 없습니다." : "No skills published yet."}
  </p></>;

  return (
    <>{header}
    <div className="tech-atlas" data-view={view} data-story={story || undefined}>
      <div className="tech-browser">
        <div className="tech-toolbar" hidden={!model.techs.length}>
          <div role="group" aria-label={ko ? "기술 보기 방식" : "Skill view"}>
            {Object.entries(VIEWS).filter(([value]) => value !== "index" && available(value)).map(([value, labels]) => (
              <button key={value} data-mode={value} type="button" aria-label={labels[locale]} aria-pressed={view === value} onClick={() => {
                if (value === "compare") {
                  if (orbit?.others.length) showComparison(orbit.skill, orbit.project.id, orbit.others[0].id);
                  else showComparison(!orbit && selection?.kind === "tech" ? selectedTech : undefined);
                  return;
                }
                if (value === "mind") setSelection(null);
                setView(value);
              }}>
                <span>{labels[locale]}</span>
                <span className="view-short" aria-hidden="true">{({
                  mind: ko ? "마인드맵" : "Map", compare: ko ? "비교" : "Compare",
                  orbit: ko ? "연결도" : "Stacks",
                  quick: ko ? "주판" : "Beads", map: ko ? "빈도" : "Use", list: ko ? "목록" : "List",
                }[value])}</span>
              </button>
            ))}
            <label className="view-picker" data-active={secondary || view === "index" || undefined}>
              {story && <span className="more-label" aria-hidden="true">{view === "index" ? VIEWS.index[locale] : ko ? "더보기" : "More"}</span>}
              <svg width="22" height="16" viewBox="0 0 22 16" fill="currentColor" aria-hidden="true">
                <circle cx="3" cy="8" r="2"/><circle cx="11" cy="8" r="2"/><circle cx="19" cy="8" r="2"/>
              </svg>
              <select aria-label={story ? ko ? "더보기" : "More" : ko ? "다른 보기" : "Other views"} value={secondary || view === "index" ? view : ""}
                onChange={(e) => setView(e.target.value)}>
                <option value="" disabled>{ko ? "다른 보기" : "Other views"}</option>
                {available("index") && <option value="index">{VIEWS.index[locale]}</option>}
                {!searching && <option value="directory">{ko ? "전체 탐색" : "Portfolio index"}</option>}
                {SECONDARY.map((key) => <option key={key} value={key}>{VIEWS[key][locale]}</option>)}
              </select>
            </label>
          </div>
          {diagram && <button type="button" ref={launch} className="graph-search"
            aria-label={ko ? "전체 탐색" : "Search portfolio"} onClick={() => {
              setView("directory");
              requestAnimationFrame(() => choices.current?.querySelector<HTMLInputElement>(".dir-search input")?.focus());
            }}>
            <DirectoryIcon name="search" />
            <span>{ko ? "전체 탐색" : "Search"}</span>
          </button>}
          <button
            hidden={!browsing}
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
        <div id={`${id}-filters`} className="tech-filters" hidden={!filtersOpen || !browsing}>
          <input
            ref={search}
            type="search"
            autoComplete="off"
            aria-label={ko ? "기술 찾기" : "Find a skill"}
            placeholder={ko ? "기술, 분야, 프로젝트 검색" : "Skill, category, or project"}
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
        {filtered && browsing && (
          <div className="tech-filter-summary">
            <span role="status">
              {matches.length
                ? ko ? `전체 ${model.techs.length}개 중 ${matches.length}개` : `${matches.length} of ${model.techs.length} skills`
                : unlinkedProjects.length ? ko ? "프로젝트 검색 결과" : "Matching projects"
                : ko ? "조건에 맞는 기술이 없습니다." : "No matching skills."}
            </span>
            <button type="button" onClick={() => {
              clearFilters();
              if (mind) setSelection(null);
              setFiltersOpen(true);
              requestAnimationFrame(() => search.current?.focus());
            }}>
              {ko ? "필터 초기화" : "Clear filters"}
            </button>
          </div>
        )}
        {secondary && <span className="chosen-view">{VIEWS[view as keyof typeof VIEWS][locale]}</span>}
        <div ref={choices} id={`${id}-choices`} role="group" aria-label={searching ? ko ? "전체 탐색" : "Portfolio index" : ko ? "기술 선택" : "Select skill"}>
          {story && <PortfolioDirectory directory={directory} model={model} lang={lang} open={searching}
            diagram={diagram}
            onOpen={() => setView("directory")} onClose={model.links.length ? () => {
              setView("orbit");
              requestAnimationFrame(() => launch.current?.focus());
            } : undefined}
            onConnect={entry => entry.group === "project" ? openConnections(entry.id) : openConnections(undefined, entry.id)}
            onMap={revealOnMap}>
            {show => {
              if (!orbit) return null;
              const props = {
                data: orbit, choose: selectOrbit, choice: orbitChoice, lang, showRecord: show,
                records: history.filter(row => row.projects.includes(orbit.project.id))
                  .map(row => directory.entries.get(row.key)!),
              };
              return diagram
                ? <StackConnections {...props} atlas={model} directory={directory} />
                : <ProjectOrbit {...props} onMap={revealOnMap} />;
            }}
          </PortfolioDirectory>}
          {comparing && comparison && (
            <ProjectComparison
              data={comparison}
              lang={lang}
              onChange={setPair}
              onExplore={revealOnMap}
            />
          )}
          {mind && matches.length > 0 && (
            <ProjectMindMap
              atlas={model}
              name={name}
              lang={lang}
              matches={matches}
              search={results}
              filtered={filtered}
              focus={selection?.kind === "tech" ? selectedTech : undefined}
              contexts={selectedContexts}
              onCompare={showComparison}
              onChoose={(tech, fromBranch, projectId) => {
                if (fromBranch && filtered) clearFilters();
                setSelection(tech ? { kind: "tech", id: tech.id, projectId } : null);
              }}
              onBrowse={() => { setView("list"); focusChoice(); }}
            />
          )}
          {unlinkedProjects.length > 0 && (
            <div className="mind-unlinked">
              <p>{ko ? "아직 기술이 등록되지 않은 프로젝트" : "Projects with no linked skills yet"}</p>
              {unlinkedProjects.map((project) => (
                <Link key={project.id} href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}
                  data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
                  {projectName(project, lang)} ↗
                </Link>
              ))}
            </div>
          )}
          {view === "quick" && rows.length > 0 && (
            <div className="skill-instrument">
              {rows.map((row, i) => (
                <div className="skill-rod" key={i}>
                  {row.map((t) => (
                    <SkillBead
                      key={t.id}
                      tech={t}
                      lang={lang}
                      featured={preview.includes(t)}
                      controls={`${id}-detail`}
                      count={counts[t.id]}
                      active={selectedTech?.id === t.id}
                      related={selectedProject ? linkedIds.has(t.id) : peers.has(t.id)}
                      onChoose={selectTech}
                    />
                  ))}
                </div>
              ))}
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
                <div className="tech-rows">{nodes.map((t) => skillButton(t))}</div>
              </section>
            );
          })}
        </div>
        <div className="skill-actions" hidden={mind || !browsing}>
          {view === "quick" && ranked.length > preview.length && (
            <button
              type="button"
              className="tech-expand"
              aria-expanded={showAll}
              aria-controls={`${id}-choices`}
              onClick={() => {
                setExpanded(!showAll);
                if (showAll && selectedTech && !preview.includes(selectedTech)) setSelection(null);
                focusChoice(!showAll);
              }}
            >
              {showAll
                ? ko ? "주요 기술만 보기" : "Show highlights"
                : ko ? `기술 ${ranked.length}개 모두 보기` : `Show all ${ranked.length} skills`}
              <svg width="17" height="17" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d={showAll ? "m4 13 6-6 6 6" : "m4 7 6 6 6-6"} />
              </svg>
            </button>
          )}
          {model.projects.length > 0 && (
            <select
              className="tech-by-project"
              aria-controls={`${id}-detail`}
              aria-label={ko ? "프로젝트별 기술 보기" : "Find skills by project"}
              value={selectedProject?.id ?? ""}
              onChange={(e) => {
                clearFilters();
                if (e.target.value) revealDetail();
                setSelection(e.target.value ? { kind: "project", id: e.target.value } : null);
              }}
            >
              <option value="">{ko ? "프로젝트별 보기" : "By project"}</option>
              {model.projects.map((p) => (
                <option key={p.id} value={p.id}>{projectName(p, lang)}</option>
              ))}
            </select>
          )}
        </div>
      </div>
      {!mind && browsing && <aside
        id={`${id}-detail`}
        className="tech-detail"
        aria-label={ko ? "프로젝트와 기술 이력" : "Projects and technology records"}
        tabIndex={-1}
        ref={detail}
        hidden={!selectedTech && !selectedProject}
      >
        <div className="skill-heading" role="status" aria-atomic="true">
          {selectedTech && (
            <>
              <div className="tech-current">
                <h3>{selectedTech.name}</h3>
                <span>{categoryLabel(selectedTech.category, lang)} · {status(selectedTech)}</span>
              </div>
              {description && <p className="tech-description">{description}</p>}
            </>
          )}
          {selectedProject && (
            <div className="tech-current">
              <h3>{ko ? "프로젝트별 기술" : "Project stack"}</h3>
              <span>{statusLabel(selectedProject.status, lang)}</span>
            </div>
          )}
          {projectOptions.length > 1 && (
            <span className="skill-announcement">{example && projectName(example, lang)}</span>
          )}
        </div>
        {selectedTech && (
          <div className="skill-count">
            <span>{projectOptions.length
              ? ko ? `연결된 프로젝트 ${projectOptions.length}개` : `${projectOptions.length} linked project${projectOptions.length === 1 ? "" : "s"}`
              : ko ? "아직 연결된 프로젝트가 없습니다." : "No projects linked yet."}</span>
            {projectOptions.length > 1 && (
              <div className="skill-turn">
                <button type="button" aria-label={ko ? "이전 연결 프로젝트" : "Previous linked project"} onClick={() => turnProject(-1)}>‹</button>
                <span>{projectIndex + 1} / {projectOptions.length}</span>
                <button type="button" aria-label={ko ? "다음 연결 프로젝트" : "Next linked project"} onClick={() => turnProject(1)}>›</button>
              </div>
            )}
          </div>
        )}
        {example && <ProjectLink project={example} lang={lang} note={note} />}
        {companions.length > 0 ? (
          <div className="skill-companions">
            <span>{selectedProject
              ? ko ? "사용 기술" : "Skills used"
              : ko ? "함께 쓴 기술" : "Also used"}</span>
            {companions.map((t) => (
              <button key={t.id} type="button" onClick={() => selectTech(t, true)}
                aria-controls={`${id}-detail`}>
                {t.name}
              </button>
            ))}
          </div>
        ) : selectedProject && <p className="tech-description">{ko ? "아직 연결된 기술이 없습니다." : "No skills linked yet."}</p>}
        <TechEvidencePanel contexts={selectedContexts} lang={lang} />
        <button type="button" className="tech-reselect" onClick={() => focusChoice()}>
          {ko ? "기술 다시 선택" : "Back to skills"}
        </button>
      </aside>}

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
    </>
  );
}
