"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { followSkill, projectsUsing, shortStack, wheelFor, wheelPoint, type Atlas, type Pair, type Visit } from "@/lib/stack-connections";
import { projectName, statusLabel } from "@/lib/presentation";
import { projectExamples } from "@/lib/project-examples";
import { projectSummary, type Locale, type Project, type Technology } from "@/lib/types";
import type { Directory, DirectoryEntry } from "@/lib/portfolio-directory";
import { projectRole } from "./ProjectCard";
import { ProjectCover } from "./SkillProject";
import { SkillIcon } from "./SkillBead";
import { compact, Demo, Picker, Steps, type OrbitChoice } from "./SkillJourneys";
import { ArrowRight } from "./ArrowRight";
import { ConnectionPaths, projectInk, skillInk } from "./ConnectionPaths";
import { ProjectFinder, type Scope } from "./ProjectFinder";
import { useConnectionMotion } from "./useConnectionMotion";

function Mark({ tech }: { tech: Technology }) {
  return <span className="stack-mark" data-tech={tech.name.split(/[ .·(]/)[0]} aria-hidden="true">
    {tech.name.startsWith("AWS") ? <svg viewBox="0 0 48 48" fill="currentColor">
      <text x="24" y="29" fontSize="23" fontWeight="660" textAnchor="middle" letterSpacing="-1">aws</text>
      <path d="M5 32q17 12 36 2M36 32l6 1-2 5" stroke="#f09017" strokeWidth="2.6" strokeLinecap="round" fill="none"/>
    </svg> : tech.name.startsWith("Android") ? <svg viewBox="0 0 48 48" fill="currentColor">
      <path d="M3 35a21 21 0 0 1 42 0Z" /><path d="M15 18 9 8m24 10 6-10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5"/>
      <g fill="white"><circle cx="14" cy="27" r="2"/><circle cx="34" cy="27" r="2"/></g>
    </svg> : tech.name.startsWith("Docker") ? <svg viewBox="0 0 48 48" fill="currentColor">
      <path d="M2 24h31q4 0 6-2-3-3-2-8 5 2 6 6l5 1q-2 6-8 6Q34 41 17 40 4 40 2 24Z"/>
      {[0,1,2,3,4,6,7,8,12].map(i => <rect key={i} x={5+6*(i%5)} y={17-6*Math.floor(i/5)} width="5" height="5" rx=".5"/>)}
    </svg> : <SkillIcon tech={tech} />}
  </span>;
}

type Props = {
  atlas: Atlas; data: Pair; choice: OrbitChoice; choose: (choice: OrbitChoice) => void;
  lang: Locale; directory: Directory; records: DirectoryEntry[]; showRecord: (entry: DirectoryEntry) => void;
};
const projectKey = (id: string) => "project:" + id;
const skillKey = (id: string) => "skill:" + id;

export function StackConnections({ atlas, data, choose, choice, lang, directory, records, showRecord }: Props) {
  const ko = lang === "ko";
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<Visit | "selection" | null>(null);
  const { project, skill, options, index, skills, note } = data;
  const { visits = [], order = [] } = choice.connection ?? {};
  const wheel = wheelFor(data, order);
  const group = projectsUsing(atlas, data, choice.page);
  const name = projectName(project, lang);
  const role = projectRole(project, lang);
  const contribution = note || (!ko && project.key_contributions_en) || project.key_contributions || projectSummary(project, lang);
  const detail = `/${lang}/projects/${encodeURIComponent(project.slug)}`;
  const demo = projectExamples.has(project.slug);
  const stackCount = ko ? `스택 ${skills.length}개` : `${skills.length} skill${skills.length === 1 ? "" : "s"}`;
  const workCount = ko ? `프로젝트 ${group.total}개` : `${group.total} project${group.total === 1 ? "" : "s"}`;
  const label = ko ? "프로젝트 상세" : "Project details";
  const current = { project: project.id, skill: skill.id, page: group.page, order: wheel.slots.map(t => t.id) };
  const activeIndex = group.items.findIndex(item => item.project.id === project.id);

  const capture = useConnectionMotion(root, current);
  const [finder, setFinder] = useState<Scope | null>(null);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const suppressTap = useRef(0);
  const range = (group.start === group.end ? group.end : group.start + "–" + group.end) + " / " + group.total;
  function turnPage(page: number) {
    if (group.page === page) return;
    capture();
    choose({ ...choice, page });
  }
  function next(pair: { project?: string; skill?: string }) {
    if (pair.project === project.id && pair.skill === skill.id) return turnPage(group.selected);
    capture();
    const target = document.activeElement?.closest<HTMLElement>("[data-point]");
    const visit = { ...current, target: target?.dataset.point ?? "", top: target?.getBoundingClientRect().top ?? 0 };
    pending.current = "selection";
    choose({ ...pair, connection: {
      visits: [...visits, visit].slice(-12), order: pair.project === project.id ? current.order : [],
    } });
  }
  function changeProject(projectId: string) {
    if (!atlas.byProject.get(projectId)?.length) return showRecord(directory.entries.get(projectKey(projectId))!);
    next({ project: projectId, skill: skill.id });
  }
  function changeSkill(t: Technology) {
    if (!atlas.byTech.get(t.id)?.length) return showRecord(directory.entries.get(skillKey(t.id))!);
    next(followSkill(data, t));
  }
  function undo() {
    const last = visits.at(-1);
    if (!last) return;
    capture();
    pending.current = last;
    choose({ project: last.project, skill: last.skill, page: last.page,
      connection: { visits: visits.slice(0, -1), order: last.order } });
  }
  useLayoutEffect(() => {
    const task = pending.current, el = root.current;
    if (!task || !el) return;
    pending.current = null;
    if (task !== "selection") {
      const target = el.querySelector<HTMLElement>('[data-point="' + CSS.escape(task.target) + '"]');
      const control = target?.querySelector<HTMLElement>("select,button") ?? target;
      if (control && control.offsetWidth) {
        control.focus({ preventScroll: true });
        const top = Math.max(88, Math.min(task.top, window.innerHeight - control.offsetHeight - 16));
        window.scrollBy({ top: control.getBoundingClientRect().top - top, behavior: "instant" });
        return;
      }
    }
    // Preserve native select focus and a clicked project's position. A stack
    // shortcut may disappear when its set changes or the viewport narrows.
    if (task !== "selection" || !el.contains(document.activeElement)) {
      el.querySelector<HTMLButtonElement>(".graph-node[aria-pressed=true]")?.focus({ preventScroll: true });
    }
    const scene = el.querySelector<HTMLElement>(".graph-canvas");
    if (!scene) return;
    const rect = scene.getBoundingClientRect();
    const head = el.getBoundingClientRect().top;
    if (rect.bottom - head < window.innerHeight - 110 && (head < 82 || rect.bottom > window.innerHeight - 12)) {
      el.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (rect.height < window.innerHeight - 104 && (rect.top < 74 || rect.bottom > window.innerHeight)) {
      scene.scrollIntoView({ block: "center", behavior: "instant" });
    } else if (document.activeElement instanceof HTMLElement && el.contains(document.activeElement)) {
      const box = document.activeElement.getBoundingClientRect();
      if (box.top < 74 || box.bottom > window.innerHeight) document.activeElement.scrollIntoView({ block: "nearest", behavior: "instant" });
    }
  }, [choice]);

  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (finder || e.target instanceof HTMLSelectElement || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === "Escape" && visits.length) {
      e.preventDefault();
      undo();
      return;
    }
    const target = e.target as HTMLElement;
    const type = target.dataset.cycle;
    if (!type || !["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const buttons = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-cycle="' + CSS.escape(type) + '"]')];
    const pos = buttons.indexOf(target as HTMLButtonElement);
    const step = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1;
    const n = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1 : (pos + step + buttons.length) % buttons.length;
    e.preventDefault();
    buttons[n].focus();
  }

  const recordOnly = ko ? "이력 보기" : "View record";
  return (
    <div className="stack-graph" ref={root}
      style={{ "--source": skillInk(skill.name), "--primary-art": projectInk(project.slug) } as CSSProperties} onKeyDown={keyboard} tabIndex={-1}
      role="group" aria-label={ko ? "프로젝트와 기술 연결도" : "Project and stack connections"}>
      <div className="graph-head">
        <div className="graph-picker project-picker">
          <h3 data-point="project-menu">
            {atlas.projects.length > 24 ? <button type="button" aria-haspopup="dialog" className="project-lookup"
              onClick={() => setFinder("all")} aria-label={(ko ? "프로젝트 선택 " : "Choose project ") + name}>
              <span>{name}</span><svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </button> : <Picker label={ko ? "프로젝트 선택" : "Choose project"} selected={project.id}
              onChange={changeProject} description={id + "-stack"}
              items={atlas.projects.map(p => ({ id: p.id, name: projectName(p, lang) +
                (atlas.byProject.get(p.id)?.length ? "" : " · " + recordOnly) }))} />}
          </h3>
          <span id={id + "-stack"}>{stackCount}</span>
          <Steps labels={ko ? ["이전 프로젝트", "다음 프로젝트"] : ["Previous project", "Next project"]}
            index={index} length={options.length} onPick={n => changeProject(options[n].id)} />
        </div>
        <div className="graph-picker skill-picker">
          <h3 data-point="skill-menu">
            <Picker label={ko ? "스택 선택" : "Choose stack"} selected={skill.id}
              onChange={key => changeSkill(atlas.techs.find(t => t.id === key)!)} description={id + "-works"}
              items={atlas.techs.map(t => ({ id: t.id, short: compact(t), name: t.name +
                (atlas.byTech.get(t.id)?.length ? "" : " · " + recordOnly) }))} />
          </h3>
          <button type="button" id={id + "-works"} data-point="related" className="flow-count"
            aria-label={ko ? compact(skill) + " 사용 프로젝트 찾기 " + group.total + "개" : "Find projects using " + compact(skill) + " (" + group.total + ")"}
            aria-haspopup="dialog" onClick={() => setFinder("related")}>
            {workCount}
            <svg width="16" height="16" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
              <circle cx="8" cy="8" r="5.75"/><path d="m12.5 12.5 5 5"/>
            </svg>
          </button>
        </div>
        {visits.length > 0 && <button type="button" className="graph-undo" onClick={undo}
          aria-label={ko ? "이전 선택으로 돌아가기" : "Previous selection"}>
          <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" fill="none" strokeWidth="1.8"
            strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="m9 4-6 6 6 6M3 10h11a6 6 0 0 1 6 6v3" /></svg>
          <span>{ko ? "이전 선택" : "Back"}</span>
        </button>}
      </div>
      <div className="graph-canvas" style={{ "--n": group.items.length } as CSSProperties}>
        <div className="graph-wheel" data-size={wheel.slots.length} data-sparse={wheel.slots.length < 3 || undefined}
          role="group" aria-label={ko ? `${name}의 기술 스택` : `Stack for ${name}`}>
          <div className="graph-ring" aria-hidden="true" />
          <Link className="graph-focus" href={detail} aria-haspopup="dialog" scroll={false}
            data-project-origin="tech" aria-label={ko ? `${name} 상세 보기` : `Open ${name} details`}>
            <ProjectCover project={project} />
          </Link>
          {wheel.slots.map((t, i) => (
            <button type="button" className="graph-node" key={t.id} style={wheelPoint(i, wheel.slots.length) as CSSProperties}
              aria-label={t.name} title={t.name} data-point={skillKey(t.id)} data-cycle="stack"
              aria-pressed={i === 0} aria-controls={id + "-matches"} onClick={() => changeSkill(t)}>
              <Mark tech={t} /><span className="node-name">{compact(t)}</span>
            </button>
          ))}
        </div>
        <ConnectionPaths items={group.items} active={activeIndex} />
        <div className="graph-projects" id={id + "-matches"} role="group" data-paged={group.pages > 1 || undefined}
          onTouchStart={e => {
            const t = e.touches[0];
            touch.current = group.pages > 1 && e.touches.length === 1 ? { x: t.clientX, y: t.clientY } : null;
          }}
          onTouchCancel={() => { touch.current = null; }}
          onTouchEnd={e => {
            const start = touch.current;
            touch.current = null;
            if (!start || e.touches.length) return;
            const t = e.changedTouches[0];
            const dx = t.clientX - start.x;
            if (Math.abs(dx) < 42 || Math.abs(dx) < Math.abs(t.clientY - start.y) * 1.6) return;
            suppressTap.current = performance.now() + 350;
            turnPage((group.page + (dx < 0 ? 1 : -1) + group.pages) % group.pages);
          }}
          onClickCapture={e => {
            if (e.detail && performance.now() < suppressTap.current) { e.preventDefault(); e.stopPropagation(); }
          }}
          aria-label={ko ? `${skill.name} 사용 프로젝트` : `Projects using ${skill.name}`}>
          {group.items.map(({ project: p, skills: stack }, i) => {
            const title = projectName(p, lang), selected = p.id === project.id;
            const hasDemo = projectExamples.has(p.slug);
            const preview = shortStack(stack, skill.id);
            return <div className="graph-work" key={p.id} style={{ "--art": projectInk(p.slug) } as CSSProperties} data-current={selected || undefined}>
              <button type="button" className="graph-pick" data-cycle="work" data-point={projectKey(p.id)}
                aria-label={ko ? `${title} 스택 보기` : `Show stack for ${title}`} aria-pressed={selected}
                aria-describedby={id + "-summary-" + i} onClick={() => changeProject(p.id)}>
                <ProjectCover project={p} />
                <span className="graph-title">
                  <strong>{title}</strong>
                  {selected && <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true">
                    <circle cx="10" cy="10" r="10" fill="currentColor"/><path d="m5.5 10 3 3.2 6-6.5" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round"/>
                  </svg>}
                  {hasDemo && <Demo lang={lang} />}
                </span>
              </button>
              <span className="skill-announcement" id={id + "-summary-" + i}>{stack.map(t => t.name).join(", ")}</span>
              <div className="graph-mini" role="group" aria-label={ko ? `${title} 기술 선택` : `Choose a skill in ${title}`}>
                {preview.map(t => <button type="button" key={t.id} data-cycle={projectKey(p.id)}
                  data-point={p.id + "/" + t.id} data-match={t.id === skill.id || undefined}
                  aria-label={ko ? `${title}에서 ${t.name} 선택` : `Select ${t.name} in ${title}`}
                  aria-pressed={selected && t.id === skill.id} onClick={() => next({ project: p.id, skill: t.id })}>
                  <Mark tech={t} /><span className="mini-name" aria-hidden="true">{t.name}</span>
                </button>)}
                {stack.length > preview.length && <span className="flow-more">+{stack.length - preview.length}</span>}
              </div>
            </div>;
          })}
        </div>
      </div>
      {(wheel.pages > 1 || group.pages > 1) && <div className="graph-pager">
        {wheel.pages > 1 && <div>
          <span>{ko ? "스택" : "Stack"}</span>
          <Steps labels={ko ? ["이전 스택 묶음", "다음 스택 묶음"] : ["Previous skills", "Next skills"]}
            index={wheel.page} length={wheel.pages} onPick={i => changeSkill(wheel.first(i))} />
        </div>}
        {group.pages > 1 && <div className="flow-pages">
          <button type="button" onClick={() => setFinder("related")} data-point="find" aria-haspopup="dialog">
            {ko ? "프로젝트 찾기" : "Find projects"} <span>{range}</span>
          </button>
          <Steps labels={ko ? ["이전 관련 프로젝트", "다음 관련 프로젝트"] : ["Previous matches", "Next matches"]}
            index={group.page} length={group.pages} onPick={turnPage} />
        </div>}
      </div>}
      <div className="graph-foot">
        <div>
          <div className="graph-caption">
            <strong>{name}</strong>
            <span>{statusLabel(project.status, lang)}</span>
            {role && <span>{role}</span>}
          </div>
          {contribution && <p>{contribution}</p>}
        </div>
        <div className="graph-actions">
          {records.map(record => <button key={record.key} type="button" onClick={() => showRecord(record)}>
            {record.title} <ArrowRight />
          </button>)}
          <Link href={detail} data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
            {demo ? ko ? "상세 및 체험" : "Details and demo" : label} <ArrowRight />
          </Link>
        </div>
      </div>
      <span className="skill-announcement" role="status">{name} · {stackCount} · {skill.name} · {workCount}{group.pages > 1 ? " · " + range : ""}</span>
      {finder && <ProjectFinder atlas={atlas} data={data} matches={group.matches} initial={finder}
        lang={lang} onPick={changeProject} onClose={() => setFinder(null)} />}
    </div>
  );
}
