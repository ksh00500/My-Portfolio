import type { Metadata } from "next";
import { getProjectBySlug } from "@/lib/repository";
import { projectSummary, projectDescription, type Locale } from "@/lib/types";
import { projectName } from "@/lib/presentation";
import { ProjectDetail } from "@/components/ProjectDetail";

export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang: raw, slug } = await params;
  const lang: Locale = raw === "en" ? "en" : "ko";
  const { project: p } = await getProjectBySlug(slug, lang);
  if (!p)
    return {
      title:
        lang === "ko" ? "프로젝트를 찾을 수 없습니다" : "Project not found",
    };
  const title = projectName(p, lang);
  const description = projectSummary(p, lang) || projectDescription(p, lang);
  return {
    title,
    description,
    openGraph: { title, description, type: "website" },
  };
}
export default async function CasePage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang: raw, slug } = await params;
  const lang: Locale = raw === "en" ? "en" : "ko";
  return <ProjectDetail lang={lang} slug={slug} />;
}
