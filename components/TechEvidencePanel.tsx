import Link from "next/link";
import { ArrowRight } from "@/components/ArrowRight";
import type { Locale, TechnologyContext } from "@/lib/types";

const families = {
  work: ["실무", "Work"],
  education: ["교육", "Education"],
  award: ["수상", "Awards"],
  activity: ["활동", "Activities"],
  certification: ["자격", "Credentials"],
} as const;
const kinds = {
  practice: ["사용·개발", "Practice"],
  learning: ["학습", "Learning"],
  attendance: ["참석·참관", "Attendance"],
  credential: ["자격 취득", "Credential earned"],
} as const;

export function TechEvidencePanel({
  contexts,
  lang,
}: {
  contexts: TechnologyContext[];
  lang: Locale;
}) {
  if (!contexts.length) return null;

  const ko = lang === "ko";
  const locale = ko ? 0 : 1;
  const groups = new Map<string, TechnologyContext[]>();
  for (const row of contexts) {
    const rows = groups.get(row.canonicalKey) ?? [];
    rows.push(row);
    groups.set(row.canonicalKey, rows);
  }

  return (
    <section className="tech-evidence">
      <h4>
        {ko
          ? `관련 이력 ${groups.size}건`
          : `${groups.size} related record${groups.size === 1 ? "" : "s"}`}
      </h4>
      <p>{ko ? "이력은 프로젝트 수와 별도로 집계합니다." : "These records are counted separately from projects."}</p>
      {[...groups].map(([key, rows]) => {
        const destinations = new Set(
          rows.map(({ family, sourceKind }) =>
            family === "award" || family === "certification" ||
            sourceKind === "recognition" || sourceKind === "certification"
              ? "recognition"
              : "experience",
          ),
        );
        return (
          <article className="tech-record" key={key}>
            <h5>{rows[0].title}</h5>
            {rows.map((row) => (
              <div key={row.id}>
                <strong>{families[row.family][locale]} · {kinds[row.evidenceKind][locale]}</strong>
                {row.title !== rows[0].title && <p>{row.title}</p>}
                <p>{row.note}</p>
              </div>
            ))}
            <div className="tech-sources">
              {destinations.has("recognition") && (
                <Link href={`/${lang}/recognition`}>
                  {ko ? "수상·자격 보기" : "Awards and credentials"}
                  <ArrowRight />
                </Link>
              )}
              {destinations.has("experience") && (
                <Link href={`/${lang}/experience`}>
                  {ko ? "경력·활동 보기" : "Experience and education"}
                  <ArrowRight />
                </Link>
              )}
            </div>
          </article>
        );
      })}
    </section>
  );
}
