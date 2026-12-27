"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ArrowRight } from "./ArrowRight";
import { SkillGlass } from "./SkillBead";
import { ProjectCover, ProjectLink } from "./SkillProject";
import { TechEvidencePanel } from "./TechEvidencePanel";
import { useTabState } from "./PortfolioNavState";
import { categoryLabel, projectName } from "@/lib/presentation";
import { mindBranches, type buildTechAtlas } from "@/lib/tech-atlas";
import type { Locale, Technology, TechnologyContext } from "@/lib/types";

type Branch = ReturnType<typeof mindBranches>[number];
type Atlas = ReturnType<typeof buildTechAtlas>;

// Give the opening branches a stable editorial order. These slugs can only
// reorder already-linked work. They never create a relationship.
const opening = [
  ["senro"], ["postit-meeting"], ["mungsil"], ["murim-roguelike", "martial-roguelike"],
  ["ysu-cloud-mlops"], ["nrc-ddss", "nrctech-ddss"],
];

function sortBranches(atlas: Atlas, branches: Branch[]) {
  function rank({ project }: Branch) {
    const index = opening.findIndex((group) => group.includes(project.slug));
    return index < 0 ? opening.length : index;
  }
  return branches.map((branch) => {
    const records = atlas.byProject.get(branch.project.id) ?? [];
    const primary = new Set(records.filter((l) => l.primary).map((l) => l.technologyId));
    const priority = (skill: Technology) =>
      (primary.has(skill.id) ? 2 : 0) + (skill.name === "Socket.IO" ? 1 : 0);
    return { ...branch, skills: [...branch.skills].sort((a, b) => priority(b) - priority(a)) };
  }).sort((a, b) => rank(a) - rank(b));
}
type Point = { x: number; y: number };

// Bend away from the hub and enter each thumbnail horizontally.
// On narrow screens the same paths share a vertical trunk.
function curve(from: Point, to: Point, trunk: boolean) {
  const { x, y } = from;
  const dx = to.x - x;
  const dy = to.y - y;
  if (trunk) {
    const r = Math.max(0, Math.min(25, dx / 2, dy / 2));
    return `M${x} ${y} V${to.y - r} Q${x} ${to.y} ${x + r} ${to.y} H${to.x}`;
  }
  return `M${x} ${y} C${x + dx * .49} ${y + dy * .16} ${x + dx * .48} ${to.y} ${to.x} ${to.y}`;
}

// Buttons and links own the layout. Measure their artwork, never the text below it.
function Connections({ branches, lit }: { branches: Branch[]; lit: Set<string> }) {
  const ref = useRef<SVGSVGElement>(null);
  useLayoutEffect(() => {
    const svg = ref.current!;
    const field = svg.parentElement!;
    const hub = field.querySelector<HTMLElement>(".mind-core")!;
    const targets = Array.from(field.querySelectorAll<HTMLElement>(".mind-branch")).map((branch, i) => ({
      paths: svg.children[i].querySelectorAll("path"),
      cover: branch.querySelector<HTMLElement>(".skill-cover")!,
      beads: Array.from(branch.querySelectorAll<HTMLElement>(".mind-leaves .skill-glass")),
    }));
    function draw() {
      const bounds = svg.getBoundingClientRect();
      if (!bounds.width) return;
      const vertical = getComputedStyle(field).getPropertyValue("--vertical").trim() === "1";
      function center(element: HTMLElement) {
        const rect = element.getBoundingClientRect();
        return { x: rect.left - bounds.left + rect.width / 2, y: rect.top - bounds.top + rect.height / 2 };
      }
      const origin = center(hub);
      for (const { paths, cover, beads } of targets) {
        const project = center(cover);
        paths[0].setAttribute("d", curve(origin, project, vertical));
        beads.forEach((bead, i) => {
          const tip = center(bead);
          // Branch at the edge of each cover so that lines clear the caption.
          const bend = vertical && field.hasAttribute("data-focus");
          const offset = bend ? -cover.offsetWidth / 2 - 13 :
            Math.sign(tip.x - project.x) * (cover.offsetWidth / 2 - 4);
          const start = { x: project.x + offset, y: project.y };
          paths[i + 1].setAttribute("d", curve(start, tip, bend));
        });
      }
    }
    draw();
    if (!window.ResizeObserver) {
      window.addEventListener("resize", draw);
      return () => window.removeEventListener("resize", draw);
    }
    const observer = new ResizeObserver(draw);
    observer.observe(field);
    observer.observe(hub);
    targets.forEach(({ cover, beads }) => {
      observer.observe(cover);
      beads.forEach((bead) => observer.observe(bead));
    });
    return () => observer.disconnect();
  }, [branches]);
  return (
    <svg ref={ref} className="mind-lines" aria-hidden="true" focusable="false">
      {branches.map(({ project, skills }, i) => (
        <g key={project.id} data-ink={i} data-hot={lit.has(project.id) || undefined}>
          <path pathLength="1" />
          {skills.map((t) => <path pathLength="1" key={t.id} />)}
        </g>
      ))}
    </svg>
  );
}

