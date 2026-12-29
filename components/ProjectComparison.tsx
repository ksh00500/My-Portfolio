"use client";

import Link from "next/link";
import { useId, useRef } from "react";
import { ArrowRight } from "./ArrowRight";
import { ProjectCover } from "./SkillProject";
import { Mark } from "./StackMark";
import { projectRole } from "./ProjectCard";
import type { compareProjects, ComparisonChoice } from "@/lib/tech-atlas";
import { projectName, statusLabel } from "@/lib/presentation";
import { projectSummary, type Locale, type Technology } from "@/lib/types";

type Pair = NonNullable<ReturnType<typeof compareProjects>>;

function Chevron() {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none">
      <path d="m3 6 5 5 5-5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function Connector() {
  return (
    <svg className="pair-arc" viewBox="0 0 160 100" preserveAspectRatio="none" fill="none" aria-hidden="true">
      <path d="M0 50C64 50 90 50 160 50" />
      <path d="M0 18C74 18 78 50 160 50M0 82C74 82 78 50 160 50" />
      <circle cx="36" cy="50" r="3.5" /><circle cx="73" cy="50" r="2" />
    </svg>
  );
}

export function ProjectComparison({ data, lang, onChange, onExplore }: {
  data: Pair;
  lang: Locale;
  onChange: (choice: ComparisonChoice) => void;
  onExplore: (tech: Technology, project?: string) => void;
}) {
  const ko = lang === "ko";
  const id = useId();
  const picker = useRef<HTMLSelectElement>(null);
  const { skills, skill, options, left, right, common } = data;
  const current = skills.findIndex((t) => t.id === skill.id);
  const chosen = { skill: skill.id, left: left.project.id, right: right.project.id };
  const name = (item: Pair["left"]) => projectName(item.project, lang);

  function changeSkill(choice: ComparisonChoice) {
    onChange(choice);
    requestAnimationFrame(() => {
      const select = picker.current;
      if (!select) return;
      select.focus({ preventScroll: true });
      if (select.getBoundingClientRect().top < 90) {
        select.closest(".pair-map")?.scrollIntoView({ block: "start", behavior: "instant" });
      }
    });
  }

  function chip(tech: Technology, shared = false, project?: string) {
    const label = shared
      ? ko ? `${tech.name}로 두 프로젝트 비교` : `Compare these projects using ${tech.name}`
      : ko ? `${tech.name} 지도 보기` : `Explore ${tech.name} on the map`;
    return (
      <button className="pair-chip" key={tech.id} type="button" title={label} aria-label={label}
        onClick={() => shared ? changeSkill({ ...chosen, skill: tech.id }) : onExplore(tech, project)}>
        <Mark tech={tech} />
        <span>{tech.name}</span>
      </button>
    );
  }

  function work(side: "left" | "right") {
    const item = data[side];
    const { project, note } = item;
    const other = side === "left" ? right : left;
    const label = name(item);
    const contribution = (lang === "en" && project.key_contributions_en) || project.key_contributions;
    const body = note || contribution || projectSummary(project, lang);
    const role = projectRole(project, lang);
    const selectLabel = side === "left" ? ko ? "첫 번째 프로젝트 선택" : "First project"
      : ko ? "두 번째 프로젝트 선택" : "Second project";
    return (
      <article className="pair-project" data-side={side} aria-labelledby={id + side}>
        <Link className="pair-link" href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}
          data-project-origin="tech" aria-haspopup="dialog" scroll={false}>
          <ProjectCover project={project} />
          <h3 id={id + side}>{label} <ArrowRight /></h3>
        </Link>
        <div className="pair-meta">
          <span data-state={project.status}>{statusLabel(project.status, lang)}</span>
          {role && <span>{role}</span>}
        </div>
        {body && <p>{body}</p>}
        {item.skills.length > 0 && (
          <div className="pair-stack" role="group" aria-label={ko ? `${label}의 다른 기술` : `Other skills in ${label}`}>
            {item.skills.map((tech) => chip(tech, false, project.id))}
          </div>
        )}
        {options.length > 2 && (
          <label className="pair-picker pair-project-select">
            {ko ? "프로젝트 바꾸기" : "Change project"} <Chevron />
            <select value={project.id} aria-label={selectLabel}
              onChange={(e) => onChange({ ...chosen, [side]: e.target.value })}>
              {options.filter((p) => p.id !== other.project.id).map((p) =>
                <option key={p.id} value={p.id}>{projectName(p, lang)}</option>)}
            </select>
          </label>
        )}
      </article>
    );
  }

  return (
    <div className="pair-map">
      <div className="pair-hub">
        <div className="pair-core">
          <Connector /><Connector />
          <div key={skill.id} className="pair-bead"><Mark tech={skill} /></div>
        </div>
        <div className="pair-title">
          <span>{ko ? "비교할 기술" : "Compare by skill"}</span>
          <label className="pair-picker pair-skill-select">
            <strong>{skill.name}</strong><Chevron />
            <select ref={picker} aria-label={ko ? "비교할 기술" : "Compare by skill"} value={skill.id}
              onChange={(e) => onChange({ skill: e.target.value })}>
              {skills.map((t) => <option value={t.id} key={t.id}>{t.name}</option>)}
            </select>
          </label>
          <button className="pair-explore" type="button" onClick={() => onExplore(skill)}>
            {ko ? `프로젝트 ${options.length}개 지도 보기` : `Map all ${options.length} projects`} <ArrowRight />
          </button>
        </div>
        {common.length > 0 && (
          <div className="pair-common">
            <span>{ko ? "두 작품에 함께 쓴 기술" : "Also used in both"}</span>
            {common.map((tech) => chip(tech, true))}
          </div>
        )}
      </div>
      {work("left")}
      {work("right")}
      <footer className="pair-controls">
        <span role="status" className="skill-announcement">
          {skill.name} · {name(left)} · {name(right)}
        </span>
        {skills.length > 1 && (
          <>
            <button type="button" aria-label={ko ? "이전 비교 기술" : "Previous skill"}
              onClick={() => changeSkill({ skill: skills[(current + skills.length - 1) % skills.length].id })}>
              <ArrowRight />{ko ? "이전 기술" : "Previous"}
            </button>
            <span>{current + 1} / {skills.length}</span>
            <button type="button" aria-label={ko ? "다음 비교 기술" : "Next skill"}
              onClick={() => changeSkill({ skill: skills[(current + 1) % skills.length].id })}>
              {ko ? "다음 기술" : "Next"}<ArrowRight />
            </button>
          </>
        )}
      </footer>
    </div>
  );
}
