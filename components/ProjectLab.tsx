"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { projectName } from "@/lib/presentation";
import type { buildTechAtlas } from "@/lib/tech-atlas";
import { projectSummary, type Locale, type Project, type Technology } from "@/lib/types";
import { ArrowRight } from "./ArrowRight";
import { useTabState } from "./PortfolioNavState";
import { projectRole } from "./ProjectCard";
import { ProjectCover } from "./SkillProject";
import { SkillGlass } from "./SkillBead";

// Each interaction is local illustrative content. These examples do not call a
// project API or add records to the portfolio, and disappear with their project.
const examples = [
  { slug: "postit-meeting", label: ["회의 투표", "Voting"], Example: Voting },
  { slug: "setstop", label: ["타이머", "Timer"], Example: Stopwatch },
  { slug: "mungsil", label: ["할 일", "Tasks"], Example: Checklist },
];

export function hasExample(project: Project) {
  return examples.some((item) => item.slug === project.slug);
}

const ideas = [
  ["검색 개선", "Better search"],
  ["알림 설정", "Notifications"],
  ["다크 모드", "Dark mode"],
];

function Sketch({ index }: { index: number }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 116 106" fill="none" stroke="currentColor"
      strokeWidth="4.5" strokeLinecap="round" strokeLinejoin="round">
      {index === 0 && <>
        <path d="M42 17C8 24 11 68 38 74c20 5 36-9 37-30 0-18-16-32-33-27Z" fill="#fffcda" />
        <path d="m61 70 19 22q6 6 12-2 2-3-3-8L68 62Z" fill="#fe8d54" />
        <path d="M29 47q-1-12 12-18M87 31l13-8M72 13l4-8M90 46l9 1" />
      </>}
      {index === 1 && <>
        <g transform="rotate(12,58,50)">
          <path d="M46 22Q47 4 60 11l5 11m-19 49q12 35 26 1" fill="#fff5dd" />
          <path d="M20 71q10-6 12-27c1-34 49-35 51 0q2 19 12 25Q70 79 20 71Z" fill="#ffdf66" />
          <path d="M43 47q0-10 10-13M22 25l-9 12M95 22l10 13M98 11l11 10" />
        </g>
      </>}
      {index === 2 && <>
        <path d="M51 14C17 26 10 60 35 82 57 101 89 86 97 63 61 77 38 44 51 14Z" fill="#fff6c0" />
        <path d="m78 7 4 17 16 6-16 4-6 15-4-15-12-4 13-5Z" fill="#fff" strokeWidth="3.5" />
        <path d="M22 14v13m-6-7h11M103 44v9m-5-5h10" strokeWidth="3" />
      </>}
    </svg>
  );
}

function Voting({ lang }: { lang: Locale }) {
  const [vote, choose] = useState<number | null>(null);
  const ko = lang === "ko";
  const locale = ko ? 0 : 1;
  return (
    <div className="vote-example">
      <h4>{ko ? "어떤 기능을 먼저 만들까요?" : "What should we build first?"}</h4>
      <div className="vote-notes">
        {ideas.map((labels, i) => (
          <button type="button" key={i} aria-pressed={vote === i} aria-label={labels[locale]}
            onClick={() => choose(vote === i ? null : i)}>
            <Sketch index={i} />
            <strong>{labels[locale]}</strong>
            <span aria-hidden="true">{vote === i ? "✓" : "+"}</span>
          </button>
        ))}
      </div>
      <p role="status">
        {vote === null ? ko ? "메모 한 장을 눌러 투표해 보세요." : "Choose a note to cast your vote."
          : ko ? `${ideas[vote][0]}에 한 표. 같은 메모를 다시 누르면 취소돼요.`
            : `You voted for ${ideas[vote][1]}. Select it again to undo.`}
      </p>
    </div>
  );
}