function AbacusMark() {
  return (
    <svg viewBox="0 0 48 48" fill="none" aria-hidden="true">
      <path d="M8 4v40M24 4v40M40 4v40" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
      <rect x="2.5" y="10" width="11" height="17" rx="5.5" fill="currentColor" />
      <rect x="18.5" y="21" width="11" height="18" rx="5.5" fill="#ffc673" />
      <rect x="34.5" y="8" width="11" height="16" rx="5.5" fill="currentColor" />
    </svg>
  );
}

export function ProjectMindMap({
  atlas, name, lang, matches, search, filtered, focus, contexts, onChoose, onBrowse, onCompare,
}: {
  atlas: Atlas;
  name: string;
  lang: Locale;
  matches: Technology[];
  search: { direct: Set<string>; projectHits: Set<string> };
  filtered: boolean;
  focus?: Technology;
  contexts: TechnologyContext[];
  onChoose: (tech: Technology | null, fromBranch?: boolean, projectId?: string) => void;
  onBrowse: () => void;
  onCompare: (skill: Technology) => void;
}) {
  const ko = lang === "ko";
  const chartId = useId();
  const chart = useRef<HTMLDivElement>(null);
  const last = useRef<{ id: string; project?: string } | null>(null);
  const [hot, setHot] = useState<string | null>(null);
  const [trace, setTrace] = useState<string | null>(null);
  const [overview, setOverview] = useTabState("mind-overview", 0);
  const [page, setPage] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [openBranch, setOpenBranch] = useState<string | null>(null);
  const all = useMemo(() => {
    const branches = mindBranches(atlas, matches, focus?.id, search);
    return focus ? branches : sortBranches(atlas, branches);
  }, [atlas, matches, focus, search]);
  const size = focus ? 3 : 6;
  const pages = Math.ceil(all.length / size);
  const current = Math.max(0, Math.min(pages - 1, focus ? page : overview));
  const shown = useMemo(() => all.slice(current * size, (current + 1) * size), [all, size, current]);
  const more = shown.some((b) => b.skills.length > 3);
  const branches = useMemo(() => expanded || !more ? shown :
    shown.map((b) => b.project.id === openBranch ? b : { ...b, skills: b.skills.slice(0, 3) }),
    [expanded, more, shown, openBranch]);
  const lit = new Set(branches.filter((b) =>
    b.project.id === hot || b.skills.some((s) => s.id === trace),
  ).map((b) => b.project.id));
  function highlight(id: string, target: EventTarget) {
    const el = (target as Element).closest<HTMLElement>("a,button");
    setHot(el ? id : null);
    setTrace(el?.dataset.skill || null);
  }
  function resetHighlight() {
    setHot(null);
    setTrace(null);
  }
  const unlinked = filtered || !all.length ? matches.filter((t) => !atlas.byTech.get(t.id)?.length) : [];
  const totalSkills = new Set(all.flatMap((b) => b.skills.map((t) => t.id))).size;

  function focusMap(restore: boolean) {
    requestAnimationFrame(() => {
      const container = chart.current;
      if (!container) return;
      const previous = restore && last.current
        ? Array.from(container.querySelectorAll<HTMLElement>("[data-skill]")).find((el) =>
          el.dataset.skill === last.current?.id && el.dataset.from === last.current?.project)
        : null;
      const target = previous || container;
      target.focus({ preventScroll: true });
      const box = target.getBoundingClientRect();
      if (box.top < 75 || box.top + Math.min(480, box.height) > window.innerHeight)
        target.scrollIntoView({ block: previous ? "center" : "start", behavior: "instant" });
    });
  }

  function choose(tech: Technology | null, project?: string) {
    if (tech && !focus) last.current = { id: tech.id, project };
    resetHighlight();
    setPage(0);
    onChoose(tech, !!focus && !!tech, project);
    focusMap(!tech);
  }

  function turn(delta: number) {
    (focus ? setPage : setOverview)((current + pages + delta) % pages);
    resetHighlight();
    setOpenBranch(null);
    focusMap(false);
  }

  const projectCount = `${all.length} project${all.length === 1 ? "" : "s"}`;
  const label = focus
    ? ko ? `${focus.name} 사용 프로젝트 ${all.length}개` : `${projectCount} using ${focus.name}`
    : !all.length ? ko ? "프로젝트 연결 미등록" : "No linked project yet"
    : ko ? `프로젝트 ${all.length}개와 기술 ${totalSkills}개의 연결`
    : `${projectCount} and ${totalSkills} skill${totalSkills === 1 ? "" : "s"}`;
  return (
    <div
      id={chartId}
      ref={chart}
      className="mind-map"
      role="group"
      aria-label={label}
      tabIndex={-1}
      onKeyDown={(event) => {
        if (focus && event.key === "Escape") {
          event.preventDefault();
          choose(null);
        }
      }}
    >
      <span className="skill-announcement" role="status">{label}</span>
      {focus && (
        <div className="mind-back">
          <button type="button" onClick={() => choose(null)}>
            <ArrowRight />{ko ? "전체 지도로" : "Back to map"}
          </button>
          {all.length > 1 && <button type="button" className="mind-compare" onClick={() => onCompare(focus)}>
            {ko ? `${focus.name} 프로젝트 비교` : `Compare ${focus.name} projects`} <ArrowRight />
          </button>}
          <span>{ko ? `연결된 프로젝트 ${all.length}개` : `${all.length} linked project${all.length === 1 ? "" : "s"}`}</span>
        </div>
      )}
      {(focus || branches.length > 0) && (
        <div
          className="mind-field"
          data-focus={!!focus || undefined}
          data-single={branches.length === 1 || undefined}
          data-solo={branches.every((b) => !b.skills.length) || undefined}
          data-emphasis={lit.size > 0 || undefined}
        >
          <Connections branches={branches} lit={lit} />
          <div className="mind-hub">
            <div className="mind-core">
              {focus ? <SkillGlass tech={focus} /> : <><AbacusMark /><strong>{name}</strong></>}
            </div>
            {focus && (
              <div className="mind-title">
                <h3>{focus.name}</h3>
                <span>{categoryLabel(focus.category, lang)}</span>
              </div>
            )}
          </div>
          {branches.map(({ project, skills, note }, i) => (
            <div
              key={project.id}
              className="mind-branch"
              data-side={!focus && branches.length > 1 && i % 2 === 0 ? "left" : "right"}
              data-ink={i}
              data-hot={lit.has(project.id) || undefined}
              onMouseOver={(event) => highlight(project.id, event.target)}
              onMouseLeave={resetHighlight}
              onFocus={(event) => highlight(project.id, event.target)}
              onBlur={resetHighlight}
            >
              {focus ? (
                <ProjectLink project={project} lang={lang} note={note} />
              ) : (
                <div className="branch-picture">
                  <Link
                    className="mind-project"
                    data-project-origin="tech"
                    href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}
                    aria-haspopup="dialog"
                    scroll={false}
                  >
                    <ProjectCover project={project} />
                    <span className="mind-caption">{projectName(project, lang)} <ArrowRight /></span>
                  </Link>
                  {!expanded && shown[i].skills.length > 3 && (
                    <button className="branch-count" type="button" aria-expanded={openBranch === project.id}
                      aria-label={projectName(project, lang) + (openBranch === project.id
                        ? ko ? " 기술 접기" : " collapse skills"
                        : ko ? " 기술 더 보기" : " show more skills")}
                      onClick={() => setOpenBranch(openBranch === project.id ? null : project.id)}>
                      <span>{openBranch === project.id ? "−" : `+${shown[i].skills.length - 3}`}</span>
                    </button>
                  )}
                </div>
              )}
              {skills.length > 0 && (
                <div className="mind-leaves" role="group" aria-label={projectName(project, lang)}>
                  {focus && <strong>
                    {ko ? "함께 쓴 기술" : "Also used"}
                    {!expanded && shown[i].skills.length > 3 && (
                      <button className="branch-more" type="button" aria-expanded={openBranch === project.id}
                        onClick={() => setOpenBranch(openBranch === project.id ? null : project.id)}>
                        {openBranch === project.id ? ko ? "접기" : "Less"
                          : ko ? `+${shown[i].skills.length - 3}개 더 보기` : `+${shown[i].skills.length - 3} more`}
                      </button>
                    )}
                  </strong>}
                  {skills.map((skill) => (
                    <button
                      key={skill.id}
                      type="button"
                      data-skill={skill.id}
                      data-from={project.id}
                      data-shared={trace === skill.id || undefined}
                      aria-controls={chartId}
                      title={ko ? `${skill.name} 사용 프로젝트 보기` : `Projects using ${skill.name}`}
                      onClick={() => choose(skill, project.id)}
                    >
                      <SkillGlass tech={skill} />
                      <span>{skill.name}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          ))}
          {!all.length && focus && <p className="mind-empty">{ko ? "아직 연결된 프로젝트가 없습니다." : "No projects linked yet."}</p>}
        </div>
      )}
      {focus && (
        <>
          <p className="mind-description">{(ko ? focus.description_ko : focus.description_en) || focus.description}</p>
          <TechEvidencePanel contexts={contexts} lang={lang} />
        </>
      )}
      {!focus && unlinked.length > 0 && (
        <div className="mind-unlinked">
          <p>{ko ? "프로젝트 연결 미등록" : "No linked project yet"}</p>
          <div className="tech-picks">
            {unlinked.map((tech) => (
              <button type="button" key={tech.id} data-skill={tech.id} onClick={() => choose(tech)}>{tech.name}</button>
            ))}
          </div>
        </div>
      )}
      <div className="mind-foot">
        {!focus && all.length > 0 && <span>{ko ? `프로젝트 ${all.length}개 · 기술 ${totalSkills}개` : label}</span>}
        {pages > 1 && (
          <div className="mind-pages">
            <button type="button" aria-label={ko ? "이전 프로젝트 묶음" : "Previous projects"} onClick={() => turn(-1)}>‹</button>
            <span>{current + 1} / {pages}</span>
            <button type="button" aria-label={ko ? "다음 프로젝트 묶음" : "Next projects"} onClick={() => turn(1)}>›</button>
          </div>
        )}
        {more && <button type="button" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>
          {expanded ? ko ? "가지 접기" : "Collapse branches" : ko ? "모든 가지 펼치기" : "Expand all branches"}
        </button>}
        {!focus && !filtered && <button type="button" onClick={onBrowse}>
          {ko ? `기술 ${atlas.techs.length}개 모두 보기` : `See all ${atlas.techs.length} skills`} <ArrowRight />
        </button>}
      </div>
    </div>
  );
}
