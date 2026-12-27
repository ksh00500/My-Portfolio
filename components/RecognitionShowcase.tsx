import Link from "next/link";
import type { Locale, Project, Recognition } from "@/lib/types";
import { categoryLabel, projectName } from "@/lib/presentation";

export function RecognitionShowcase({
  recognitions, projects, lang,
}: {
  recognitions: Recognition[];
  projects: Project[];
  lang: Locale;
}) {
  if (!recognitions.length) return null;
  const ko = lang === "ko";
  return (
    <div className="prizes">
      {recognitions.map((record) => {
        const title = (!ko && record.title_en) || record.title;
        const award = (!ko && record.award_name_en) || record.award_name;
        const result = record.rank_or_result;
        const project = projects.find((p) => p.id === record.related_project_id);
        return (
          <article className="prize-row" key={record.id}>
            <time dateTime={record.awarded_at || undefined}>
              {record.awarded_at?.slice(0, 7).replace("-", ".") ||
                (ko ? "날짜 미등록" : "Undated")}
            </time>
            <div>
              <h3>{award || categoryLabel(record.recognition_type, lang)}</h3>
              {title && title !== award && <p>{title}</p>}
              {result && result !== award && result !== record.award_name && result !== title && <p>{result}</p>}
              {project && (
                <Link scroll={false} data-project-origin="recognition" aria-haspopup="dialog"
                  href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}>
                  {projectName(project, lang)} <span aria-hidden="true">↗</span>
                </Link>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}
