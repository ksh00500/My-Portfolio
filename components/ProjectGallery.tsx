import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { projectName } from "@/lib/presentation";
import { folderDisclosure, folderLayout, needsWideNames, projectFolders, type Atlas, type FolderKey, type FolderSelection, type Pair } from "@/lib/stack-connections";
import type { Locale, Project } from "@/lib/types";
import { compact } from "./SkillJourneys";
import { ProjectCover } from "./SkillProject";
import { ProjectFolder } from "./ProjectFolder";

type Props = {
  id: string; lang: Locale; atlas: Atlas; data: Pair;
  projects: Project[]; matches: Set<string>; all: boolean;
  folder: FolderSelection; onFolder: (key: FolderKey, next: FolderSelection) => void;
  expanded: boolean; onExpand: () => void;
  onPick: (id: string) => void; onFind: () => void;
};
type Group = ReturnType<typeof projectFolders>[number];

function FolderRow({ group, lang, matches, active, all, onFolder, open, next, more, panelId }: {
  group: Group; lang: Locale; matches: Set<string>; active: string; all: boolean;
  onFolder: Props["onFolder"]; open: boolean; next: FolderSelection; more: number; panelId: string;
}) {
  const ko = lang === "ko";
  const total = group.projects.length;
  const linked = group.linked.length;
  const label = group[lang] + (ko ? " " + total + "개" : ", " + total + (total === 1 ? " project" : " projects"));
  return <button type="button" className="folder-row" data-folder={group.key}
    data-current={group.active || undefined} data-cycle="folders" data-point={"folder:" + group.key}
    aria-label={label + (all ? ko ? ", " + linked + "개 연결" : ", " + linked + " linked" : "")}
    aria-describedby={more ? panelId + "-more" : undefined}
    aria-expanded={open} aria-controls={panelId} id={panelId + "-heading"}
    onClick={() => onFolder(group.key, next)}>
    <ProjectFolder kind={group.key}/>
    <span className="folder-copy">
      <span className="folder-title">{group[lang]} <b>{total}</b>
        {!more && <span className="folder-glimpse" aria-hidden="true">
          {group.preview.slice(0, 2).map(p => projectName(p, lang)).join(" · ")}
        </span>}
      </span>
      {all && <span className="folder-names">{group.preview.map(p =>
        <span key={p.id} data-hit={(all && matches.has(p.id)) || p.id === active || undefined}>
          {ko ? p.name.replace(/\s+\((가칭|MUNGSIL)\)$/, "") : projectName(p, lang)}
        </span>
      )}</span>}
    </span>
    {all && linked > 0 && <span className="folder-links">{ko ? linked + "개 연결" : linked + " linked"}</span>}
    {more > 0 && <span className="folder-more" id={panelId + "-more"}>
      {open ? ko ? "접기" : "Show less" : ko ? more + "개 더 보기" : more + " more"}
    </span>}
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

// Measure the space available beside the wheel (or below it on mobile).
function useGalleryWidth() {
  const body = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  useLayoutEffect(() => {
    const el = body.current!;
    setWidth(el.clientWidth);
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return { body, width };
}

// Group headings and wrapped names make row heights variable. Window the
// artwork by actual intersections while keeping every title keyboard-accessible.
function useArtwork(count: number, layout: string, expanded: boolean) {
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
    }, { root: expanded ? el : null, rootMargin: "350px 0px" });
    // Exiting rows are inert. Scrolling past them should not load their artwork.
    el.querySelectorAll(".gallery-tile:not([inert] *)").forEach(tile => observer.observe(tile));
    return () => observer.disconnect();
  }, [count, layout, expanded]);
  return { area, visible: count > 128 ? visible : null };
}

