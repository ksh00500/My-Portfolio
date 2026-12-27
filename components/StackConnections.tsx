"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from "react";
import { folderFor, followSkill, projectsUsing, shortStack, wheelFor, wheelPoint, type Atlas, type FolderKey, type FolderSelection, type Pair, type Visit } from "@/lib/stack-connections";
import { projectName, statusLabel } from "@/lib/presentation";
import { projectExamples } from "@/lib/project-examples";
import { projectSummary, type Locale, type Technology } from "@/lib/types";
import type { Directory, DirectoryEntry } from "@/lib/portfolio-directory";
import { projectRole } from "./ProjectCard";
import { ProjectCover } from "./SkillProject";
import { SkillIcon } from "./SkillBead";
import { compact, Demo, Picker, Steps, type OrbitChoice } from "./SkillJourneys";
import { ArrowRight } from "./ArrowRight";
import { ConnectionPaths, projectInk, skillInk } from "./ConnectionPaths";
import { ProjectGallery } from "./ProjectGallery";
import { ProjectFinder, type Scope } from "./ProjectFinder";
import { useConnectionMotion } from "./useConnectionMotion";

// Keep the original label inline on desktop. The mobile view can give the
// description its own line without abbreviating either part of the name.
function ProjectLabel({ name }: { name: string }) {
  const split = name.indexOf(" — ");
  const suffix = split === -1 ? name.search(/ \([^()]+\)$/) : split;
  if (suffix === -1) return <span className="project-name">{name}</span>;
  const separator = split === -1 ? " " : " — ";
  return <>
    <span className="project-name">{name.slice(0, suffix)}</span>
    <span className="project-description">
      <span>{separator}</span>{name.slice(suffix + separator.length)}
    </span>
  </>;
}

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
const openGroup = ".folder-group[data-revealed]";

// Keep the page still while panels exchange height. If a long list above
// the viewport folds away, track its height until the new title is safe.
function focusHeading(heading: HTMLButtonElement) {
  const index = heading.closest<HTMLElement>(".folder-index")!;
  const panels = [...index.querySelectorAll(".folder-panel")];
  const closingAbove = panels.filter(panel => panel.hasAttribute("inert") &&
    (panel.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING));
  const safe = Math.max(0, document.querySelector(".site-nav")?.getBoundingClientRect().bottom ?? 0) + 10;
  const scrolledPast = closingAbove.some(panel => {
    const rect = panel.getBoundingClientRect();
    return rect.height > 0 && rect.top < safe;
  });
  const minimum = scrolledPast
    ? Math.max(safe, Math.min(heading.getBoundingClientRect().top, window.innerHeight * .5))
    : safe;
  heading.focus({ preventScroll: true });
  const keepVisible = () => {
    if (document.activeElement !== heading) return;
    const offset = heading.getBoundingClientRect().top - minimum;
    if (offset < -1) window.scrollBy({ top: offset, behavior: "instant" });
  };
  keepVisible();
  const slides = panels.flatMap(panel => panel.getAnimations?.() ?? []).filter(animation =>
    "transitionProperty" in animation && animation.transitionProperty === "grid-template-rows");
  if (!slides.length) return;
  index.dataset.switching = "";
  const observer = new ResizeObserver(keepVisible);
  closingAbove.forEach(panel => observer.observe(panel));
  let stopped = false;
  const stop = () => {
    if (stopped) return;
    stopped = true;
    observer.disconnect();
    delete index.dataset.switching;
  };
  Promise.allSettled(slides.map(animation => animation.finished)).then(() => {
    if (!stopped) keepVisible();
    stop();
  });
  return stop;
}

