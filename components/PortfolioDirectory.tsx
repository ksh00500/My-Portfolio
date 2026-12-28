"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useMemo, useRef } from "react";
import { evidenceLabels, groups, type Directory, type DirectoryEntry, type Filter, type Group } from "@/lib/portfolio-directory";
import type { buildTechAtlas } from "@/lib/tech-atlas";
import type { Locale, Technology } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { SkillIcon } from "./SkillBead";
import { ProjectArtwork } from "./ProjectArtwork";
import { useTabState } from "./PortfolioNavState";

const pageSize = 6;
const categories = Object.keys(groups) as Group[];
const paths = {
  project: "M3 7V5a1 1 0 0 1 1-1h6l2 3h8a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Zm0 3h18",
  skill: "M8 7l-5 5 5 5m8-10 5 5-5 5M14 4l-4 16",
  work: "M4 7h16a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1ZM9 7V4h6v3M3 12q9 4 18 0m-9 0v3",
  award: "M6 3h12v5a6 6 0 0 1-12 0Zm0 2H2q0 7 5 6m11-6h4q0 7-5 6m-5 3v6m-5 1h10",
  activity: "M8 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8Zm-6 9a6 6 0 0 1 12 0M16 4a4 4 0 0 1 0 7m1 3q5 1 5 6",
  search: "M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5",
  clear: "M6 6l12 12M6 18 18 6",
};
export function DirectoryIcon({ name }: { name: keyof typeof paths }) {
  return <svg width="20" height="20" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.7"
    fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={paths[name]} /></svg>;
}

type Step = { key: string; top: number };
type SearchState = { group: Filter; term: string; page: number; selected?: string; trail: Step[] };
const reset: SearchState = { group: "all", term: "", page: 0, trail: [] };
type Model = ReturnType<typeof buildTechAtlas>;

