"use client";

import Link from "next/link";
import { useId, useLayoutEffect, useRef } from "react";
import { projectName, statusLabel } from "@/lib/presentation";
import { projectExamples } from "@/lib/project-examples";
import type { projectOrbit } from "@/lib/tech-atlas";
import { projectSummary, type Locale, type Project, type Technology } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { ProjectArtwork } from "./ProjectArtwork";
import { projectRole } from "./ProjectCard";
import type { ConnectionState } from "@/lib/stack-connections";
import type { DirectoryEntry } from "@/lib/portfolio-directory";
import { DirectoryIcon } from "./PortfolioDirectory";
import { SkillIcon } from "./SkillBead";

// Keep existing view URLs and tab state. Only the compact button uses a short
// name. The menu, tooltip and live announcement retain the complete record.
const shortNames: Record<string, string> = {
  "AWS (EC2 · S3 · RDS · Lambda)": "AWS",
  "Android · Capacitor": "Android",
  "TypeScript · JavaScript": "TS / JS",
};
export const compact = (t: Technology) => shortNames[t.name] ?? t.name;
const projectPath = (project: Project, lang: Locale) => `/${lang}/projects/${encodeURIComponent(project.slug)}`;

export function Picker({ label, items, selected, onChange, description }: {
  label: string;
  items: { id: string; name: string; short?: string }[];
  selected: string;
  onChange: (id: string) => void;
  description?: string;
}) {
  const current = items.find((item) => item.id === selected);
  if (items.length < 2) return <span>{current?.name}</span>;
  return (
    <label className="journey-picker" title={current?.name}>
      <span aria-hidden="true">{current?.short ?? current?.name}</span>
      <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true">
        <path d="M4 7l6 6 6-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
      </svg>
      <select aria-label={label} aria-describedby={description} value={selected} onChange={(e) => onChange(e.target.value)}>
        {items.map((item) => <option value={item.id} key={item.id}>{item.name}</option>)}
      </select>
    </label>
  );
}

export function Steps({ labels, index, length, onPick }: {
  labels: [string, string];
  index: number;
  length: number;
  onPick: (index: number) => void;
}) {
  if (length < 2) return null;
  return (
    <div className="journey-steps">
      <button type="button" data-point={labels[0]} aria-label={labels[0]} onClick={() => onPick((index + length - 1) % length)}><ArrowRight /></button>
      <span>{index + 1} / {length}</span>
      <button type="button" data-point={labels[1]} aria-label={labels[1]} onClick={() => onPick((index + 1) % length)}><ArrowRight /></button>
    </div>
  );
}

export function Demo({ lang }: { lang: Locale }) {
  return <span className="demo-label">{lang === "ko" ? "체험" : "Demo"}</span>;
}

const maxTransfers = 12;
type Transfer = { project: string; skill: string; page: number; stop: string; top: number };
export type OrbitChoice = { project?: string; skill?: string; page?: number; trail?: Transfer[]; connection?: ConnectionState };

