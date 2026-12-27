import { useLayoutEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { projectName } from "@/lib/presentation";
import { needsWideNames, projectFolders, type Atlas, type FolderKey, type Pair } from "@/lib/stack-connections";
import type { Locale, Project } from "@/lib/types";
import { compact } from "./SkillJourneys";
import { ProjectCover } from "./SkillProject";
import { ProjectFolder } from "./ProjectFolder";

type Props = {
  id: string; lang: Locale; atlas: Atlas; data: Pair;
  projects: Project[]; matches: Set<string>; all: boolean;
  folder?: FolderKey; folded: FolderKey[]; onFolder: (key: FolderKey) => void;
  expanded: boolean; onExpand: () => void;
  onPick: (id: string) => void; onFind: () => void;
};
type Group = ReturnType<typeof projectFolders>[number];

function FolderRow({ group, lang, matches, active, all, onFolder, open, panelId }: {
  group: Group; lang: Locale; matches: Set<string>; active: string; all: boolean;
  onFolder: Props["onFolder"]; open: boolean; panelId: string;
}) {
  const ko = lang === "ko";
  const total = group.projects.length;
  const linked = group.linked.length;
  const label = group[lang] + (ko ? " " + total + "개" : ", " + total + (total === 1 ? " project" : " projects"));
  return <button type="button" className="folder-row" data-folder={group.key}
    data-current={group.active || undefined} data-cycle="folders" data-point={"folder:" + group.key}
    aria-label={label + (all ? ko ? ", " + linked + "개 연결" : ", " + linked + " linked" : "")}
    aria-expanded={open} aria-controls={panelId} id={panelId + "-heading"}
    onClick={() => onFolder(group.key)}>
    <ProjectFolder kind={group.key}/>
    <span className="folder-copy">
      <span className="folder-title">{group[lang]} <b>{total}</b>
        <span className="folder-glimpse" aria-hidden="true">
          {group.preview.slice(0, 2).map(p => projectName(p, lang)).join(" · ")}
        </span>
      </span>
      {all && <span className="folder-names">{group.preview.map(p =>
        <span key={p.id} data-hit={(all && matches.has(p.id)) || p.id === active || undefined}>
          {ko ? p.name.replace(/\s+\((가칭|MUNGSIL)\)$/, "") : projectName(p, lang)}
        </span>
      )}</span>}
    </span>
    {all && linked > 0 && <span className="folder-links">{ko ? linked + "개 연결" : linked + " linked"}</span>}
    <svg className="folder-arrow" width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  </button>;
}

// The outer grid stays mounted so its row can transition in both directions.
// Keep outgoing content inert, then release it when the actual transition ends.
function FolderPanel({ id, open, render }: {
  id: string; open: boolean; render: () => ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const [retained, setRetained] = useState(open);
  useLayoutEffect(() => {
    if (open) { setRetained(true); return; }
    if (!retained) return;
    const slide = panel.current?.getAnimations?.().find(animation =>
      "transitionProperty" in animation && animation.transitionProperty === "grid-template-rows");
    if (!slide) { setRetained(false); return; }
    let cancelled = false;
    const release = () => { if (!cancelled) setRetained(false); };
    slide.finished.then(release, release);
    return () => { cancelled = true; };
  }, [open, retained]);

  return <div className="folder-panel" id={id} ref={panel} role="region"
    aria-labelledby={id + "-heading"} aria-hidden={!open} inert={!open}>
    <div className="folder-clip">{(open || retained) && render()}</div>
  </div>;
}

// Keep every title in its category. Overflow is local to the row and can
// be explored by a swipe, the edge controls or a keyboard.
function MatchStrip({ children, name, lang, active }: {
  children: ReactNode; name: string; lang: Locale; active?: string;
}) {
  const list = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState(0);
  // An unreadable fragment under an arrow should not look like another item.
  useLayoutEffect(() => {
    const el = list.current!;
    const tiles = el.querySelectorAll<HTMLElement>(".gallery-tile");
    if (!edges) {
      tiles.forEach(t => t.removeAttribute("data-partial"));
      return;
    }
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) {
        entry.target.toggleAttribute("data-partial", entry.intersectionRatio < .98);
      }
    }, { root: el, rootMargin: "0px " + (edges & 2 ? "-27px" : "0px") + " 0px " + (edges & 1 ? "-27px" : "0px"), threshold: .98 });
    tiles.forEach(t => observer.observe(t));
    return () => observer.disconnect();
  }, [edges]);
  useLayoutEffect(() => {
    const el = list.current!;
    function measure() {
      const left = el.scrollLeft > 1;
      const right = el.scrollLeft + el.clientWidth < el.scrollWidth - 1;
      setEdges((left ? 1 : 0) + (right ? 2 : 0));
    }
    function reveal() {
      const tile = el.querySelector<HTMLElement>(".gallery-tile:focus")
        ?? el.querySelector<HTMLElement>('[aria-pressed="true"]');
      if (tile) {
        const left = tile.offsetLeft, right = left + tile.offsetWidth;
        if (left < el.scrollLeft + 30) el.scrollLeft = left - 30;
        else if (right > el.scrollLeft + el.clientWidth - 30) el.scrollLeft = right - el.clientWidth + 30;
      }
      measure();
    }
    reveal();
    const resize = new ResizeObserver(reveal);
    resize.observe(el);
    resize.observe(el.firstElementChild!);
    el.addEventListener("scroll", measure, { passive: true });
    el.addEventListener("focusin", reveal);
    return () => {
      resize.disconnect();
      el.removeEventListener("scroll", measure);
      el.removeEventListener("focusin", reveal);
    };
  }, [active]);
  function shift(direction: number) {
    const el = list.current!;
    // Start with the first name that did not fit, including a partial name.
    const tiles = [...el.querySelectorAll<HTMLElement>(".gallery-tile")];
    const next = direction > 0
      ? tiles.find(t => t.offsetLeft + t.offsetWidth > el.scrollLeft + el.clientWidth - 30)
      : tiles.reverse().find(t => t.offsetLeft < el.scrollLeft + 30);
    const left = !next ? (direction > 0 ? el.scrollWidth : 0) : direction > 0
      ? next.offsetLeft - 30 : next.offsetLeft + next.offsetWidth - el.clientWidth + 30;
    el.scrollTo({ left,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
  }
  const ko = lang === "ko";
  return <div className="match-strip">
    <div className="match-scroll" ref={list} tabIndex={-1}>{children}</div>
    {[-1, 1].map(dir => {
      const prev = dir < 0;
      const label = ko ? (prev ? "이전 프로젝트 보기" : "다음 프로젝트 보기")
        : (prev ? "Show previous projects" : "Show more projects");
      return <button key={dir} type="button" className="match-more" data-prev={prev || undefined}
        hidden={!(edges & (prev ? 1 : 2))} aria-label={name + " " + label} onClick={() => shift(dir)}>
        <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true">
          <path d="m7.5 4.5 5.5 5.5-5.5 5.5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"/>
        </svg>
      </button>;
    })}
  </div>;
}

// Group headings and wrapped names make row heights variable. Window the
// artwork by actual intersections while keeping every title keyboard-accessible.
function useArtwork(count: number, layout: string) {
  const area = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<Set<string>>(new Set());
  useLayoutEffect(() => {
    const el = area.current;
    if (!el || count <= 128) return;
    const observer = new IntersectionObserver(entries => {
      setVisible(previous => {
        const next = new Set(previous);
        for (const { target, isIntersecting } of entries) {
          const id = (target as HTMLElement).dataset.project!;
          if (isIntersecting) next.add(id);
          else next.delete(id);
        }
        return next;
      });
    }, { root: el, rootMargin: "350px 0px" });
    el.querySelectorAll(".gallery-tile").forEach(tile => observer.observe(tile));
    return () => observer.disconnect();
  }, [count, layout]);
  return { area, visible: count > 128 ? visible : null };
}

export function ProjectGallery({ id, lang, atlas, data, projects, matches, all, folder, folded, onFolder, expanded, onExpand, onPick, onFind }: Props) {
  const ko = lang === "ko";
  const { project, skill } = data;
  const groups = useMemo(() => projectFolders(projects, matches, project.id), [projects, matches, project.id]);
  const linked = !all && !expanded;
  const inline = all && !expanded && groups.length > 1;
  const opened = inline ? groups.find(g => g.key === folder) : undefined;
  const overview = inline && !opened;
  const count = overview ? 0 : opened?.projects.length ?? projects.length;
  const small = !expanded && !overview && !linked && count <= 5;
  const names = useMemo(() => new Map(atlas.techs.map(t => [t.id, compact(t)])), [atlas]);
  const mode = linked ? "matches" : inline ? "folders" : expanded ? "expanded" : "detail";
  const layout = [mode, skill.id, all, folder, folded.join()].join("/");
  const { area, visible } = useArtwork(count, layout);
  const [preview, setPreview] = useState<Project | null>(null);
  const inspect = preview && projects.includes(preview) && !overview ? preview : project;
  const linkedToSkill = matches.has(inspect.id);
  const skillName = compact(skill);
  const label = all ? ko ? "전체 프로젝트" : "All projects"
    : ko ? skillName + " 사용 프로젝트" : "Projects using " + skillName;
  const start = (opened && !opened.active ? opened.projects[0] : project).id;
  const wide = useMemo(() => needsWideNames((opened?.projects ?? projects).map(p => projectName(p, lang))), [projects, opened, lang]);

  // Only scroll the local list. The orbit should stay still during navigation.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el || linked) return;
    const selected = el.querySelector<HTMLButtonElement>('.gallery-tile[aria-pressed="true"]');
    if (!selected) { el.scrollTop = 0; return; }
    el.querySelectorAll('.gallery-tile[tabindex="0"]').forEach(b => b.setAttribute("tabindex", "-1"));
    selected.tabIndex = 0;
    const reveal = () => {
      const top = selected.offsetTop - 5;
      const bottom = selected.offsetTop + selected.offsetHeight + 5;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    };
    reveal();
    const resize = new ResizeObserver(reveal);
    resize.observe(el);
    return () => resize.disconnect();
  }, [project.id, layout, area, linked]);

  const content = useMemo(() => {
    const section = (group: Group, inside = false) => {
      const summary = linked ? count <= 4 && group.projects.length <= 2 && groups.length < 4
        : !expanded && group.projects.length <= 5;
      const rowStart = linked ? (group.active ? project.id : group.projects[0].id) : start;
      return <div key={group.key} className="gallery-section" role="group" aria-label={group[lang]}>
        {!inside && <div className="folder-heading">
          <ProjectFolder kind={group.key}/>
          <span className="folder-title">{group[lang]} <b>{group.projects.length}</b></span>
        </div>}
        <div className="gallery-grid" data-wide={wide || undefined} data-summary={summary || undefined}>
          {group.projects.map(p => {
            const title = projectName(p, lang);
            const current = project.id === p.id;
            const match = matches.has(p.id);
            const stack = atlas.byProject.get(p.id) ?? [];
            const skillCount = stack.length;
            const previewStack = summary && skillCount ? stack.slice(0, 3).map(t => names.get(t.technologyId)).join(" · ")
              + (skillCount > 3 ? " +" + (skillCount - 3) : "") : "";
            const action = skillCount ? ko ? title + " 스택 보기" : "Show stack for " + title
              : ko ? title + " 이력 보기" : "View record for " + title;
            return <button type="button" className="gallery-tile" data-cycle="work" key={p.id}
              aria-label={action} aria-pressed={current} title={title}
              data-point={"project:" + p.id} data-match={match || undefined} data-project={p.id}
              aria-describedby={all && match ? id + "-legend" : undefined} tabIndex={rowStart === p.id ? 0 : -1}
              onPointerMove={e => { if (e.pointerType === "mouse") setPreview(p); }}
              onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPreview(p); }}>
              <span className="gallery-icon">
                {(current || !visible || visible.has(p.id)) && <ProjectCover project={p} small />}
                {current && <svg viewBox="0 0 16 16" aria-hidden="true" width="16" height="16">
                  <path d="M4 8l2.6 2.6L12 5.3" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
                </svg>}
              </span>
              <span className="gallery-name">{title}{summary && <small>
                {previewStack || (ko ? "이력 보기" : "View record")}
              </small>}</span>
            </button>;
          })}
        </div>
      </div>;
    };

    if (!inline && !linked) return <div className="gallery-scroll" ref={area}>
      {groups.map(group => section(group))}
    </div>;

    return <div className="folder-index" key={linked ? skill.id : "catalogue"} ref={linked ? area : undefined}
      data-browsing={linked || !!opened || undefined} data-dense={linked && groups.length >= 4 || undefined}>
      {groups.map(group => {
        const open = linked ? !folded.includes(group.key) : group.key === opened?.key;
        const panelId = id + "-" + group.key;
        return <div className="folder-group" key={group.key} data-open={open || undefined}>
          <FolderRow group={group} lang={lang} matches={matches} active={project.id} all={all}
            open={open} panelId={panelId} onFolder={onFolder}/>
          <FolderPanel id={panelId} open={open} render={() => linked ?
            <MatchStrip name={group[lang]} lang={lang} active={group.active ? project.id : undefined}>
              {section(group, true)}
            </MatchStrip> :
            <div className="gallery-scroll" ref={open ? area : undefined}>
              {section(group, true)}
            </div>
          }/>
        </div>;
      })}
    </div>;
  }, [inline, linked, folded, count, expanded, opened, groups, lang, wide, project.id, matches, atlas, ko, all, id, start, visible, names, onFolder, area]);

  return <div className="project-gallery" id={id} role="group" aria-label={label} data-all={all || undefined}>
    <div className="gallery-body" data-mode={mode} data-small={!inline && small || undefined} id={id + "-tiles"}
      onPointerLeave={() => setPreview(null)} onBlur={() => setPreview(null)}
      onClick={event => {
        const tile = (event.target as Element).closest<HTMLButtonElement>(".gallery-tile");
        setPreview(null);
        if (tile) onPick(tile.dataset.project!);
      }}>
      {content}
    </div>
    <div className="gallery-tools">
      <span className="skill-announcement" id={id + "-legend"}>{ko ? skillName + " 사용" : "Uses " + skillName}</span>
      <span className="gallery-legend" data-unlinked={!linkedToSkill || undefined}>
        {linkedToSkill ? ko ? skillName + " 사용" : "Uses " + skillName
          : ko ? skillName + " 연결 없음" : "No " + skillName + " link"}
      </span>
      <strong>{projectName(inspect, lang)}</strong>
      <button type="button" data-point="expand" aria-expanded={expanded} aria-controls={id + "-tiles"}
        onClick={() => { setPreview(null); onExpand(); }}>
        <svg viewBox="0 0 20 20" width="17" height="17" fill="none" stroke="currentColor" strokeWidth="1.7"
          strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={expanded ? "M2 7h5V2M7 7 2 2m16 11h-5v5m0-5 5 5" : "M3 8V3h5m9 9v5h-5M3 3l5 5m9 9-5-5"} />
        </svg>
        {expanded ? ko ? "접기" : "Collapse" : ko ? "모두 펼치기" : "Expand all"}
      </button>
      <button type="button" onClick={onFind} aria-haspopup="dialog" data-point="find">
        <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <circle cx="8" cy="8" r="5.75"/><path d="m12.5 12.5 5 5"/>
        </svg>
        {ko ? "찾기" : "Find"}
      </button>
    </div>
  </div>;
}
