"use client";

import Link from "next/link";
import { useId, useRef, type CSSProperties } from "react";
import { projectName, statusLabel } from "@/lib/presentation";
import type { projectOrbit, skillRoute } from "@/lib/tech-atlas";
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

function orbitPoint(i: number, n: number) {
  const angle = i * Math.PI * 2 / n - (n === 2 ? 0 : Math.PI / 2);
  return [Math.round(263 * Math.cos(angle)), Math.round(209 * Math.sin(angle))];
}

function Dial({ count, current }: { count: number; current: number }) {
  const id = useId();
  const [x, y] = orbitPoint(current, count);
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
      <path d={`M0 0L${x} ${y}`} stroke="#ffd58a" strokeWidth="2.5" />
      <circle cx={x * .74} cy={y * .74} r="4" fill="#fff1ae" stroke="#ffbb71" />
      {[-1, 1].map((d) => <g key={d} transform={`scale(${d})`}>
        <path d="M-247-161v22m-11-11h22M266-132v11m-5.5-5.5h11" stroke="#ffdc91" strokeWidth="2" />
        <circle cx="183" cy="150" r="3.5" fill="#eac38a" />
      </g>)}
    </svg>
  );
}

export function ProjectOrbit({ data, choose, lang, onMap, onCompare }: Journey & {
  data: NonNullable<ReturnType<typeof projectOrbit>>;
  choose: (choice: { project: string; skill?: string }) => void;
  onMap: (skill: Technology) => void;
}) {
  const ko = lang === "ko";
  const { options, project, index, skill, skills, note, others } = data;
  const name = projectName(project, lang);
  const body = (lang === "en" && project.key_contributions_en) || project.key_contributions || projectSummary(project, lang);
  const role = projectRole(project, lang);
  const page = Math.floor(skills.indexOf(skill) / 7);
  const visible = skills.slice(page * 7, (page + 1) * 7);
  const change = (id: string) => choose({ project: id });

  return (
    <div className="orbit-view">
      <div className="orbit-heading">
        <div className="orbit-meta"><span>{statusLabel(project.status, lang)}</span>{role}</div>
        <h3><Picker label={ko ? "궤도 프로젝트 선택" : "Orbit project"} selected={project.id}
          items={options.map((p) => ({ id: p.id, name: projectName(p, lang) }))} onChange={change} /></h3>
      </div>
      <div className="orbit-figure">
        <div className="orbit-sky" role="group" aria-label={ko ? `${name}에 쓴 기술` : `Skills in ${name}`}>
          <Dial count={visible.length} current={visible.indexOf(skill)} />
          <Link key={project.id} className="orbit-focus" data-art={project.slug} href={projectPath(project, lang)}
            aria-label={name} data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
            <ProjectCover project={project} />
          </Link>
          {visible.map((t, i) => {
            const [x, y] = orbitPoint(i, visible.length);
            return (
              <button type="button" key={t.id} className="orbit-planet" title={t.name} aria-label={t.name}
                data-upper={y < 0 || undefined}
                style={{ left: `${50 + x / 7.2}%`, top: `${50 + y / 6}%` }}
                aria-pressed={t.id === skill.id} onClick={() => choose({ project: project.id, skill: t.id })}>
                <SkillGlass tech={t} /><span>{compact(t)}</span>
              </button>
            );
          })}
        </div>
        <Steps labels={ko ? ["이전 기술 묶음", "다음 기술 묶음"] : ["Previous skills", "Next skills"]}
          index={page} length={Math.ceil(skills.length / 7)}
          onPick={(p) => choose({ project: project.id, skill: skills[p * 7].id })} />
      </div>
      <div className="orbit-copy">
        {body && <p>{body}</p>}
        <div className="orbit-record">
          <h4 aria-live="polite"><SkillGlass tech={skill} />{skill.name}</h4>
          {note && note !== body && <p>{note}</p>}
          {!others.length && !note && <p>{ko ? "공개 프로젝트 중 이 작품에만 연결된 기술입니다."
            : "This is the only public project linked to this skill."}</p>}
          {others.length > 0 && (
            <div className="orbit-peers">
              <span>{ko ? "같은 기술을 쓴 프로젝트" : "Also built with this skill"}</span>
              {others.map((other) => (
                <button key={other.id} type="button" onClick={() => onCompare(skill, project.id, other.id)}>
                  <ProjectCover project={other} />
                  <strong>{projectName(other, lang)}</strong>
                  <span>{ko ? "비교" : "Compare"} <ArrowRight /></span>
                </button>
              ))}
            </div>
          )}
          <div className="orbit-links">
            <button type="button" onClick={() => onMap(skill)}>
              {ko ? "기술 지도" : "Skill map"} <ArrowRight />
            </button>
            <Link href={projectPath(project, lang)} data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
              {ko ? "프로젝트 상세" : "Project details"} <ArrowRight />
            </Link>
          </div>
        </div>
        <Steps labels={ko ? ["이전 궤도 프로젝트", "다음 궤도 프로젝트"] : ["Previous project", "Next project"]}
          index={index} length={options.length} onPick={(n) => change(options[n].id)} />
      </div>
      <span className="skill-announcement" role="status">{name} · {skill.name}</span>
    </div>
  );
}

