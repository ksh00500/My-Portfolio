"use client";

import Link from "next/link";
import { useLayoutEffect, useMemo, useRef, type CSSProperties } from "react";
import { ProjectCover } from "./SkillProject";
import { Mark } from "./StackMark";
import { compact } from "./SkillJourneys";
import { TechEvidencePanel } from "./TechEvidencePanel";
import { projectInk } from "./ConnectionPaths";
import { projectName } from "@/lib/presentation";
import { mindBranches } from "@/lib/tech-atlas";
import type { Atlas, Pair } from "@/lib/stack-connections";
import type { Locale, TechnologyContext } from "@/lib/types";

type Props = {
  atlas: Atlas;
  data: Pair;
  lang: Locale;
  all: boolean;
  matches: Set<string>;
  contexts: TechnologyContext[];
  onProject: (id: string) => void;
  onSkill: (project: string, skill: string) => void;
};

type Point = {x: number; y: number};
function connector(a: Point, b: Point, vertical: boolean) {
  if (vertical) {
    const r = Math.max(0, Math.min(17, b.x - a.x, b.y - a.y));
    return `M${a.x} ${a.y} V${b.y-r} Q${a.x} ${b.y} ${a.x+r} ${b.y} H${b.x}`;
  }
  // Leave a clear column for the skill name below the centre of the map.
  const dx = b.x - a.x;
  return `M${a.x} ${a.y} C${a.x+dx*.8} ${a.y} ${b.x-dx*.33} ${b.y} ${b.x} ${b.y}`;
}

export function ProjectMindMap({atlas, data, lang, all, matches, contexts, onProject, onSkill}: Props) {
  const ko = lang === "ko";
  const {skill, project} = data;
  const field = useRef<HTMLDivElement>(null);
  // Keep the model order stable. Only explicit edges may join a project to a skill.
  const branches = useMemo(() => mindBranches(atlas, atlas.techs, all ? undefined : skill.id), [atlas, all, skill.id]);
  const independent = all ? atlas.projects.filter(p => !atlas.byProject.get(p.id)?.length) : [];
  const vertical = branches.length > 6;
  const label = all ? ko ? "전체 프로젝트" : "All projects" : skill.name;
  const count = all ? atlas.projects.length : matches.size;
  useLayoutEffect(() => {
    const root = field.current!;
    const hub = root.querySelector<HTMLElement>(".map-seed")!;
    const lines = root.querySelectorAll<SVGPathElement>("path[data-edge]");
    const targets = root.querySelectorAll<HTMLElement>(".map-branch .skill-cover");
    const draw = () => {
      const box = root.getBoundingClientRect();
      const mobile = getComputedStyle(root).getPropertyValue("--tree").trim() === "1";
      const midpoint = (node: HTMLElement) => {
        const r = node.getBoundingClientRect();
        return { x: r.left - box.left + r.width / 2, y: r.top - box.top + r.height / 2 };
      };
      const origin = midpoint(hub);
      targets.forEach((target,i) => {
        const tip = midpoint(target);
        const start = mobile ? origin : {...origin, x: origin.x + Math.sign(tip.x - origin.x) * (hub.offsetWidth / 2 - 2)};
        const edge = target.closest(".map-branch")!.getBoundingClientRect();
        const end = {...tip, x: mobile ? edge.left - box.left - 4 : tip.x - Math.sign(tip.x - origin.x) * (target.offsetWidth / 2 + 8)};
        lines[i].setAttribute("d", connector(start, end, mobile));
        const dot = lines[i].nextElementSibling!;
        dot.setAttribute("cx", String(end.x));
        dot.setAttribute("cy", String(end.y));
      });
    };
    draw();
    const watcher = new ResizeObserver(draw);
    watcher.observe(root);
    watcher.observe(hub);
    root.querySelectorAll(".map-branch").forEach(node => watcher.observe(node));
    return () => watcher.disconnect();
  }, [branches]);

  return <div className="mind-map" tabIndex={-1} role="group" aria-label={label}>
    <div className="map-field" ref={field} data-tree={vertical || undefined} data-single={branches.length === 1 || undefined}>
      <svg className="map-lines" aria-hidden="true">
        {branches.map(({project:p}) => <g key={p.id} color={projectInk(p.slug)}
          data-current={p.id === project.id || undefined} data-related={matches.has(p.id) || undefined}>
          <path key={all ? "all" : skill.id} data-edge="" pathLength={1} />
          <circle r="3.5" />
        </g>)}
      </svg>
      <div className="map-hub">
        <span className="map-seed">
          {all ? <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
            {[3,14].map(x => [3,14].map(y => <rect key={x+"-"+y} x={x} y={y} width="7" height="7" rx="2" />))}
          </svg> : <Mark tech={skill} />}
        </span>
        <div><strong title={label}>{all ? label : compact(skill)}</strong><small>{ko ? `프로젝트 ${count}개` : `${count} project${count===1?"":"s"}`}</small></div>
      </div>
      {branches.map(({project:p,skills},i) => {
        const title = projectName(p, lang);
        const selected = project.id === p.id;
        const side = branches.length > 1 && i % 2 === 0 ? "left" : "right";
        return <div className="map-branch" data-side={side} key={p.id} data-current={selected || undefined}
          style={{"--art":projectInk(p.slug)} as CSSProperties}>
          <button type="button" className="map-project" data-point={"project:"+p.id}
            aria-pressed={selected} aria-label={ko ? title+" 선택" : "Select "+title} onClick={()=>onProject(p.id)}>
            <ProjectCover project={p} small />
            <span>{title}</span>
          </button>
          <Link className="map-open" href={"/"+lang+"/projects/"+encodeURIComponent(p.slug)}
            data-project-origin="tech" scroll={false} aria-haspopup="dialog"
            aria-label={ko ? title+" 상세 보기" : "Open "+title+" details"}>↗</Link>
          <div className="map-leaves">
            {(all ? skills : [skill, ...skills]).map(t => (
              <button key={t.id} type="button" data-point={p.id+"/"+t.id} aria-pressed={t.id === skill.id}
                onClick={() => onSkill(p.id,t.id)}>
                <Mark tech={t}/>{t.name}
              </button>
            ))}
          </div>
        </div>;
      })}
    </div>
    {!!independent.length && <div className="map-independent">
      <span>{ko ? "기술 연결이 없는 프로젝트" : "Projects without linked skills"}</span>
      {independent.map(p => <Link key={p.id} href={"/"+lang+"/projects/"+encodeURIComponent(p.slug)}
        data-project-origin="tech" scroll={false} aria-haspopup="dialog">{projectName(p,lang)} ↗</Link>)}
    </div>}
    <TechEvidencePanel contexts={contexts.filter(c => c.technologyId === skill.id)} lang={lang}/>
  </div>;
}
