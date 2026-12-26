import Link from "next/link";
import { projectRole } from "@/components/ProjectCard";
import { projectExamples } from "@/lib/project-examples";
import { ProjectLab } from "@/components/ProjectLab";
import { SkillGlass } from "@/components/SkillBead";
import { ProjectArtwork } from "@/components/ProjectArtwork";
import { CopyProjectLink } from "@/components/Contact";
import { metricLabel, projectMetrics } from "@/lib/metric-label";
import { notFound } from "next/navigation";
import { getProjectBySlug } from "@/lib/repository";
import { projectSummary, projectDescription } from "@/lib/types";
import type { Locale } from "@/lib/types";
import { projectPeriod } from "@/lib/i18n";
import {
  categoryLabel,
  projectName,
  projectTechnologies,
  statusLabel,
  textValue,
} from "@/lib/presentation";

export async function ProjectDetail({
  lang, slug, modal = false,
}: {
  lang: Locale;
  slug: string;
  modal?: boolean;
}) {
  const ko = lang === "ko";
  const { project: p, data: d } = await getProjectBySlug(slug);
  if (!p) notFound();
  const example = projectExamples.has(p.slug);
  const related = projectTechnologies(d, p.id);
  const metrics = projectMetrics(d.projectMetrics, p.id);
  const assetIds = new Set(
    d.assetLinks
      .filter((a) => String(a.project_id ?? "") === p.id)
      .map((a) => String(a.asset_id ?? a.media_asset_id)),
  );
  const assets = d.mediaAssets.filter((a) => assetIds.has(String(a.id)));
  const projectIndex = d.projects.findIndex((project) => project.id === p.id);
  const next = d.projects[projectIndex + 1] || d.projects[0];
  const description = projectDescription(p, lang);
  const contributions =
    lang === "en" && p.key_contributions_en
      ? p.key_contributions_en
      : p.key_contributions;
  const results =
    lang === "en" && p.result_summary_en
      ? p.result_summary_en
      : p.result_summary;
  const lessons =
    lang === "en" && p.lessons_learned_en
      ? p.lessons_learned_en
      : p.lessons_learned;
  const intro = <>
    {!modal && (
      <Link href={`/${lang}/projects`} className="breadcrumb">
        ← {ko ? "전체 프로젝트" : "All projects"}
      </Link>
    )}
    <div className="case-labels">
      <span>{categoryLabel(p.project_type, lang)}</span>
      <span>{statusLabel(p.status, lang)}</span>
      {p.is_featured && <span>{ko ? "대표 프로젝트" : "Featured"}</span>}
    </div>
    <div className="case-name">
      {!example && <ProjectArtwork slug={p.slug} />}
      {modal ? (
        <h2 id="preview-title">{projectName(p, lang)}</h2>
      ) : (
        <h1>{projectName(p, lang)}</h1>
      )}
    </div>
    {projectSummary(p, lang) && <p>{projectSummary(p, lang)}</p>}
    {example && related.length > 0 && (
      <ul className="lab-skills" aria-label={ko ? "사용 기술" : "Technologies"}>
        {related.map((t) => <li key={t.id}><SkillGlass tech={t} />{t.name}</li>)}
      </ul>
    )}
  </>;
  return (
    <>
      <section className="case-hero page-top" data-example={example ? p.slug : undefined}>
        <div className="wrap">
          {example ? <>
            <div className="lab-intro">{intro}</div>
            <ProjectLab slug={p.slug} lang={lang} />
          </> : intro}
        </div>
      </section>
      <section className="case-paper">
        <div className="wrap case-columns">
          <aside>
            <span>PROJECT INFORMATION</span>
            <dl>
              <dt>{ko ? "담당 역할" : "Role"}</dt>
              <dd>
                {projectRole(p, lang) ||
                  (ko ? "아직 등록되지 않았습니다." : "Not recorded yet.")}
              </dd>
              <dt>{ko ? "기간" : "Period"}</dt>
              <dd>{projectPeriod(p, lang)}</dd>
              {modal ? (!example &&
                <>
                  <dt>{ko ? "사용 기술" : "Skills"}</dt>
                  <dd>
                    {related.map((t) => t.name).join(", ") ||
                      (ko ? "연결된 기술이 없습니다." : "No linked skills.")}
                  </dd>
                </>
              ) : (
                <>
                  <dt>{ko ? "유형" : "Type"}</dt>
                  <dd>{categoryLabel(p.project_type, lang)}</dd>
                  <dt>{ko ? "상태" : "Status"}</dt>
                  <dd>{statusLabel(p.status, lang)}</dd>
                </>
              )}
            </dl>
            <div className="case-links">
              <CopyProjectLink slug={p.slug} lang={lang} />
              {p.live_url && (
                <a href={p.live_url} target="_blank" rel="noopener noreferrer">
                  {ko ? "서비스 보기" : "Live site"}
                  <span aria-hidden="true">↗</span>
                </a>
              )}
              {p.store_url && (
                <a href={p.store_url} target="_blank" rel="noopener noreferrer">
                  {ko ? "스토어" : "Store"}
                  <span aria-hidden="true">↗</span>
                </a>
              )}
              {p.github_url && p.source_code_visibility === "public" && (
                <a
                  href={p.github_url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  GitHub<span aria-hidden="true">↗</span>
                </a>
              )}
              {p.source_code_visibility === "private" && (
                <span>{ko ? "소스 코드 비공개" : "Private source code"}</span>
              )}
            </div>
          </aside>
          <article className="case-content">
            {(!modal || !description || description !== projectSummary(p, lang) || p.content_markdown) && (
              <section>
                <h2>{ko ? "프로젝트 개요" : "Overview"}</h2>
                {description ? (
                  <p>{description}</p>
                ) : (
                  <p className="empty-note">
                    {ko
                      ? "상세 설명을 준비하고 있습니다."
                      : "A detailed overview is being prepared."}
                  </p>
                )}
                {p.content_markdown && p.content_markdown !== description && (
                  <div className="project-markdown">{p.content_markdown}</div>
                )}
              </section>
            )}
            {contributions && (
              <section>
                <h2>
                  {ko ? "주요 구현과 기여" : "Implementation & contributions"}
                </h2>
                <p>{contributions}</p>
              </section>
            )}
            {results && (
              <section>
                <h2>{ko ? "결과" : "Results"}</h2>
                <p>{results}</p>
              </section>
            )}
            {!modal && !example && related.length > 0 && (
              <section>
                <h2>{ko ? "사용 기술" : "Technologies"}</h2>
                <div className="tech-pills">
                  {related.map((t) => (
                    <span key={t.id}>{t.name}</span>
                  ))}
                </div>
              </section>
            )}
            {metrics.length > 0 && (
              <section>
                <h2>{ko ? "프로젝트 지표" : "Project metrics"}</h2>
                <div className="case-metrics">
                  {metrics.map((m) => (
                    <div key={m.id}>
                      <strong>{m.display_value}</strong>
                      <span>
                        {metricLabel(m.metric_name, lang)}
                        {m.is_verified !== true ? " *" : ""}
                      </span>
                    </div>
                  ))}
                </div>
                {metrics.some((m) => m.is_verified !== true) && (
                  <p className="empty-note">
                    {ko
                      ? "* 프로젝트 기록 기준 수치입니다."
                      : "* Values reported in the project records."}
                  </p>
                )}
              </section>
            )}
            {lessons && (
              <section>
                <h2>{ko ? "배운 점" : "What I learned"}</h2>
                <p>{lessons}</p>
              </section>
            )}
            {assets.length > 0 && (
              <section>
                <h2>{ko ? "관련 자료" : "Supporting materials"}</h2>
                {assets.map((a) => (
                  <div key={String(a.id)} className="asset-row">
                    {textValue(a.external_url) ? (
                      <a
                        href={textValue(a.external_url)}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        {textValue(a.file_name) ||
                          textValue(a.caption) ||
                          (ko ? "자료 보기" : "View resource")}
                        <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      <span>
                        {textValue(a.file_name) || textValue(a.caption)}
                      </span>
                    )}
                  </div>
                ))}
              </section>
            )}
            {!modal && next && next.id !== p.id && (
              <div className="case-navigation">
                <a href={`/${lang}/projects/${encodeURIComponent(next.slug)}`}>
                  <div>
                    <small>{ko ? "다음 프로젝트" : "Next project"}</small>
                    <strong>{projectName(next, lang)}</strong>
                  </div>
                  <span aria-hidden="true">→</span>
                </a>
              </div>
            )}
          </article>
        </div>
      </section>
    </>
  );
}