export function ProjectOrbit({ data, choose, choice, lang, onMap, records, showRecord }: {
  data: NonNullable<ReturnType<typeof projectOrbit>>;
  choose: (choice: OrbitChoice) => void;
  choice: OrbitChoice;
  records: DirectoryEntry[];
  showRecord: (item: DirectoryEntry) => void;
  lang: Locale;
  onMap: (skill: Technology) => void;
}) {
  const ko = lang === "ko";
  const panel = useRef<HTMLDivElement>(null);
  const relatedTitle = useRef<HTMLHeadingElement>(null);
  const pendingFocus = useRef<"back" | Transfer | null>(null);
  const id = useId();
  const { trail = [] } = choice;
  const { options, project, index, skill, skills, note, others, route, lines } = data;
  const name = projectName(project, lang);
  const body = (lang === "en" && project.key_contributions_en) || project.key_contributions || projectSummary(project, lang);
  const role = projectRole(project, lang);
  const demo = projectExamples.has(project.slug);
  const skillPage = Math.floor(skills.indexOf(skill) / 7);
  const buttons = skills.slice(skillPage * 7, (skillPage + 1) * 7);
  // The featured project is already on screen. Do not count it twice or
  // show a project that is connected only through an unrelated skill.
  const matches = route?.stops.filter((s) => s.project.id !== project.id) ?? [];
  const pages = Math.ceil(matches.length / 3);
  const page = Math.max(0, Math.min(choice.page ?? 0, pages - 1));
  const visible = matches.slice(page * 3, (page + 1) * 3);
  const previous = trail.at(-1);
  const priorSkill = lines.find((t) => t.id === previous?.skill);
  const availableLines = route ? lines : [skill, ...lines];
  const total = others.length + 1;
  const count = ko ? `다른 프로젝트 ${others.length}개` : `${others.length} other project${others.length === 1 ? "" : "s"}`;
  const changeProject = (id: string) => choose({ project: id, skill: skill.id });

  function changeSkill(id: string) {
    if (id !== skill.id) choose({ skill: id, project: skills.some((s) => s.id === id) ? project.id : undefined });
  }

  function transferAt(stop: Project, via: Technology, button: HTMLButtonElement) {
    const from = { project: project.id, skill: skill.id, page, stop: stop.id, top: button.getBoundingClientRect().top };
    pendingFocus.current = "back";
    choose({ project: stop.id, skill: via.id, trail: [...trail, from].slice(-maxTransfers) });
  }

  function goBack(from: Transfer) {
    pendingFocus.current = from;
    choose({ project: from.project, skill: from.skill, page: from.page, trail: trail.slice(0, -1) });
  }

  useLayoutEffect(() => {
    const target = pendingFocus.current;
    const view = panel.current;
    if (!target || !view) return;
    const button = view.querySelector<HTMLButtonElement>(target === "back"
      ? ".index-back" : `[data-junction="${CSS.escape(target.stop)}"]`);
    const focusTarget = button ?? relatedTitle.current;
    if (!focusTarget) return;
    pendingFocus.current = null;
    if (target === "back" || !button) {
      view.scrollIntoView({ block: "start", behavior: "instant" });
      focusTarget.focus();
      return;
    }
    button.focus({ preventScroll: true });
    const top = Math.max(96, Math.min(target.top, window.innerHeight - button.offsetHeight - 24));
    window.scrollBy({ top: button.getBoundingClientRect().top - top, behavior: "instant" });
  }, [project.id, skill.id, page]);

  return (
    <div className="work-index" ref={panel}>
      <div className="selected-work">
        <div className="work-heading">
          <h3>
            <Picker label={ko ? "프로젝트 선택" : "Choose project"}
              selected={project.id} onChange={changeProject}
              items={options.map((p) => ({ id: p.id, name: projectName(p, lang) }))} />
          </h3>
          <ProjectArtwork slug={project.slug} coverUrl={project.coverUrl} />
        </div>
        <div className="work-role">
          <span data-status={project.status}>{statusLabel(project.status, lang)}</span>{role}
        </div>
        {(note || body) && <p className="work-contribution">{note || body}</p>}
        <div className="work-stack" role="group" aria-label={ko ? `${name}에 쓴 기술` : `Skills in ${name}`}>
          {buttons.map((t) => (
            <button type="button" key={t.id} title={t.name} aria-label={t.name} aria-controls={id}
              aria-pressed={t.id === skill.id} onClick={() => changeSkill(t.id)}>
              <SkillIcon tech={t} />{compact(t)}
            </button>
          ))}
          <Steps labels={ko ? ["이전 기술 묶음", "다음 기술 묶음"] : ["Previous skills", "Next skills"]}
            index={skillPage} length={Math.ceil(skills.length / 7)}
            onPick={(p) => changeSkill(skills[p * 7].id)} />
        </div>
        {records.length > 0 && (
          <div className="work-history">
            {records.map(item => (
              <button type="button" key={item.key} onClick={() => showRecord(item)}>
                <DirectoryIcon name={item.group} />
                <span>{item.title}</span>
                <ArrowRight />
              </button>
            ))}
          </div>
        )}
        <div className="work-bottom">
          <Link href={projectPath(project, lang)} data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
            {demo ? ko ? "상세 및 체험" : "Details and demo" : ko ? "프로젝트 상세" : "Project details"} <ArrowRight />
          </Link>
          <Steps labels={ko ? ["이전 프로젝트", "다음 프로젝트"] : ["Previous project", "Next project"]}
            index={index} length={options.length} onPick={(n) => changeProject(options[n].id)} />
        </div>
      </div>
      <div className="related-work" id={id}>
        <div className="related-title">
          <h3 tabIndex={-1} ref={relatedTitle}>
            <SkillIcon tech={skill} />
            <Picker items={availableLines.map((t) => ({ id: t.id, name: t.name, short: compact(t) }))}
              label={ko ? "기술 선택" : "Choose skill"} selected={skill.id}
              onChange={changeSkill} description={`${id}-count`} />
          </h3>
          <span id={`${id}-count`} className={others.length ? undefined : "skill-announcement"}>{count}</span>
          {previous && priorSkill && (
            <button type="button" className="index-back" onClick={() => goBack(previous)}
              aria-label={ko ? `이전 선택으로 돌아가기, ${priorSkill.name}` : `Back to ${priorSkill.name}`}
              title={ko ? `${priorSkill.name}로 돌아가기` : `Return to ${priorSkill.name}`}>
              <ArrowRight />{ko ? "이전 선택" : "Back"}
            </button>
          )}
        </div>
        {visible.length ? (
          <ul className="related-list" aria-label={ko ? `${skill.name} 관련 프로젝트` : `Other projects using ${skill.name}`}>
            {visible.map(({ project: item, transfer }) => {
              const title = projectName(item, lang);
              const interactive = projectExamples.has(item.slug);
              const description = projectRole(item, lang) || projectSummary(item, lang) || statusLabel(item.status, lang);
              return (
                <li key={item.id}>
                  <Link className="work-link" href={projectPath(item, lang)}
                    aria-label={interactive ? ko ? `${title} 상세 및 체험` : `${title} details and demo`
                      : ko ? `${title} 상세` : `${title} details`}
                    aria-haspopup="dialog" data-project-origin="tech" scroll={false}>
                    <ProjectArtwork slug={item.slug} coverUrl={item.coverUrl} />
                    <span>
                      <strong>{title}{interactive && <Demo lang={lang} />} <ArrowRight /></strong>
                      {description && <span className="related-role">{description}</span>}
                    </span>
                  </Link>
                  {transfer && (
                    <button type="button" className="next-skill" data-junction={item.id}
                      title={ko ? `${transfer.via.name}로 ${projectName(transfer.next, lang)}까지 보기`
                        : `Explore ${projectName(transfer.next, lang)} via ${transfer.via.name}`}
                      aria-label={ko ? `${title}에서 ${transfer.via.name}로 이동`
                        : `Explore ${transfer.via.name} from ${title}`}
                      onClick={(e) => transferAt(item, transfer.via, e.currentTarget)}>
                      {compact(transfer.via)} <ArrowRight />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="index-empty">{ko ? `공개된 프로젝트 중 ${name}에서만 사용한 기술입니다.`
            : `Only ${name} is linked to this skill.`}</p>
        )}
        <Steps labels={ko ? ["이전 관련 프로젝트", "다음 관련 프로젝트"] : ["Previous matches", "Next matches"]}
          index={page} length={pages} onPick={(next) => choose({ project: project.id, skill: skill.id, page: next, trail })} />
        <div className="related-links">
          <button type="button" onClick={() => onMap(skill)}>
            {ko ? `${compact(skill)} 연결 지도 보기` : `View ${compact(skill)} connections`} <ArrowRight />
          </button>
        </div>
      </div>
      <span className="skill-announcement" role="status">
        {name} · {skill.name} · {ko ? `프로젝트 ${total}개` : `${total} project${total === 1 ? "" : "s"}`}
      </span>
    </div>
  );
}