export function StackConnections({ atlas, data, choose, choice, lang, directory, records, showRecord }: Props) {
  const ko = lang === "ko";
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const pending = useRef<Visit | "selection" | null>(null);
  const { project, skill, options, index, skills, note } = data;
  const { visits = [], order = [], scope = choice.skill ? "matches" : "intro", folder = "auto" } = choice.connection ?? {};
  const all = scope === "all";
  const wheel = wheelFor(data, order);
  const group = projectsUsing(atlas, data, scope);
  const name = projectName(project, lang);
  const role = projectRole(project, lang);
  const contribution = note || (!ko && project.key_contributions_en) || project.key_contributions || projectSummary(project, lang);
  const detail = `/${lang}/projects/${encodeURIComponent(project.slug)}`;
  const demo = projectExamples.has(project.slug);
  const stackCount = ko ? `스택 ${skills.length}개` : `${skills.length} skill${skills.length === 1 ? "" : "s"}`;
  const workCount = ko ? `프로젝트 ${group.total}개` : `${group.total} project${group.total === 1 ? "" : "s"}`;
  const label = ko ? "프로젝트 상세" : "Project details";
  const [expanded, setExpanded] = useState(false);
  const current = { project: project.id, skill: skill.id, scope, all, folder, expanded, gallery: group.gallery, order: wheel.slots.map(t => t.id) };
  const activeIndex = group.items.findIndex(item => item.project.id === project.id);

  const capture = useConnectionMotion(root, current);
  const [finder, setFinder] = useState<Scope | null>(null);
  const focusFolder = useRef<FolderKey | null>(null);
  function toggleFolder(key: FolderKey, nextFolder: FolderSelection) {
    focusFolder.current = key;
    choose({ project: project.id, skill: skill.id, connection: {
      visits, order: current.order, scope, folder: nextFolder,
    } });
  }
  function toggleGallery() {
    capture();
    pending.current = "selection";
    setExpanded(!expanded);
  }
  function setScope(showAll: boolean) {
    if (showAll && all) return;
    // Restore the automatic previews without moving the wheel.
    const reopen = !showAll && !all && group.gallery && !expanded;
    if (reopen && folder === "auto") return;
    if (!reopen) {
      capture();
      pending.current = "selection";
    }
    setExpanded(false);
    choose({ project: project.id, skill: skill.id, connection: {
      visits, order: current.order, scope: showAll ? "all" : "matches",
    } });
  }
  function next(pair: { project?: string; skill?: string }, bySkill = false, category?: FolderKey) {
    const sameSkill = pair.skill === skill.id;
    // Search and the full gallery can target a project below the preview.
    const reveal = category && (finder || expanded) ? category : undefined;
    const nextFolder = bySkill ? "auto" : reveal ?? folder;
    if (pair.project === project.id && sameSkill && !bySkill && !expanded) {
      if (reveal && folder !== reveal) toggleFolder(reveal, reveal);
      return;
    }
    if (bySkill && sameSkill && pair.project === project.id && !all && group.gallery && !expanded) {
      setScope(false);
      return;
    }
    capture();
    setExpanded(false);
    const target = document.activeElement?.closest<HTMLElement>("[data-point]");
    // A rotating skill has a transient screen position. Anchor the diagram
    // itself so an immediate Back action cannot scroll past its menus.
    const anchor = target?.matches(".graph-node") ? root.current : target;
    const visit = { ...current, target: target?.dataset.point ?? "", top: anchor?.getBoundingClientRect().top ?? 0 };
    pending.current = "selection";
    choose({ ...pair, connection: {
      scope: bySkill ? "matches" : scope, folder: nextFolder,
      visits: [...visits, visit].slice(-12), order: pair.project === project.id ? current.order : [],
    } });
  }
  function changeProject(projectId: string) {
    if (!atlas.byProject.get(projectId)?.length) return showRecord(directory.entries.get(projectKey(projectId))!);
    const target = atlas.projects.find(p => p.id === projectId)!;
    const shared = group.ids.has(projectId);
    next({ project: projectId, skill: shared ? skill.id : undefined }, false, folderFor(target));
  }
  function changeSkill(t: Technology) {
    if (!atlas.byTech.get(t.id)?.length) return showRecord(directory.entries.get(skillKey(t.id))!);
    next(followSkill(data, t), true);
  }
  function undo() {
    const last = visits.at(-1);
    if (!last) return;
    capture();
    setExpanded(false);
    pending.current = last;
    choose({ project: last.project, skill: last.skill,
      connection: { scope: last.scope, folder: last.folder, visits: visits.slice(0, -1), order: last.order } });
  }
  useLayoutEffect(() => {
    const task = pending.current, el = root.current;
    if (!el) return;
    if (focusFolder.current) {
      const dest = '[data-folder="' + CSS.escape(focusFolder.current) + '"]';
      focusFolder.current = null;
      const heading = el.querySelector<HTMLButtonElement>(dest);
      if (heading && !task) return focusHeading(heading);
    }
    if (!task) return;
    pending.current = null;
    if (task !== "selection") {
      const target = el.querySelector<HTMLElement>('[data-point="' + CSS.escape(task.target) + '"]');
      const control = target?.querySelector<HTMLElement>("select,button") ?? target;
      if (control && control.offsetWidth) {
        control.focus({ preventScroll: true });
        if (control.matches(".graph-node")) {
          window.scrollBy({ top: el.getBoundingClientRect().top - task.top, behavior: "instant" });
          return;
        }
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
    // A centred wheel can put the project/skill menus behind the sticky nav.
    // Keep the menus and every visible row together whenever they fit.
    const grid = scene.querySelector<HTMLElement>(".gallery-body");
    const menus = el.querySelector<HTMLElement>(".graph-head");
    if (grid && menus) {
      const safe = Math.max(0, document.querySelector(".site-nav")?.getBoundingClientRect().bottom ?? 0) + 8;
      const top = menus.getBoundingClientRect().top;
      const limit = window.innerHeight - 8;
      const end = scene.getBoundingClientRect().bottom;
      const bottom = end - top <= limit - safe ? end : grid.getBoundingClientRect().bottom;
      if (bottom - top <= limit - safe) {
        if (top < safe || bottom > limit) {
          window.scrollBy({ top: top - safe, behavior: "instant" });
        }
        return;
      }
      // A short viewport may not fit both the menus and the new index.
      // Bring the headings into view once, never on an inline toggle.
      if (grid.querySelector(openGroup) && top < safe && scene.querySelector(".graph-wheel")!.getBoundingClientRect().top < 0) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollBy({ top: top - safe, behavior: reduced ? "instant" : "smooth" });
        return;
      }
      if (!grid.querySelector(openGroup)
        && (grid.dataset.mode === "folders" || grid.dataset.mode === "matches") && bottom > limit) {
        const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        window.scrollBy({ top: end - limit, behavior: reduced ? "instant" : "smooth" });
        return;
      }
    }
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
  }, [choice, expanded]);

  function keyboard(e: KeyboardEvent<HTMLDivElement>) {
    if (finder || e.target instanceof HTMLSelectElement || e.altKey || e.ctrlKey || e.metaKey) return;
    const target = e.target as HTMLElement;
    if (e.key === "Escape") {
      const open = target.closest(".folder-group[data-open]") ?? root.current?.querySelector(openGroup);
      const key = open?.querySelector<HTMLElement>("[data-folder]")?.dataset.folder as FolderKey | undefined;
      if (expanded) toggleGallery();
      else if (key) toggleFolder(key, "closed");
      else if (visits.length) undo();
      else return;
      e.preventDefault();
      return;
    }
    const type = target.dataset.cycle;
    if (!type || !["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;
    const start = target.closest(".linked-projects, .catalogue-projects") ?? e.currentTarget;
    const buttons = [...start.querySelectorAll<HTMLButtonElement>('[data-cycle="' + CSS.escape(type) + '"]')]
      .filter(button => !button.closest("[inert]"));
    const pos = buttons.indexOf(target as HTMLButtonElement);
    const parent = target.parentElement;
    const inGrid = parent?.classList.contains("gallery-grid");
    const step = ["ArrowRight", "ArrowDown"].includes(e.key) ? 1 : -1;
    let n = e.key === "Home" ? 0 : e.key === "End" ? buttons.length - 1
      : inGrid ? Math.max(0, Math.min(pos + step, buttons.length - 1))
      : (pos + step + buttons.length) % buttons.length;
    if (inGrid && (e.key === "ArrowUp" || e.key === "ArrowDown")) {
      // Each category starts a fresh row. Cross a partial last row using
      // the nearest column instead of jumping into the middle of a group.
      // The preview and the animating rows can have different offset parents.
      const top = (i: number) => buttons[i]?.getBoundingClientRect().top;
      let edge = pos;
      while (top(edge + step) === top(pos)) edge += step;
      const row = top(edge + step);
      n = pos;
      if (row !== undefined) {
        n = edge + step;
        for (let i = n + step; top(i) === row; i += step) {
          const left = target.getBoundingClientRect().left;
          if (Math.abs(buttons[i].getBoundingClientRect().left - left) < Math.abs(buttons[n].getBoundingClientRect().left - left)) n = i;
        }
      }
    }
    e.preventDefault();
    if (inGrid) {
      buttons[pos].tabIndex = -1;
      buttons[n].tabIndex = 0;
    }
    buttons[n].focus();
  }

  const recordOnly = ko ? "이력 보기" : "View record";
  return (
    <div className="stack-graph" ref={root} data-gallery={group.gallery || undefined} data-expanded={expanded || undefined}
      style={{ "--source": skillInk(skill.name), "--primary-art": projectInk(project.slug) } as CSSProperties} onKeyDown={keyboard} tabIndex={-1}
      role="group" aria-label={ko ? "프로젝트와 기술 연결도" : "Project and stack connections"}>
      <div className="graph-head">
        <div className="graph-picker project-picker">
          <h3 data-point="project-menu">
            <button type="button" aria-describedby={id + "-stack"} aria-haspopup="dialog" className="project-lookup"
              onClick={() => setFinder("all")} aria-label={(ko ? "프로젝트 선택 " : "Choose project ") + name}>
              <span className="lookup-label"><ProjectLabel name={name} /></span>
              <svg width="19" height="19" viewBox="0 0 20 20" aria-hidden="true">
                <path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/>
              </svg>
            </button>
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
          <div className="gallery-scope" data-large={atlas.projects.length >= 100 || undefined} role="group" aria-label={ko ? "프로젝트 범위" : "Project scope"}>
            <button type="button" aria-pressed={!all} id={id + "-works"}
              aria-label={ko ? "연결 프로젝트 " + group.total + "개" : "Linked projects " + group.total}
              onClick={() => setScope(false)}>
              {ko ? "연결" : "Linked"} <b>{group.total}</b>
            </button>
            <button type="button" aria-pressed={all}
              aria-label={ko ? "전체 프로젝트 " + atlas.projects.length + "개" : "All projects " + atlas.projects.length}
              onClick={() => setScope(true)}>
              {ko ? "전체" : "All"} <b>{atlas.projects.length}</b>
            </button>
          </div>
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
        <ConnectionPaths items={group.gallery ? [{project}] : group.items} active={group.gallery ? 0 : activeIndex} />
        {group.gallery ? <ProjectGallery id={id + "-matches"} lang={lang} atlas={atlas} data={data}
          projects={all ? atlas.projects : group.matches} matches={group.ids} all={all}
          folder={folder} onFolder={toggleFolder} expanded={expanded} onExpand={toggleGallery}
          onPick={changeProject} onFind={() => setFinder(all ? "all" : "related")} />
        : <div className="graph-projects" id={id + "-matches"} role="group"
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
                    <strong><ProjectLabel name={title} /></strong>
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
                  aria-pressed={selected && t.id === skill.id} onClick={() => next({ project: p.id, skill: t.id }, true)}>
                  <Mark tech={t} /><span className="mini-name" aria-hidden="true">{t.name}</span>
                </button>)}
                {stack.length > preview.length && <span className="flow-more">+{stack.length - preview.length}</span>}
              </div>
            </div>;
          })}
        </div>}
      </div>
      {!expanded && wheel.pages > 1 && <div className="graph-pager">
        <div>
          <span>{ko ? "스택" : "Stack"}</span>
          <Steps labels={ko ? ["이전 스택 묶음", "다음 스택 묶음"] : ["Previous skills", "Next skills"]}
            index={wheel.page} length={wheel.pages} onPick={i => changeSkill(wheel.first(i))} />
        </div>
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
      <span className="skill-announcement" role="status">{name} · {stackCount} · {skill.name} · {workCount}{all && (ko ? " · 전체 보기" : " · All projects")}</span>
      {finder && <ProjectFinder atlas={atlas} data={data} matches={group.matches} initial={finder}
        lang={lang} onPick={changeProject} onClose={() => setFinder(null)} />}
    </div>
  );
}
