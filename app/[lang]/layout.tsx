import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Nav } from "@/components/Nav";
import { publicCopy } from "@/lib/repository";
import { DocumentLanguage } from "@/components/DocumentLanguage";
import { CinematicMotion } from "@/components/CinematicMotion";
import { ProjectNavigation } from "@/components/PortfolioNavState";
import type { Locale } from "@/lib/types";
import "./portfolio.css";
import "../showcase.css";
import "./skills.css";
import "./mind-map.css";
import "./explorer.css";
import "./stories.css";
import "./skill-routes.css";
import "./directory.css";
import "./stack-connections.css";
import "./project-lab.css";
import "./project-detail.css";
export const dynamic = "force-dynamic";
export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const lang = (await params).lang === "en" ? "en" : "ko";
  const copy = await publicCopy();
  const title = copy["meta.title"][lang]!;
  const description = copy["meta.description"][lang]!;
  return {
    title: {absolute: title, template: lang === "en" ? "%s | Siho Kim" : "%s | 김시호"},
    description,
    openGraph: {title, description, type: "website", locale: lang === "en" ? "en_US" : "ko_KR"},
  };
}
export default async function LanguageLayout({
  children,
  modal,
  params,
}: {
  children: React.ReactNode;
  modal: React.ReactNode;
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (lang !== "ko" && lang !== "en") notFound();
  return (
    <>
      <DocumentLanguage lang={lang as Locale} />
      <Link className="skip-link" href="#main-content">
        {lang === "ko" ? "본문으로 건너뛰기" : "Skip to content"}
      </Link>
      {process.env.PORTFOLIO_PREVIEW === "1" && (
        <div className="preview-banner">
          {lang === "ko"
            ? "로컬 미리보기 · 저장소 자료와 2026년 11월 공개 기록을 사용합니다. 운영 DB와 연결되지 않았습니다."
            : "Local preview · Repository data and November 2026 public records. No production database connection."}
        </div>
      )}
      <Nav lang={lang as Locale} />
      <CinematicMotion />
      <ProjectNavigation />
      <main id="main-content" lang={lang}>
        {children}
      </main>
      {modal}
    </>
  );
}