export function ProjectGallery({ id, lang, atlas, data, projects, matches, all, folder, onFolder, expanded, onExpand, onPick, onFind }: Props) {
  const ko = lang === "ko";
  const { project, skill } = data;
  const groups = useMemo(() => projectFolders(projects, matches, project.id), [projects, matches, project.id]);
  const linked = !all && !expanded;
  const { body, width } = useGalleryWidth();
  const count = projects.length;
  const names = useMemo(() => new Map(atlas.techs.map(t => [t.id, compact(t)])), [atlas]);
  const mode = expanded ? "expanded" : linked ? "matches" : "folders";
  const layout = [mode, skill.id, all, width, folder].join("/");
  const { area, visible } = useArtwork(count, layout, expanded);
  const [preview, setPreview] = useState<Project | null>(null);
  const inspect = preview && projects.includes(preview) ? preview : project;
  const linkedToSkill = matches.has(inspect.id);
  const skillName = compact(skill);
  const label = all ? ko ? "전체 프로젝트" : "All projects"
    : ko ? skillName + " 사용 프로젝트" : "Projects using " + skillName;
  // A hidden project must never be the only Tab stop in its group.
  useLayoutEffect(() => {
    if (expanded) return;
    area.current?.querySelectorAll(".folder-group").forEach(group => {
      const first = group.querySelector<HTMLButtonElement>(".gallery-tile");
      if (!first) return;
      const selected = group.querySelector<HTMLButtonElement>('.gallery-tile[aria-pressed="true"]');
      const start = selected && !selected.closest("[inert]") ? selected : first;
      group.querySelectorAll<HTMLButtonElement>('.gallery-tile[tabindex="0"]').forEach(tile => { tile.tabIndex = -1; });
      start.tabIndex = 0;
    });
  }, [area, expanded, layout, project.id]);

  // Only the full-screen grid has its own scroll area.
  useLayoutEffect(() => {
    const el = area.current;
    if (!el || !expanded) return;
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
  }, [project.id, layout, area, expanded]);

  const content = useMemo(() => {
    const section = (group: Group, items: Project[], wide: boolean) => {
      const summary = linked ? count <= 4 && group.projects.length <= 2 && groups.length < 4
        : !expanded && group.projects.length <= 5;
      return <div key={group.key} className="gallery-section" role="group" aria-label={group[lang]}>
        {expanded && <div className="folder-heading">
          <ProjectFolder kind={group.key}/>
          <span className="folder-title">{group[lang]} <b>{group.projects.length}</b></span>
        </div>}
        <div className="gallery-grid" data-wide={wide || undefined} data-summary={summary || undefined}>
          {items.map(p => {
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
              aria-describedby={all && match ? id + "-legend" : undefined} tabIndex={current ? 0 : -1}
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

    const wideTitles = (group: Group) => needsWideNames(group.projects.map(p => projectName(p, lang)));
    if (expanded) return <div className="gallery-scroll" ref={area}>
      {groups.map(group => section(group, group.projects, wideTitles(group)))}
    </div>;

    return <div className="folder-index" key={linked ? skill.id : "catalogue"} ref={area}
      data-browsing={linked || undefined} data-dense={linked && groups.length >= 4 || undefined}>
      {groups.map(group => {
        const items = group.projects;
        const wide = wideTitles(group);
        const { columns, preview } = folderLayout(items.length, width, wide, linked);
        const only = groups.length === 1;
        const { open, focused, next } = folderDisclosure(folder, group.key, linked ? !preview : only, only);
        const panelId = id + "-" + group.key;
        return <div className="folder-group" key={group.key} data-open={open || undefined}
          data-revealed={focused || undefined} style={{ "--columns": columns } as CSSProperties}>
          <FolderRow group={group} lang={lang} matches={matches} active={project.id} all={all}
            open={open} next={next} panelId={panelId} more={preview ? items.length - preview : 0} onFolder={onFolder}/>
          <div className={linked ? "linked-projects" : "catalogue-projects"}>
            {preview > 0 && section(group, items.slice(0, preview), wide)}
            <FolderPanel id={panelId} open={open} render={() =>
              section(group, preview ? items.slice(preview) : items, wide)
            }/>
          </div>
        </div>;
      })}
    </div>;
  }, [linked, folder, width, count, expanded, groups, lang, project.id, matches, atlas, ko, all, id, visible, names, onFolder, area]);

  return <div className="project-gallery" id={id} role="group" aria-label={label} data-all={all || undefined}>
    <div className="gallery-body" data-mode={mode} ref={body} id={id + "-tiles"}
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
