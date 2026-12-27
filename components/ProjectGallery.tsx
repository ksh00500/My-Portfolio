import { useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { projectName } from "@/lib/presentation";
import { galleryLayout, type Atlas, type Pair } from "@/lib/stack-connections";
import type { Locale } from "@/lib/types";
import { compact } from "./SkillJourneys";
import { ProjectCover } from "./SkillProject";

type Props = {
  id: string; lang: Locale; atlas: Atlas; data: Pair;
  projects: Atlas["projects"]; matches: Set<string>; all: boolean;
  onPick: (id: string) => void; onFind: () => void;
};

// Retain a real, named button for each project so End, arrow navigation
// and assistive technology work even when its artwork is far offscreen.
function useArtworkWindow(count: number, columns: number, dense: boolean) {
  const grid = useRef<HTMLDivElement>(null);
  const [row, setRow] = useState(0);
  const rows = dense ? 8 : 4;
  useLayoutEffect(() => {
    const area = grid.current!;
    if (count <= 128) return;
    const total = Math.ceil(count / columns);
    const update = () => setRow(Math.floor(total * area.scrollTop / area.scrollHeight));
    update();
    area.addEventListener("scroll", update, { passive: true });
    return () => area.removeEventListener("scroll", update);
  }, [count, columns, dense]);
  return { grid, start: count <= 128 ? 0 : (row - rows) * columns,
    end: count <= 128 ? count : (row + 2 * rows + 1) * columns };
}

export function ProjectGallery({ id, lang, atlas, data, projects, matches, all, onPick, onFind }: Props) {
  const ko = lang === "ko";
  const { project, skill } = data;
  const [names, setNames] = useState(false);
  const [preview, setPreview] = useState<Atlas["projects"][number] | null>(null);
  const inspect = preview ?? project;
  const linkedToSkill = matches.has(inspect.id);
  const layout = galleryLayout(projects.length);
  const dense = layout.dense && !names;
  const columns = dense ? layout.columns : Math.min(5, layout.columns);
  const { grid, start, end } = useArtworkWindow(projects.length, columns, dense);
  const skillName = compact(skill);
  const label = all ? ko ? "전체 프로젝트" : "All projects"
    : ko ? skillName + " 사용 프로젝트" : "Projects using " + skillName;

  // Search, history and the project menu can select an offscreen tile.
  // Move only the inner grid. Never move the surrounding page to its last row.
  useLayoutEffect(() => {
    const area = grid.current!;
    const selected = area.querySelector<HTMLButtonElement>('button[aria-pressed="true"]');
    if (!selected) return;
    const reveal = () => {
      const top = selected.offsetTop - 5;
      const bottom = selected.offsetTop + selected.offsetHeight + 5;
      if (top < area.scrollTop) area.scrollTop = top;
      else if (bottom > area.scrollTop + area.clientHeight) area.scrollTop = bottom - area.clientHeight;
    };
    area.querySelectorAll("button[tabindex='0']").forEach(b => b.setAttribute("tabindex", "-1"));
    selected.tabIndex = 0;
    reveal();
    const resize = new ResizeObserver(reveal);
    resize.observe(area);
    return () => resize.disconnect();
  }, [project.id, skill.id, columns, all, dense, grid]);

  const tiles = useMemo(() => projects.map((p, i) => {
    const title = projectName(p, lang);
    const short = ko ? (title.replace(/\s+\((가칭|MUNGSIL)\)$/, "")
      .replace(/^개인 포트폴리오 사이트$/, "개인 포트폴리오")
      .replace(/^포트폴리오 AWS 고도화$/, "AWS 고도화")) : title;
    const current = project.id === p.id;
    const match = matches.has(p.id);
    const linked = atlas.byProject.get(p.id)?.length;
    const action = linked ? ko ? title + " 스택 보기" : "Show stack for " + title
      : ko ? title + " 이력 보기" : "View record for " + title;
    return <button type="button" className="gallery-tile" data-cycle="work" key={p.id}
      aria-label={action} aria-pressed={current} title={title}
      data-point={"project:" + p.id} data-match={match || undefined}
      aria-describedby={all && match ? id + "-legend" : undefined}
      tabIndex={current ? 0 : -1}
      onPointerEnter={e => { if (e.pointerType === "mouse") setPreview(p); }}
      onFocus={e => { if (e.currentTarget.matches(":focus-visible")) setPreview(p); }}
      data-index={i}>
      {(current || (i >= start && i < end)) && <>
        <span className="gallery-icon">
          <ProjectCover project={p} />
          {current && <svg viewBox="0 0 16 16" aria-hidden="true" width="16" height="16">
            <path d="M4 8l2.6 2.6L12 5.3" fill="none" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
          </svg>}
        </span>
        {!dense && <span className="gallery-name">{short}</span>}
      </>}
    </button>;
  }), [projects, project.id, lang, matches, atlas, ko, all, id, dense, start, end]);

  return <div className="project-gallery" id={id} role="group" aria-label={label} data-all={all || undefined}>
    <div className="gallery-grid" data-dense={dense || undefined} ref={grid}
      data-columns={columns} style={{ "--cols": columns } as CSSProperties}
      onPointerLeave={() => setPreview(null)} onBlur={() => setPreview(null)}
      onClick={event => {
        const tile = (event.target as Element).closest<HTMLButtonElement>("button[data-index]");
        if (!tile) return;
        setPreview(null);
        onPick(projects[Number(tile.dataset.index)].id);
      }}>
      {tiles}
    </div>
    <div className="gallery-tools">
      <span className="skill-announcement" id={id + "-legend"}>{ko ? skillName + " 사용" : "Uses " + skillName}</span>
      <span className="gallery-legend" data-unlinked={!linkedToSkill || undefined}>
        {linkedToSkill ? ko ? skillName + " 사용" : "Uses " + skillName
          : ko ? skillName + " 연결 없음" : "No " + skillName + " link"}
      </span>
      <strong>{projectName(inspect, lang)}</strong>
      {layout.dense && <button type="button" aria-pressed={names} onClick={() => setNames(!names)}>
        <svg viewBox="0 0 20 20" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" aria-hidden="true">
          <path d="M3 5h1m3 0h10M3 10h1m3 0h10M3 15h1m3 0h10"/>
        </svg>
        {ko ? "이름" : "Names"}
      </button>}
      <button type="button" onClick={onFind} aria-haspopup="dialog" data-point="find">
        <svg width="17" height="17" viewBox="0 0 20 20" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round">
          <circle cx="8" cy="8" r="5.75"/><path d="m12.5 12.5 5 5"/>
        </svg>
        {ko ? "찾기" : "Find"}
      </button>
    </div>
  </div>;
}
