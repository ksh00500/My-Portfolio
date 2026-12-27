import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { projectName } from "@/lib/presentation";
import { needsWideNames, projectFolders, type Atlas, type FolderKey, type Pair } from "@/lib/stack-connections";
import type { Locale, Project } from "@/lib/types";
import { compact } from "./SkillJourneys";
import { ProjectCover } from "./SkillProject";
import { ProjectFolder } from "./ProjectFolder";

type Props = {
  id: string; lang: Locale; atlas: Atlas; data: Pair;
  projects: Project[]; matches: Set<string>; all: boolean;
  folder?: FolderKey; onFolder: (key?: FolderKey) => void;
  expanded: boolean; onExpand: () => void;
  onPick: (id: string) => void; onFind: () => void;
};
type Group = ReturnType<typeof projectFolders>[number];

function FolderRow({ group, lang, matches, active, all, onFolder }: {
  group: Group; lang: Locale; matches: Set<string>; active: string; all: boolean;
  onFolder: Props["onFolder"];
}) {
  const ko = lang === "ko";
  const total = group.projects.length;
  const linked = group.linked.length;
  const label = group[lang] + (ko ? " " + total + "개" : ", " + total + (total === 1 ? " project" : " projects"));
  return <button type="button" className="folder-row" data-folder={group.key}
    data-current={group.active || undefined} data-cycle="folders" data-point={"folder:" + group.key}
    aria-label={label + (all ? ko ? ", " + linked + "개 연결" : ", " + linked + " linked" : "")}
    onClick={() => onFolder(group.key)}>
    <ProjectFolder kind={group.key}/>
    <span className="folder-copy">
      <span className="folder-title">{group[lang]} <b>{total}</b></span>
      <span className="folder-names">{group.preview.map(p =>
        <span key={p.id} data-hit={(all && matches.has(p.id)) || p.id === active || undefined}>
          {ko ? p.name.replace(/\s+\((가칭|MUNGSIL)\)$/, "") : projectName(p, lang)}
        </span>
      )}</span>
    </span>
    {all && linked > 0 && <span className="folder-links">{ko ? linked + "개 연결" : linked + " linked"}</span>}
    <svg className="folder-arrow" width="19" height="19" viewBox="0 0 20 20" fill="none" aria-hidden="true">
      <path d="m7.5 4.5 5.5 5.5-5.5 5.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  </button>;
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

export function ProjectGallery({ id, lang, atlas, data, projects, matches, all, folder, onFolder, expanded, onExpand, onPick, onFind }: Props) {
  const ko = lang === "ko";
  const { project, skill } = data;
  const groups = useMemo(() => projectFolders(projects, matches, project.id), [projects, matches, project.id]);
  const opened = !expanded && groups.length > 1 ? groups.find(g => g.key === folder) : undefined;
  const overview = !expanded && !opened && groups.length > 1;
  const count = overview ? 0 : opened?.projects.length ?? projects.length;
  const small = !expanded && !overview && count <= 5;
  const names = useMemo(() => new Map(atlas.techs.map(t => [t.id, compact(t)])), [atlas]);
  const mode = overview ? "folders" : expanded ? "expanded" : "detail";
  const layout = [mode, skill.id, all, folder].join("/");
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
    const el = area.current!;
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
  }, [project.id, layout, area]);

  const tiles = useMemo(() => {
    if (overview) return null;
    const sections = opened ? [opened] : groups;
    return sections.map(group => <div key={group.key} className="gallery-section" role="group" aria-label={group[lang]}>
      {!opened && <div className="folder-heading">
        <ProjectFolder kind={group.key}/>
        <span className="folder-title">{group[lang]} <b>{group.projects.length}</b></span>
      </div>}
      <div className="gallery-grid" data-wide={wide || undefined}>
        {group.projects.map(p => {
          const title = projectName(p, lang);
          const current = project.id === p.id;
          const match = matches.has(p.id);
          const stack = atlas.byProject.get(p.id) ?? [];
          const linked = stack.length;
          const previewStack = small && linked ? stack.slice(0, 3).map(t => names.get(t.technologyId)).join(" · ")
            + (linked > 3 ? " +" + (linked - 3) : "") : "";
          const action = linked ? ko ? title + " 스택 보기" : "Show stack for " + title
            : ko ? title + " 이력 보기" : "View record for " + title;
          return <button type="button" className="gallery-tile" data-cycle="work" key={p.id}
            aria-label={action} aria-pressed={current} title={title}
            data-point={"project:" + p.id} data-match={match || undefined} data-project={p.id}
            aria-describedby={all && match ? id + "-legend" : undefined} tabIndex={start === p.id ? 0 : -1}
            onPointerMove={e => { if (e.pointerType === "mouse") setPreview(p); }}
            onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPreview(p); }}>
            <span className="gallery-icon">
              {(current || !visible || visible.has(p.id)) && <ProjectCover project={p} small />}
              {current && <svg viewBox="0 0 16 16" aria-hidden="true" width="16" height="16">
                <path d="M4 8l2.6 2.6L12 5.3" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
              </svg>}
            </span>
            <span className="gallery-name">{title}{small && <small>
              {previewStack || (ko ? "이력 보기" : "View record")}
            </small>}</span>
          </button>;
        })}
      </div>
    </div>);
  }, [overview, opened, groups, lang, wide, project.id, matches, atlas, ko, all, id, start, visible, small, names]);

  return <div className="project-gallery" id={id} role="group" aria-label={label} data-all={all || undefined}>
    <div className="gallery-body" data-mode={mode} data-small={small || undefined} id={id + "-tiles"}>
      {opened && <div className="folder-heading">
        <button type="button" className="folder-return" onClick={() => {setPreview(null); onFolder();}}>
          <svg width="18" height="18" viewBox="0 0 20 20" fill="none" aria-hidden="true">
            <path d="M16 10H4m5.5-6L4 10l5.5 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
          </svg>{ko ? "카테고리" : "Categories"}
        </button>
        <ProjectFolder kind={opened.key}/>
        <span className="folder-title">{opened[lang]} <b>{opened.projects.length}</b></span>
      </div>}
      <div className="gallery-scroll" ref={area}
        onPointerLeave={() => setPreview(null)} onBlur={() => setPreview(null)}
        onClick={event => {
          const tile = (event.target as Element).closest<HTMLButtonElement>(".gallery-tile");
          if (!tile) return;
          setPreview(null);
          onPick(tile.dataset.project!);
        }}>
        {overview ? groups.map(group => <FolderRow key={group.key} group={group} lang={lang}
          matches={matches} active={project.id} all={all} onFolder={onFolder}/>) : tiles}
      </div>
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