export function PortfolioDirectory({ directory, model, lang, open, onOpen, onClose, onMap, onConnect, diagram, children }: {
  directory: Directory; model: Model; lang: Locale; open: boolean;
  onOpen: () => void; onClose?: () => void; onMap: (skill: Technology) => void;
  diagram?: boolean;
  onConnect: (entry: DirectoryEntry) => void;
  children?: (show: (item: DirectoryEntry) => void) => React.ReactNode;
}) {
  const ko = lang === "ko";
  const l = ko ? 0 : 1;
  const id = useId();
  const [state, set] = useTabState<SearchState>("directory", reset);
  const { group, term, page, selected, trail } = open ? state : reset;
  const { results, totals } = useMemo(() => directory.search(term, group), [directory, term, group]);
  const pages = Math.ceil(results.length / pageSize);
  const current = Math.min(page, Math.max(0, pages - 1));
  const visible = results.slice(current * pageSize, (current + 1) * pageSize);
  const item = (selected && directory.entries.get(selected)) || visible[0];
  const active = item && selected === item.key;
  const currentKey = trail[0]?.key ?? item?.key;
  const root = useRef<HTMLDivElement>(null);
  const search = useRef<HTMLInputElement>(null);
  const rowTop = useRef(185);
  const detail = useRef<HTMLElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const pending = useRef<"search" | "detail" | "list" | "launcher" | { target: string; top: number } | null>(null);

  useLayoutEffect(() => {
    const task = pending.current;
    if (!task) return;
    pending.current = null;
    const node = typeof task === "object"
      ? root.current?.querySelector<HTMLButtonElement>('[data-target="' + CSS.escape(task.target) + '"]')
      : task === "search" ? search.current : task === "detail" ? detail.current
      : task === "launcher" ? root.current?.querySelector<HTMLButtonElement>(".dir-launch")
      : list.current?.querySelector<HTMLButtonElement>(".dir-row");
    if (!node) return;
    node.focus({ preventScroll: true });
    const top = node.getBoundingClientRect().top;
    if (task === "search" && root.current && (top < 88 || top > window.innerHeight * .36)) {
      root.current.scrollIntoView({ block: "start", behavior: "instant" });
    } else if (typeof task === "object") {
      const restore = Math.min(Math.max(92, task.top), window.innerHeight - node.offsetHeight - 20);
      window.scrollBy({ top: top - restore, behavior: "instant" });
    } else if (top < 85 || top + Math.min(320, node.offsetHeight) > window.innerHeight) {
      node.scrollIntoView({ block: "start", behavior: "instant" });
    }
  });

  function openGroup(next: Filter, focus = false) {
    if (focus) pending.current = "search";
    set({ ...reset, group: next, term: focus ? "" : term });
    onOpen();
  }
  function show(entry: DirectoryEntry, from?: HTMLButtonElement) {
    pending.current = "detail";
    if (!open) {
      rowTop.current = 185;
      const siblings = directory.search("", entry.group).results;
      set({ ...reset, selected: entry.key, group: entry.group, page: Math.floor(siblings.indexOf(entry) / pageSize) });
      onOpen();
      return;
    }
    const steps = from && item ? [...trail, { key: item.key, top: from.getBoundingClientRect().top }].slice(-20) : [];
    set({ ...state, selected: entry.key, trail: steps });
  }
  function back() {
    const last = trail.at(-1);
    if (last) {
      pending.current = { target: "link-" + item.key, top: last.top };
      set({ ...state, selected: last.key, trail: trail.slice(0, -1) });
    } else {
      pending.current = { target: "row-" + item.key, top: rowTop.current };
      set({ ...state, selected: undefined, trail: [] });
    }
  }

  const close = () => {
    pending.current = "launcher";
    onClose?.();
  };
  const related = (entry: DirectoryEntry) => entry.links.map(key => directory.entries.get(key)!);
  const projectOf = (entry: DirectoryEntry) => model.projects.find(p => entry.group === "project" && p.id === entry.id);
  const skillOf = (entry: DirectoryEntry) => model.techs.find(t => entry.group === "skill" && t.id === entry.id);
  function emblem(entry: DirectoryEntry) {
    const project = projectOf(entry), skill = skillOf(entry);
    if (project) return <ProjectArtwork slug={project.slug} coverUrl={project.coverUrl} />;
    return <span className="dir-symbol" data-group={entry.group}>
      {skill ? <SkillIcon tech={skill} /> : <DirectoryIcon name={entry.group} />}
    </span>;
  }
  function detailContent(entry: DirectoryEntry) {
    const project = projectOf(entry), skill = skillOf(entry);
    const links = related(entry);
    const stack = links.filter(e => e.group === "skill");
    const proofs = entry.proofs.filter((p, i, list) => i === list.findIndex(x =>
      (!skill || x.to === p.to) && x.context.evidenceKind === p.context.evidenceKind && x.context.note === p.context.note));
    const other = links.filter(e => e.group !== "skill" && !proofs.some(p => p.to === e.key));
    const archive = entry.group === "award" ? "recognition" : "experience";
    return (
      <article className="dir-detail" id={id + "-detail"} ref={detail} tabIndex={-1} aria-labelledby={id + "-title"}>
        <div className="dir-meta">
          <button type="button" className="dir-back" data-trail={!!trail.length || undefined} onClick={back}>
            <ArrowRight />{trail.length ? ko ? "이전 항목" : "Previous item" : ko ? "목록으로" : "Results"}
          </button>
          <span>{entry.label}</span>
          {entry.period && <span>{entry.period}</span>}
        </div>
        <div className="dir-title">
          <h3 id={id + "-title"}>{entry.title}</h3>{emblem(entry)}
        </div>
        {entry.subtitle && <p className="dir-subtitle">{entry.subtitle}</p>}
        {entry.body && (!skill || !entry.proofs.length) && <p className="dir-body">{entry.body}</p>}
        {stack.length > 0 && (
          <div className="dir-stack">
            {stack.map(t => <button key={t.key} type="button" data-target={"link-" + t.key} onClick={e => show(t, e.currentTarget)}>
              <SkillIcon tech={skillOf(t)!} />{t.title}
            </button>)}
          </div>
        )}
        {proofs.map(({ context, to }) => (
          <div key={context.id} className="dir-proof">
            <strong>{evidenceLabels[context.evidenceKind][l]}</strong>
            {skill && (to ? <button type="button" data-target={"link-" + to}
              onClick={e => show(directory.entries.get(to)!, e.currentTarget)}>
              {directory.entries.get(to)!.title} <ArrowRight />
            </button> : <span>{context.title}</span>)}
            <p>{context.note}</p>
          </div>
        ))}
        {other.length > 0 && (
          <div className="dir-links">
            {other.map(t => (
              <button type="button" key={t.key} data-target={"link-" + t.key} onClick={e => show(t, e.currentTarget)}>
                {emblem(t)}<span>{t.title}</span><small>{t.group === "project" ? "" : t.label}</small><ArrowRight />
              </button>
            ))}
          </div>
        )}
        <div className="dir-action">
          {((project && stack.length > 0) || (skill && other.some(t => t.group === "project"))) &&
            <button type="button" onClick={() => onConnect(entry)}>
              {ko ? "스택 연결도" : "Stack view"} <ArrowRight />
            </button>}
          {project ? <Link href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}
            data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
            {ko ? "프로젝트 상세" : "Project details"} <ArrowRight />
          </Link> : skill ? <button type="button" onClick={() => onMap(skill)}>
            {ko ? "연결 지도 보기" : "View connections"} <ArrowRight />
          </button> : <Link href={`/${lang}/${archive}`}>
            {entry.group === "award" ? ko ? "수상·자격 전체 보기" : "All honors"
              : ko ? "경력·활동 전체 보기" : "All experience"} <ArrowRight />
          </Link>}
        </div>
      </article>
    );
  }

  return (
    <>
      {!diagram && <div className="directory" ref={root} data-open={open || undefined} data-selected={active || undefined}
        onKeyDown={e => {
          if (e.key !== "Escape" || !open || e.nativeEvent.isComposing) return;
          e.preventDefault();
          if (detail.current?.contains(e.target as Node) && item) back();
          else if (term || group !== "all") openGroup("all", true);
          else if (onClose) close();
        }}>
        <div className="dir-strip">
          <div className="dir-categories" role="group" aria-label={ko ? "포트폴리오 분야" : "Portfolio sections"}>
            {categories.map(key => (
              <button key={key} type="button" aria-pressed={open ? group === key : undefined} aria-label={groups[key][l] + " " + totals[key]}
                onClick={() => openGroup(group === key ? "all" : key)}>
                <DirectoryIcon name={key} /><span>{groups[key][l]}</span>
                {!ko && (key === "work" || key === "activity") && <span className="dir-short" aria-hidden="true">
                  {key === "work" ? "Work" : "Events"}
                </span>}<strong>{totals[key]}</strong>
              </button>
            ))}
          </div>
          {open ? (
            <div className="dir-search">
              <DirectoryIcon name="search" />
              <input ref={search} type="search" aria-label={ko ? "포트폴리오 검색" : "Search portfolio"}
                placeholder={ko ? "이름, 기술, 역할 검색" : "Name, skill or role"} value={term}
                onChange={e => set({ ...reset, group, term: e.target.value })}
                onKeyDown={e => {
                  if (e.key === "Enter" && visible[0] && !e.nativeEvent.isComposing) show(visible[0]);
                }} />
              {(term || group !== "all" || onClose) && <button type="button"
                aria-label={term || group !== "all" ? ko ? "검색 초기화" : "Reset search" : ko ? "탐색 닫기" : "Close search"}
                onClick={term || group !== "all" ? () => openGroup("all", true) : close}><DirectoryIcon name="clear" /></button>}
            </div>
          ) : (
            <button type="button" className="dir-launch" aria-label={ko ? "전체 검색" : "Search portfolio"}
              onClick={() => openGroup("all", true)}>
              <DirectoryIcon name="search" /><span>{ko ? "전체 검색" : "Search portfolio"}</span>
            </button>
          )}
        </div>
        {open && (
          <>
            <span role="status" className="skill-announcement">
              {ko ? `검색 결과 ${results.length}개` : `${results.length} result${results.length === 1 ? "" : "s"}`} {item?.title}
            </span>
            {item ? (
              <div className="dir-columns">
                <div className="dir-results" ref={list}>
                  <div className="dir-caption">
                    <span>{group === "all" ? ko ? "전체" : "All" : groups[group][l]} {results.length}</span>
                    {group !== "all" && <button type="button" onClick={() => openGroup("all")}>{ko ? "전체 보기" : "All results"}</button>}
                  </div>
                  {visible.map(row => (
                    <button type="button" key={row.key} className="dir-row" data-target={"row-" + row.key}
                      aria-controls={id + "-detail"} aria-pressed={currentKey === row.key}
                      onClick={e => { rowTop.current = e.currentTarget.getBoundingClientRect().top; show(row); }}>
                      {emblem(row)}
                      <span><strong>{row.title}</strong><small>{stringsForRow(row, group)}</small></span>
                      <ArrowRight />
                    </button>
                  ))}
                  {pages > 1 && <div className="dir-pages">
                    <button type="button" aria-label={ko ? "이전 결과" : "Previous results"} disabled={!current}
                      onClick={() => { pending.current = "list"; set({ ...reset, term, group, page: current - 1 }); }}><ArrowRight /></button>
                    <span>{current + 1} / {pages}</span>
                    <button type="button" aria-label={ko ? "다음 결과" : "Next results"} disabled={current + 1 >= pages}
                      onClick={() => { pending.current = "list"; set({ ...reset, term, group, page: current + 1 }); }}><ArrowRight /></button>
                  </div>}
                </div>
                {detailContent(item)}
              </div>
            ) : <div className="dir-empty">
              <p>{ko ? "일치하는 항목이 없습니다." : "No matching entries."}</p>
              <button type="button" onClick={() => openGroup("all", true)}>{ko ? "전체 다시 보기" : "Show everything"} <ArrowRight /></button>
            </div>}
          </>
        )}
      </div>}
      {!open && children?.(entry => show(entry))}
    </>
  );
}

function stringsForRow(row: DirectoryEntry, filter: Filter) {
  return [filter === "all" || (row.group !== "project" && row.group !== "skill") ? row.label : "",
    row.subtitle || row.period].filter(Boolean).join(" · ");
}