function Station({ project, lang }: { project: Project; lang: Locale }) {
  return (
    <Link href={projectPath(project, lang)} className="route-station" aria-haspopup="dialog"
      data-project-origin="tech" scroll={false}>
      <ProjectCover project={project} />
      <strong>{projectName(project, lang)} <ArrowRight /></strong>
    </Link>
  );
}

export function SkillRoute({ data, setChoice, pageIndex, lang, onCompare }: Journey & {
  data: NonNullable<ReturnType<typeof skillRoute>>;
  setChoice: (choice: { line: string; page?: number }) => void;
  pageIndex: number;
}) {
  const ko = lang === "ko";
  const panel = useRef<HTMLDivElement>(null);
  const { skill, stops, lines, index } = data;
  const pages = Math.ceil(stops.length / 4);
  const page = Math.min(pageIndex, pages - 1);
  const visible = stops.slice(page * 4, (page + 1) * 4);
  const changes = visible.some((s) => s.transfer);
  const change = (line: string) => setChoice({ line });
  const openTransfer = (line: string) => {
    change(line);
    requestAnimationFrame(() => {
      const picker = panel.current?.querySelector<HTMLSelectElement>(".line-head select");
      picker?.focus({ preventScroll: true });
      panel.current?.scrollIntoView({ block: "start", behavior: "instant" });
    });
  };
  return (
    <div className="line-view" ref={panel}>
      <div className="line-head">
        <h3>
          <span className="line-symbol" aria-hidden="true">
            <svg viewBox="0 0 40 40" width="35" height="35" fill="none" stroke="currentColor" strokeWidth="2.2">
              <rect x="9" y="5" width="22" height="24" rx="6" /><path d="M9 17h22M20 5v12M15 29l-4 6M25 29l4 6M13 33h14" />
              <circle cx="15" cy="23" r="1" /><circle cx="25" cy="23" r="1" />
            </svg>
          </span>
          <Picker items={lines} label={ko ? "기술 노선 선택" : "Choose skill route"} selected={skill.id} onChange={change} />
        </h3>
        <span aria-live="polite">{ko ? `프로젝트 ${stops.length}개` : `${stops.length} projects`}</span>
        <Steps labels={ko ? ["이전 노선", "다음 노선"] : ["Previous route", "Next route"]}
          index={index} length={lines.length} onPick={(i) => change(lines[i].id)} />
      </div>
      <div className="line-grid" data-changes={changes || undefined}
        style={{ "--stops": visible.length } as CSSProperties} role="group"
        aria-label={ko ? `${skill.name} 노선` : `${skill.name} route`}>
        {visible.map(({ project, transfer }, i) => (
          <div className="line-stop" key={project.id} data-branch={i}>
            <div className="line-origin">
              <Station project={project} lang={lang} />
              <span className="line-dot" data-interchange={!!transfer || undefined} aria-hidden="true" />
            </div>
            {transfer && (
              <div className="line-transfer">
                <svg className="line-curve" viewBox="0 0 100 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
                  <path d="M0 0 V19 Q0 31 14 37 L86 65 Q100 71 100 83 V100" vectorEffect="non-scaling-stroke" />
                  <path d="M0 0H100" vectorEffect="non-scaling-stroke" />
                  <path d="M0 0 V43 Q0 57 7 57 H94 Q100 57 100 71 V100" vectorEffect="non-scaling-stroke" />
                </svg>
                <button type="button" className="line-branch" title={transfer.via.name}
                  aria-label={ko ? `${transfer.via.name} 노선으로 환승` : `Switch to ${transfer.via.name}`}
                  onClick={() => openTransfer(transfer.via.id)}>
                  {compact(transfer.via)} <ArrowRight />
                </button>
                <span className="line-dot" aria-hidden="true" />
                <Station project={transfer.next} lang={lang} />
              </div>
            )}
          </div>
        ))}
      </div>
      <div className="line-foot">
        <div className="line-legend">
          <span>{ko ? "프로젝트" : "Project"}</span>
          {changes && <span>{ko ? "환승역" : "Transfer"}</span>}
        </div>
        <Steps labels={ko ? ["이전 역 묶음", "다음 역 묶음"] : ["Previous stops", "Next stops"]}
          index={page} length={pages} onPick={(next) => setChoice({ line: skill.id, page: next })} />
        <button type="button" onClick={() => onCompare(skill, visible[0].project.id, (visible[1] ?? stops[0]).project.id)}>
          {ko ? "이 노선에서 비교하기" : "Compare on this route"} <ArrowRight />
        </button>
      </div>
    </div>
  );
}
