import { useId, useLayoutEffect, useMemo, useRef, useState } from "react";
import { projectResults, type Atlas, type Pair } from "@/lib/stack-connections";
import { projectName } from "@/lib/presentation";
import type { Locale } from "@/lib/types";
import { ProjectCover } from "./SkillProject";
import { compact, Steps } from "./SkillJourneys";

export type Scope = "all" | "related";

export function ProjectFinder({ atlas, data, matches, initial, onClose, onPick, lang }: {
  atlas: Atlas; data: Pair; matches: Atlas["projects"]; initial: Scope;
  onClose: () => void; onPick: (id: string) => void; lang: Locale;
}) {
  const ko = lang === "ko";
  const id = useId();
  const [scope, setScope] = useState(initial);
  const [term, setTerm] = useState("");
  const [page, setPage] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const projects = scope === "all" ? atlas.projects : matches;
  const results = useMemo(() => projectResults(atlas, projects, term, page), [atlas, projects, term, page]);
  const names = useMemo(() => new Map(atlas.techs.map(t => [t.id, compact(t)])), [atlas]);
  const title = ko ? "프로젝트 찾기" : "Find a project";
  const placeholder = ko ? "프로젝트명 또는 기술 검색" : "Project or skill name";
  useLayoutEffect(() => {
    const panel = dialog.current!;
    panel.showModal();
    input.current?.focus({preventScroll:true});
    return () => panel.close();
  }, []);
  useLayoutEffect(() => { if (list.current) list.current.scrollTop = 0; }, [scope, term, page]);
  function choose(id: string) {
    dialog.current?.close();
    onClose();
    onPick(id);
  }
  return <dialog ref={dialog} className="flow-finder" aria-labelledby={id}
    onCancel={e => { e.preventDefault(); onClose(); }}
    onClick={e => { if (e.target === e.currentTarget) onClose(); }}>
    <div className="finder-body">
      <header>
        <h3 id={id}>{title}</h3>
        <button type="button" aria-label={ko ? "프로젝트 찾기 닫기" : "Close project finder"} onClick={onClose}>
          <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24"><path d="M5 5L19 19M5 19L19 5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" /></svg>
        </button>
      </header>
      <input ref={input} type="search" value={term} aria-label={placeholder} placeholder={placeholder}
        onChange={e => { setTerm(e.currentTarget.value); setPage(0); }}
        onKeyDown={e => {
          if (e.key === "Enter" && !e.nativeEvent.isComposing && results.total === 1) {
            e.preventDefault();
            choose(results.items[0].id);
          }
        }} />
      <div className="finder-tabs">
        {(["related", "all"] as const).map(kind => <button key={kind} type="button" aria-pressed={scope === kind}
          onClick={() => { setScope(kind); setPage(0); }}>
          <span>{kind === "all" ? ko ? "전체" : "All" : compact(data.skill)}</span>
          <b>{kind === "all" ? atlas.projects.length : matches.length}</b>
        </button>)}
        <span role="status">{ko ? results.total + "개" : results.total + " found"}</span>
      </div>
      <div ref={list} className="finder-items">
        {!results.total && <div className="finder-empty">
          <p>{ko ? "검색 결과가 없습니다." : "No matching projects."}</p>
          <button type="button" onClick={() => { setTerm(""); input.current?.focus(); }}>
            {ko ? "검색어 지우기" : "Clear search"}
          </button>
        </div>}
        {results.items.map(p => {
          const skills = atlas.byProject.get(p.id) ?? [];
          const current = data.project.id === p.id;
          return <button type="button" key={p.id} onClick={() => choose(p.id)} aria-current={current || undefined}>
            <ProjectCover project={p} />
            <span><strong>{projectName(p, lang)}</strong>
              <small>{skills.length
                ? skills.slice(0, 4).map(t => names.get(t.technologyId)).join(" · ") + (skills.length > 4 ? " +" + (skills.length - 4) : "")
                : ko ? "이력 보기" : "View record"}</small>
            </span>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"
              strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={current ? "M4 12l5 5L20 6" : "M10 6l6 6-6 6"} />
            </svg>
          </button>;
        })}
      </div>
      <Steps labels={ko ? ["검색 결과 이전 페이지", "검색 결과 다음 페이지"] : ["Previous results", "Next results"]}
        length={results.pages} index={results.page} onPick={setPage} />
    </div>
  </dialog>;
}
