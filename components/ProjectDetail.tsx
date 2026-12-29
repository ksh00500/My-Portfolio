import { StudyBody } from "./StudyBody";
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
  const period = p.period_label || p.started_at || p.started_month ? projectPeriod(p, lang) : null;
  const team = [
    p.team_label,
    p.team_size === 1 ? (ko ? "1인" : "Solo") : p.team_size ? (ko ? p.team_size + "인 팀" : "Team of " + p.team_size) : "",
    p.organization,
  ].filter(Boolean).join(" · ");
  const awards = data.recognitions.filter(r => r.related_project_id === p.id && r.recognition_type === "award");
  const contributions = p.key_contributions?.split(/\n/).map(s => s.replace(/^[-*] /, "").trim()).filter(Boolean);
  const result = p.result_summary?.trim();
  const meta = (role || period || team || p.source_code_visibility === "private") && <dl className="study-meta">
      {period && <div><dt>{ko ? "기간" : "Period"}</dt><dd>{period}</dd></div>}
      {team && <div><dt>{ko ? "구성" : "Team"}</dt><dd>{team}</dd></div>}
      {role && <div><dt>{ko ? "담당 역할" : "Role"}</dt><dd>{role}</dd></div>}
      {p.source_code_visibility === "private" && <div><dt>{ko ? "소스 코드" : "Source"}</dt><dd>{ko ? "비공개" : "Private"}</dd></div>}
    </dl>;
  const dates = new Set(metrics.map(m => m.measured_at?.slice(0,10)));
  const commonDate = dates.size === 1 ? metrics[0]?.measured_at?.slice(0,10) : null;
  const actions = [
    [p.live_url, ko ? "서비스 보기" : "Live site"],
    [p.store_url, ko ? "스토어" : "Store"],
    [p.evidence_url, ko ? "증빙 보기" : "Evidence"],
    [p.source_code_visibility === "public" ? p.github_url : null, "GitHub"],
  ].filter(([url]) => url && /^https?:\/\//i.test(url));
  const skills = (techs.length > 0 || !!p.tech_stack_summary) && <section className="study-skills">
    <Subheading>{ko ? "사용 기술" : "Technologies"} {techs.length > 0 && <span>{techs.length}</span>}</Subheading>
    {p.tech_stack_summary && <p className="study-stack-note">{p.tech_stack_summary}</p>}
    {techs.length > 0 && <ul>{techs.map(t => <li key={t.id}>
      <SkillIcon tech={t} />
      <div>{t.name}{usage.get(t.id) && <small>{usage.get(t.id)}</small>}</div>
    </li>)}</ul>}
  </section>;

  return <article className="project-study" data-slug={p.slug} data-page={modal ? undefined : ""}>
    <div className="study-inner">
      {!modal && <Link href={`/${lang}/projects`} className="study-back">
        <span aria-hidden="true">←</span>{ko ? "전체 프로젝트" : "All projects"}
      </Link>}
      <div className="study-lead" data-visual={visual || undefined} data-facts={!visual && !!meta || undefined}>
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
        {!visual && meta}
        {visual && <ProjectMedia key={p.id} lang={lang} slides={slides}>
          {example && <ProjectLab slug={p.slug} lang={lang} />}
        </ProjectMedia>}
      </div>
      {(result || metrics.length > 0 || awards.length > 0) && <section className="study-impact">
        <Subheading>{ko ? "주요 성과" : "Results"}</Subheading>
        <div>
          {result && <p>{result}</p>}
          {metrics.length > 0 && <ul className="study-metrics" data-count={metrics.length}>{metrics.map(m => <li key={m.id}>
            <strong>{m.display_value}</strong>{metricLabel(m.metric_name, lang)}
            {!commonDate && m.measured_at && <time dateTime={m.measured_at.slice(0, 10)}>{m.measured_at.slice(0, 10)}</time>}
          </li>)}</ul>}
          {commonDate && <small><time dateTime={commonDate}>{!ko && "As of "}{commonDate}{ko && " 기준"}</time></small>}
          {metrics.some(m => !m.is_verified) && <small>
            {metrics.every(m => m.source_type === "user_reported")
              ? ko ? "자체 집계" : "Self-reported"
              : ko ? "프로젝트 기록 기준 · 독립 재검증 전" : "Project records · not independently reproduced"}
          </small>}
          {awards.map(a => <p key={a.id} className="study-award">
            {a.awarded_at && <time dateTime={a.awarded_at.slice(0, 10)}>{a.awarded_at.slice(0, 10)}</time>}
            {a.title} · {a.award_name}
          </p>)}
        </div>
      </section>}
      <div className="study-details" data-single={!skills || undefined}>
        <div className="study-body">
          {visual && meta}
          {description && description !== summary && <section>
            <Subheading>{ko ? "프로젝트 개요" : "Overview"}</Subheading><p>{description}</p>
          </section>}
          {!!contributions?.length && <section>
            <Subheading>{ko ? "내가 맡은 일" : "My contribution"}</Subheading>
            <ul className="study-points">{contributions.map((c,i) => <li key={i}>{c}</li>)}</ul>
          </section>}
          <StudyBody text={p.content_markdown} ko={ko} modal={modal}
            omit={[description, summary, result, p.key_contributions, p.lessons_learned]} />
          {p.lessons_learned && <section data-kind="reflection">
            <Subheading>{ko ? "프로젝트 회고" : "Reflection"}</Subheading><p>{p.lessons_learned}</p>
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
