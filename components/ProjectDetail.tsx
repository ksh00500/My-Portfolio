import { listDevLogs } from "@/lib/dev-logs";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CopyProjectLink } from "./Contact";
import { projectRole } from "./ProjectCard";
import { ProjectLab } from "./ProjectLab";
import { ProjectMedia } from "./ProjectMedia";
import { SkillIcon } from "./SkillBead";
import { ProjectCover } from "./SkillProject";
import { metricLabel, projectMetrics } from "@/lib/metric-label";
import { projectExamples } from "@/lib/project-examples";
import { projectMedia } from "@/lib/project-media";
import { getProjectBySlug } from "@/lib/repository";
import { projectSummary, projectDescription, type Locale } from "@/lib/types";
import { projectPeriod } from "@/lib/i18n";
import { categoryLabel, projectName, projectTechnologies, statusLabel } from "@/lib/presentation";

export async function ProjectDetail({ lang, slug, modal = false }: {
  lang: Locale; slug: string; modal?: boolean;
}) {
  const ko = lang === "ko";
  const { project: p, data } = await getProjectBySlug(slug, lang);
  if (!p) notFound();
  const example = projectExamples.has(p.slug);
  const logs = await listDevLogs(lang, {project: p.slug, limit: 3});
  const { slides, files } = projectMedia(data, p, lang);
  const visual = example || slides.length > 0;
  const techs = projectTechnologies(data, p.id);
  const usage = new Map(data.projectTechnologies.filter(t => t.project_id === p.id).map(t => [t.technology_id, t.usage_note]));
  const metrics = projectMetrics(data.projectMetrics, p.id);
  const next = data.projects[data.projects.findIndex(project => project.id === p.id) + 1] || data.projects[0];
  const name = projectName(p, lang);
  const [title, ...rest] = name.split(" — ");
  const Heading = modal ? "h2" : "h1";
  const Subheading = modal ? "h3" : "h2";
  const summary = projectSummary(p, lang);
  const description = projectDescription(p, lang);
  const role = projectRole(p, lang);
  const sections = [
    [ko ? "프로젝트 개요" : "Overview", description !== summary ? description : null,
      p.content_markdown !== description && p.content_markdown !== summary ? p.content_markdown : null],
    [ko ? "주요 구현과 기여" : "My contribution", (!ko && p.key_contributions_en) || p.key_contributions],
    [ko ? "결과" : "Results", (!ko && p.result_summary_en) || p.result_summary],
    [ko ? "배운 점" : "What I learned", (!ko && p.lessons_learned_en) || p.lessons_learned],
  ].filter(([, text, extra]) => text || extra);
  const actions = [
    [p.live_url, ko ? "서비스 보기" : "Live site"],
    [p.store_url, ko ? "스토어" : "Store"],
    [p.source_code_visibility === "public" ? p.github_url : null, "GitHub"],
  ].filter(([url]) => url && /^https?:\/\//i.test(url));
  const skills = techs.length > 0 && <section className="study-skills">
    <Subheading>{ko ? "사용 기술" : "Technologies"} <span>{techs.length}</span></Subheading>
    <ul>{techs.map(t => <li key={t.id}>
      <SkillIcon tech={t} />
      <div>{t.name}{usage.get(t.id) && <small>{usage.get(t.id)}</small>}</div>
    </li>)}</ul>
  </section>;

  return <article className="project-study" data-slug={p.slug} data-page={modal ? undefined : ""}>
    <div className="study-inner">
      {!modal && <Link href={`/${lang}/projects`} className="study-back">
        <span aria-hidden="true">←</span>{ko ? "전체 프로젝트" : "All projects"}
      </Link>}
      <div className="study-lead" data-visual={visual || undefined}>
        <div className="study-intro">
          <div className="study-label">
            {!visual && <ProjectCover project={p} />}
            <span>{categoryLabel(p.project_type, lang)}</span>
            <span>{statusLabel(p.status, lang)}</span>
            {p.is_featured && <span>{ko ? "대표 프로젝트" : "Featured"}</span>}
          </div>
          <Heading className="study-title" id={modal ? "preview-title" : undefined} aria-label={name}>
            {title}{rest.length > 0 && <span>{rest.join(" — ")}</span>}
          </Heading>
          {summary && <p>{summary}</p>}
          <div className="study-actions">
            {actions.map(([href, label]) => <a key={label} href={href!} target="_blank" rel="noopener noreferrer">
              {label}<span aria-hidden="true">↗</span>
            </a>)}
            <CopyProjectLink slug={p.slug} lang={lang} />
          </div>
        </div>
        {visual && <ProjectMedia key={p.id} lang={lang} slides={slides}>
          {example && <ProjectLab slug={p.slug} lang={lang} />}
        </ProjectMedia>}
      </div>
      <div className="study-details" data-single={!skills || undefined}>
        <div className="study-body">
          <dl className="study-meta">
            {role && <div><dt>{ko ? "담당 역할" : "Role"}</dt><dd>{role}</dd></div>}
            <div><dt>{ko ? "기간" : "Period"}</dt><dd>{projectPeriod(p, lang)}</dd></div>
            {p.source_code_visibility === "private" && <div><dt>{ko ? "소스 코드" : "Source code"}</dt><dd>{ko ? "비공개" : "Private"}</dd></div>}
          </dl>
          {sections.map(([label, text, extra]) => <section key={label}>
            <Subheading>{label}</Subheading>
            {text && <p>{text}</p>}
            {extra && <p>{extra}</p>}
          </section>)}
          {metrics.length > 0 && <section>
            <Subheading>{ko ? "프로젝트 지표" : "Project metrics"}</Subheading>
            <ul className="study-metrics">{metrics.map(m => <li key={m.id}>
              <strong>{m.display_value}</strong>{metricLabel(m.metric_name, lang)}{m.is_verified !== true && " *"}
            </li>)}</ul>
            {metrics.some(m => m.is_verified !== true) && <small>
              {ko ? "* 프로젝트 기록 기준 수치입니다." : "* Values reported in the project records."}
            </small>}
          </section>}
          {logs.entries.length > 0 && <section>
            <Subheading>{ko ? "개발 일지" : "Dev log"}</Subheading>
            {logs.entries.map(entry => <p key={entry.slug}>
              <a href={"/" + lang + "/devlog/" + entry.slug}>{entry.title} ↗</a>
            </p>)}
            {logs.more && <p><a href={"/" + lang + "/devlog?project=" + encodeURIComponent(p.slug)}>{ko ? "일지 모두 보기" : "All entries"} →</a></p>}
          </section>}
          {files.length > 0 && <section>
            <Subheading>{ko ? "관련 자료" : "Resources"}</Subheading>
            {files.map(f => <p key={f.id}>{f.url
              ? <a href={f.url} target="_blank" rel="noopener noreferrer">{f.caption} ↗</a>
              : f.caption}</p>)}
          </section>}
        </div>
        {skills}
      </div>
      {!modal && next && next.id !== p.id && <a className="study-next" href={`/${lang}/projects/${encodeURIComponent(next.slug)}`}>
        <div><small>{ko ? "다음 프로젝트" : "Next project"}</small>{projectName(next, lang)}</div>
        <span aria-hidden="true">→</span>
      </a>}
    </div>
  </article>;
}
