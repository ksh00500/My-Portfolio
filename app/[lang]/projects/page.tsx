import Link from "next/link";
import { getPortfolioData } from "@/lib/repository";
import { ArchiveFilters } from "@/components/ArchiveFilters";
import { projectTechnologies } from "@/lib/presentation";
import type { Locale } from "@/lib/types";
export const dynamic = "force-dynamic";
export default async function Projects({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang: raw } = await params;
  const lang: Locale = raw === "en" ? "en" : "ko";
  const ko = lang === "ko";
  const d = await getPortfolioData(lang);
  return (
    <section className="page-top project-archive">
      <div className="wrap">
        <Link href={`/${lang}`} className="breadcrumb">
          ← {ko ? "홈" : "Home"}
        </Link>
        <span className="eyebrow">{ko ? "프로젝트" : "Projects"} / {d.projects.length}</span>
        <h1 className="archive-heading">{d.content["archive.projects.title"][lang]}</h1>
        <p className="archive-intro">{d.content["archive.projects.description"][lang]}</p>
        <ArchiveFilters
          projects={d.projects}
          lang={lang}
          skillsByProject={Object.fromEntries(
            d.projects.map((p) => [p.id, projectTechnologies(d, p.id).map((t) => t.name)]),
          )}
        />
      </div>
    </section>
  );
}
