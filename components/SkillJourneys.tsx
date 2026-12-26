"use client";

import Link from "next/link";
import { useId, useRef, type CSSProperties } from "react";
import { projectName, statusLabel } from "@/lib/presentation";
import type { projectOrbit } from "@/lib/tech-atlas";
import { projectExamples } from "@/lib/project-examples";
import { projectSummary, type Locale, type Project, type Technology } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { projectRole } from "./ProjectCard";
import { SkillGlass } from "./SkillBead";
import { ProjectCover } from "./SkillProject";

type Journey = {
  lang: Locale;
  onCompare: (skill: Technology, left: string, right: string) => void;
};

// Keep compact labels on the diagram. The selection and accessible name use
// the complete recorded name, including any grouped technologies.
const shortNames: Record<string, string> = {
  "AWS (EC2 · S3 · RDS · Lambda)": "AWS",
  "Android · Capacitor": "Android",
  "TypeScript · JavaScript": "TS / JS",
  "LightGBM · XGBoost": "LightGBM / XGBoost",
};
const compact = (t: Technology) => shortNames[t.name] ?? t.name;
const projectPath = (project: Project, lang: Locale) => `/${lang}/projects/${encodeURIComponent(project.slug)}`;

function Picker({ label, items, selected, onChange }: {
  label: string;
  items: { id: string; name: string }[];
  selected: string;
  onChange: (id: string) => void;
}) {
  return (
    <label className="journey-picker">
      <span>{items.find((item) => item.id === selected)?.name}</span>
      {items.length > 1 && <>
        <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
          <path d="M3 7l7 7 7-7" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
        </svg>
        <select aria-label={label} value={selected} onChange={(e) => onChange(e.target.value)}>
          {items.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
        </select>
      </>}
    </label>
  );
}

function Steps({ labels, index, length, onPick }: {
  labels: [string, string];
  index: number;
  length: number;
  onPick: (index: number) => void;
}) {
  if (length < 2) return null;
  return (
    <div className="journey-steps">
      <button type="button" aria-label={labels[0]} onClick={() => onPick((index + length - 1) % length)}><ArrowRight /></button>
      <span>{index + 1} / {length}</span>
      <button type="button" aria-label={labels[1]} onClick={() => onPick((index + 1) % length)}><ArrowRight /></button>
    </div>
  );
}

// Align the selected bead with the outbound rail. On a narrow screen the
// rail exits at six o'clock instead of three, without rotating any text.
function orbitPoint(i: number, n: number) {
  const turn = i * Math.PI * 2 / n;
  return {
    "--x": `${50 + 263 * Math.cos(turn) / 7.2}%`,
    "--y": `${50 + 209 * Math.sin(turn) / 6}%`,
    "--mx": `${50 - 263 * Math.sin(turn) / 7.2}%`,
    "--my": `${50 + 209 * Math.cos(turn) / 6}%`,
    "--offset": i < n / 2 ? "-7px" : "7px",
  } as CSSProperties;
}

function Dial() {
  const id = useId();
  return (
    <svg className="orbit-dial" viewBox="-360 -300 720 600" fill="none" aria-hidden="true">
      <defs>
        <radialGradient id={id}>
          <stop stopColor="#72d9e4" stopOpacity=".34" />
          <stop offset="1" stopColor="#306c99" stopOpacity="0" />
        </radialGradient>
      </defs>
      <ellipse rx="334" ry="263" fill={`url(#${id})`} />
      <g stroke="#a1c8ea">
        <ellipse rx="273" ry="218" strokeDasharray="2 6" opacity=".55" />
        <ellipse rx="263" ry="209" strokeWidth="1.5" opacity=".74" />
        <ellipse rx="203" ry="161" opacity=".34" />
        <ellipse rx="309" ry="108" transform="rotate(27)" opacity=".22" />
        <ellipse rx="309" ry="108" transform="rotate(-27)" opacity=".22" />
      </g>
      <g stroke="#ffcf84" transform="scale(1.14 .94)">
        <circle r="145" strokeWidth="1.4" opacity=".9" />
        <circle r="150" opacity=".35" />
        {Array.from({ length: 96 }, (_, i) =>
          <path key={i} transform={`rotate(${i * 3.75})`} d={i % 8 ? "M0-150v4" : "M0-154v13"}
            opacity={i % 8 ? .48 : 1} strokeWidth={i % 8 ? 1 : 2} />)}
      </g>
      <g className="dial-pointer" stroke="#ffd58a" strokeWidth="3">
        <path d="M0 0H263" />
        <circle cx="200" r="4" fill="#fff1ae" />
      </g>
      {[-1, 1].map((d) => <g key={d} transform={`scale(${d})`}>
        <circle cx="183" cy="150" r="3.5" fill="#eac38a" />
      </g>)}
    </svg>
  );
}

function Station({ project, lang, current = false }: { project: Project; lang: Locale; current?: boolean }) {
  const demo = projectExamples.has(project.slug);
  const name = projectName(project, lang);
  return (
    <Link href={projectPath(project, lang)} className="route-station" aria-haspopup="dialog"
      aria-current={current || undefined} data-project-origin="tech" scroll={false}
      aria-label={demo ? lang === "ko" ? `${name} 상세 및 체험` : `${name} details and demo` : name}>
      <span className="station-art">
        <ProjectCover project={project} />
        {demo && <i className="demo-mark" aria-hidden="true" />}
      </span>
      <strong>{name} <ArrowRight /></strong>
    </Link>
  );
}

type OrbitChoice = { project?: string; skill?: string; page?: number };

export function ProjectOrbit({ data, choose, pageIndex, lang, onMap, onCompare }: Journey & {
  data: NonNullable<ReturnType<typeof projectOrbit>>;
  choose: (choice: OrbitChoice) => void;
  pageIndex?: number;
  onMap: (skill: Technology) => void;
}) {
  const ko = lang === "ko";
  const panel = useRef<HTMLDivElement>(null);
  const { options, project, index, skill, skills, note, others, route, lines } = data;
  const name = projectName(project, lang);
  const body = (lang === "en" && project.key_contributions_en) || project.key_contributions || projectSummary(project, lang);
  const role = projectRole(project, lang);
  const skillPage = Math.floor(skills.indexOf(skill) / 7);
  const beads = skills.slice(skillPage * 7, (skillPage + 1) * 7);
  const active = beads.indexOf(skill);
  const stops = route?.stops ?? [];
  const pages = Math.ceil(stops.length / 4);
  const current = stops.findIndex((s) => s.project.id === project.id);
  const page = Math.max(0, Math.min(pageIndex ?? Math.floor(current / 4), pages - 1));
  const visible = stops.slice(page * 4, (page + 1) * 4);
  const transfers = visible.some((s) => s.transfer);
  const demos = visible.some((s) => projectExamples.has(s.project.slug) ||
    (s.transfer && projectExamples.has(s.transfer.next.slug)));
  const availableLines = route ? lines : [skill, ...lines];
  const count = others.length + 1;
  const changeProject = (id: string) => choose({ project: id, skill: skill.id });
  const changeSkill = (id: string) => choose({ skill: id, project: skills.some((s) => s.id === id) ? project.id : undefined });

  function transferAt(station: Project, via: Technology) {
    choose({ project: station.id, skill: via.id });
    requestAnimationFrame(() => {
      const bead = panel.current?.querySelector<HTMLButtonElement>('.orbit-planet[aria-pressed="true"]');
      bead?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  }

  return (
    <div className="orbit-view" ref={panel}>
      <div className="orbit-heading">
        <h3>
          <Picker label={ko ? "궤도 프로젝트 선택" : "Orbit project"} selected={project.id} onChange={changeProject}
            items={options.map((p) => ({ id: p.id, name: projectName(p, lang) }))} />
        </h3>
        <Steps labels={ko ? ["이전 궤도 프로젝트", "다음 궤도 프로젝트"] : ["Previous project", "Next project"]}
          index={index} length={options.length} onPick={(n) => changeProject(options[n].id)} />
      </div>
      <div className="orbit-figure">
        <div className="orbit-sky" role="group" aria-label={ko ? `${name}에 쓴 기술` : `Skills in ${name}`}>
          <Dial />
          <Link className="orbit-focus" data-art={project.slug} href={projectPath(project, lang)}
            aria-label={ko ? `${name} 프로젝트 상세` : `${name} project details`}
            data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
            <ProjectCover project={project} />
          </Link>
          {beads.map((t, i) => {
            const position = (i - active + beads.length) % beads.length;
            const phase = position / beads.length;
            return (
              <button type="button" key={t.id} className="orbit-planet" title={t.name} aria-label={t.name}
                data-upper={phase > .5 || undefined} data-side={beads.length === 7 && (position === 2 || position === 5) || undefined}
                data-north={phase > .25 && phase < .75 || undefined}
                style={orbitPoint(position, beads.length)}
                aria-pressed={t.id === skill.id} onClick={() => changeSkill(t.id)}>
                <SkillGlass tech={t} /><span>{compact(t)}</span>
              </button>
            );
          })}
        </div>
      </div>
      <div className="line-head">
        <span className="line-symbol" aria-hidden="true">
          <svg viewBox="0 0 40 40" width="35" height="35" fill="none" stroke="currentColor" strokeWidth="2.1">
            <rect x="9" y="5" width="22" height="24" rx="6" /><path d="M9 17h22M20 5v12M15 29l-4 6M25 29l4 6M13 33h14" />
            <circle cx="15" cy="23" r="1" /><circle cx="25" cy="23" r="1" />
          </svg>
        </span>
        <h3><Picker items={availableLines.map((t) => ({ id: t.id, name: compact(t) }))}
          label={ko ? "기술 노선 선택" : "Choose skill route"} selected={skill.id} onChange={changeSkill} /></h3>
        <span>{ko ? `프로젝트 ${count}개` : `${count} project${count === 1 ? "" : "s"}`}</span>
      </div>
      {route ? (
        <div className="line-grid" role="group" key={skill.id} aria-label={ko ? `${skill.name} 노선` : `${skill.name} route`}
          data-changes={transfers || undefined} style={{ "--stops": visible.length } as CSSProperties}>
          {visible.map(({ project: stop, transfer }, i) => (
            <div className="line-stop" key={stop.id} data-branch={i} data-current={stop.id === project.id || undefined}>
              <div className="line-origin">
                <Station project={stop} lang={lang} current={stop.id === project.id} />
                <span className="line-dot" data-interchange={!!transfer || undefined} aria-hidden="true" />
              </div>
              {transfer && (
                <div className="line-transfer">
                  <svg className="line-curve" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
                    <path d="M0 0 V21 Q0 36 25 40 L75 60 Q100 65 100 80 V100" vectorEffect="non-scaling-stroke" />
                  </svg>
                  <button type="button" className="line-branch" title={transfer.via.name}
                    aria-label={ko ? `${projectName(stop, lang)}에서 ${transfer.via.name} 노선으로 환승`
                      : `Switch to ${transfer.via.name} at ${projectName(stop, lang)}`}
                    onClick={() => transferAt(stop, transfer.via)}>
                    {compact(transfer.via)} <ArrowRight />
                  </button>
                  <span className="line-dot" aria-hidden="true" />
                  <Station project={transfer.next} lang={lang} />
                </div>
              )}
            </div>
          ))}
        </div>
      ) : (
        <div className="line-end">
          <SkillGlass tech={skill} />
          <p>{ko ? `공개된 프로젝트 중 ${name}에서만 사용한 기술입니다.` : `Only ${name} is linked to this skill.`}</p>
          <button type="button" onClick={() => onMap(skill)}>{ko ? "기술 이력 보기" : "View skill history"} <ArrowRight /></button>
        </div>
      )}
      <div className="orbit-info">
        <Steps labels={ko ? ["이전 기술 묶음", "다음 기술 묶음"] : ["Previous skills", "Next skills"]}
          index={skillPage} length={Math.ceil(skills.length / 7)}
          onPick={(p) => changeSkill(skills[p * 7].id)} />
        <div className="orbit-meta"><span>{statusLabel(project.status, lang)}</span>{role}</div>
        {(note || body) && <p>{note || body}</p>}
        <Link href={projectPath(project, lang)} data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
          {ko ? "프로젝트 상세" : "Project details"} <ArrowRight />
        </Link>
      </div>
      {route && (
        <div className="line-foot">
          <div className="line-legend">
            <span><i aria-hidden="true" />{ko ? "선택한 프로젝트" : "Selected project"}</span>
            {transfers && <span><i className="transfer-mark" aria-hidden="true" />{ko ? "환승" : "Transfer"}</span>}
            {demos && <span><i className="demo-mark" aria-hidden="true" />{ko ? "상세에서 체험" : "Demo in details"}</span>}
          </div>
          <Steps labels={ko ? ["이전 역 묶음", "다음 역 묶음"] : ["Previous stops", "Next stops"]}
            index={page} length={pages} onPick={(next) => choose({ project: project.id, skill: skill.id, page: next })} />
          <div className="line-links">
            <button type="button" onClick={() => onMap(skill)}>
              {ko ? "마인드맵에서 보기" : "See on mind map"} <ArrowRight />
            </button>
            <button type="button" onClick={() => onCompare(skill, project.id, others[0].id)}>
              {ko ? "이 노선에서 비교하기" : "Compare on this route"} <ArrowRight />
            </button>
          </div>
        </div>
      )}
      <span className="skill-announcement" role="status">
        {name} · {skill.name} · {ko ? `프로젝트 ${count}개` : `${count} project${count === 1 ? "" : "s"}`}
      </span>
    </div>
  );
}