const target = 3000;
function Stopwatch({ lang }: { lang: Locale }) {
  const ko = lang === "ko";
  const [start, setStart] = useState<number | null>(null);
  const [elapsed, setElapsed] = useState<number | null>(null);
  const running = start !== null;
  useEffect(() => {
    if (start === null) return;
    // Measure elapsed time from the clock, independent of display refresh rate.
    const handle = window.setInterval(() => setElapsed(performance.now() - start), 33);
    return () => window.clearInterval(handle);
  }, [start]);

  function toggle() {
    const now = performance.now();
    if (start === null) {
      setElapsed(0);
      setStart(now);
    } else {
      setElapsed(now - start);
      setStart(null);
    }
  }
  const error = Math.abs((elapsed ?? 0) - target);
  return (
    <div className="watch-example">
      <h4>{ko ? "3초에 멈춰 보세요." : "Stop at 3 seconds."}</h4>
      <div className="watch-face" aria-hidden="true">
        <svg viewBox="0 0 280 280" fill="none">
          <circle cx="140" cy="140" r="127" stroke="#ffdeab55" strokeWidth="2" />
          <circle cx="140" cy="140" r="118" stroke="#ffdeb1" strokeWidth="9" strokeDasharray="1 11.357" />
          <circle cx="140" cy="140" r="130" transform="rotate(-90 140 140)" stroke="#ffcb72" strokeWidth="6"
            pathLength="1" strokeLinecap="round" strokeDasharray="1" strokeDashoffset={1 - Math.min(1, (elapsed ?? 0) / target)} />
        </svg>
        <strong>{((elapsed ?? 0) / 1000).toFixed(2)}</strong>
        <span>{ko ? "초" : "sec"}</span>
      </div>
      <button className="watch-toggle" type="button" onClick={toggle}>
        {running ? ko ? "멈추기" : "Stop" : elapsed === null ? ko ? "시작" : "Start" : ko ? "다시 시작" : "Try again"}
      </button>
      <p role="status">{running ? ko ? "측정 중" : "Running"
        : elapsed === null ? ko ? "시작을 누르고 타이밍을 맞춰 보세요." : "Start the timer and aim for 3.00."
          : ko ? `${(elapsed / 1000).toFixed(2)}초에 정지 · 오차 ${Math.round(error)}ms`
            : `Stopped at ${(elapsed / 1000).toFixed(2)}s · Off by ${Math.round(error)}ms`}</p>
    </div>
  );
}

const tasks = [
  ["아이디어 모으기", "Collect ideas"],
  ["화면 설계하기", "Sketch the screen"],
  ["팀원과 시안 검토하기", "Review with the team"],
];

function Checklist({ lang }: { lang: Locale }) {
  const ko = lang === "ko";
  const [checked, setChecked] = useState([true, false, false]);
  const done = checked.filter(Boolean).length;
  return (
    <div className="todo-example">
      <div className="todo-page">
        <h4>{ko ? "오늘의 할 일" : "Today’s tasks"} <span>{done} / {tasks.length}</span></h4>
        <progress max={tasks.length} value={done} aria-label={ko ? "할 일 진행률" : "Task progress"} />
        {tasks.map((item, i) => (
          <label key={i}>
            <input type="checkbox" checked={checked[i]}
              onChange={() => setChecked((prev) => prev.map((v, idx) => i === idx ? !v : v))} />
            <span>{item[ko ? 0 : 1]}</span>
          </label>
        ))}
      </div>
      <p role="status">{done === tasks.length ? ko ? "오늘 할 일을 모두 마쳤어요!" : "All done for today!"
        : ko ? `할 일이 ${tasks.length - done}개 남았어요. 마친 항목을 체크하세요.`
          : `${tasks.length - done} left. Check off a task.`}</p>
    </div>
  );
}

export function ProjectLab({ lang, projects, atlas, onMap }: {
  lang: Locale;
  projects: Project[];
  atlas: ReturnType<typeof buildTechAtlas>;
  onMap: (t: Technology) => void;
}) {
  const ko = lang === "ko";
  const [choice, select] = useTabState("feature-example", "");
  const items = examples.flatMap((example) => {
    const project = projects.find((p) => p.slug === example.slug);
    return project ? [{ ...example, project }] : [];
  });
  const current = items.find((item) => item.slug === choice) ?? items[0];
  if (!current) return null;
  const { project, Example } = current;
  const ids = new Set(atlas.byProject.get(project.id)?.map((link) => link.technologyId));
  const skills = atlas.techs.filter((t) => ids.has(t.id));
  const body = (lang === "en" && project.key_contributions_en) || project.key_contributions || projectSummary(project, lang);
  return (
    <div className="feature-lab" data-project={current.slug}>
      <div className="lab-tabs" role="group" aria-label={ko ? "체험할 기능" : "Feature to try"}>
        {items.map((item) => (
          <button type="button" key={item.slug} aria-pressed={item.slug === current.slug} onClick={() => select(item.slug)}>
            <ProjectCover project={item.project} />
            {item.label[ko ? 0 : 1]}
          </button>
        ))}
      </div>
      <div className="lab-copy">
        <h3>{projectName(project, lang)}</h3>
        <strong>{projectRole(project, lang)}</strong>
        {body && <p>{body}</p>}
        <div className="lab-skills">
          {skills.map((t) => (
            <button type="button" key={t.id} onClick={() => onMap(t)}
              aria-label={ko ? `${t.name} 지도 보기` : `Explore ${t.name} on the map`}>
              <SkillGlass tech={t} />{t.name}
            </button>
          ))}
        </div>
        <Link href={`/${lang}/projects/${encodeURIComponent(project.slug)}`} data-project-origin="tech"
          aria-haspopup="dialog" scroll={false}>
          {ko ? "프로젝트 상세" : "Project details"} <ArrowRight />
        </Link>
      </div>
      <div className="lab-scene">
        <Example lang={lang} />
        <small>{ko ? "체험용 예시 · 이 화면에서만 동작합니다." : "Interactive example · Changes stay on this screen."}</small>
      </div>
    </div>
  );
}
