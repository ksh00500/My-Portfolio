import Link from "next/link";
import type { Locale, Project } from "@/lib/types";
import { projectName } from "@/lib/presentation";
import { defaultSiteContent } from "@/lib/site-content";
import { projectRole } from "@/components/ProjectCard";

export function Hero({
  lang,
  title,
  subtitle,
  name,
  featured,
  school,
}: {
  lang: Locale;
  title: string;
  subtitle: string;
  name: string;
  featured?: Project;
  school: string;
}) {
  const ko = lang === "ko";
  const defaultTitle = title === defaultSiteContent["hero.title"][lang];
  const defaultLead = subtitle === defaultSiteContent["hero.subtitle"][lang];
  const headline = defaultTitle
    ? ko
      ? title.replace(" 상인", "\n상인")
      : title.replace(" Who", "\nWho")
    : title;
  const lead = defaultLead
    ? ko
      ? subtitle.slice(subtitle.indexOf("\n") + 1).replace(", ", ",\n")
      : "I plan, build and run web services and real-time games."
    : subtitle;
  const role = featured ? projectRole(featured, lang) : "";

  return (
    <section
      className="opening-scene"
      aria-labelledby="intro-title"
      data-chapter="01 / INTRO"
      data-scene-color="#bfedd3"
      data-scene-label={ko ? "소개" : "Intro"}
    >
      <div className="opening-title">
        <p className="opening-byline">
          {ko ? `풀스택 개발자 ${name}` : `${name}, Full-stack developer`}
        </p>
        <h1 id="intro-title" aria-label={defaultTitle ? title : undefined}>
          {headline || name}
        </h1>
        <p className="opening-lead" data-default={defaultLead}>
          {lead}
        </p>
        <div className="opening-actions">
          <Link href="#projects" className="opening-primary">
            {ko ? "프로젝트 보기" : "View projects"}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 3v18m-8-8 8 8 8-8" />
            </svg>
          </Link>
          <Link href="#about" className="opening-about">
            {ko ? "개발자 소개" : "About me"}
          </Link>
        </div>
        {school && <p className="opening-school">{school}</p>}
      </div>
      {featured && (
        <div className="opening-feature">
          <Link
            href={`/${lang}/projects/${encodeURIComponent(featured.slug)}`}
            scroll={false}
            aria-haspopup="dialog"
            data-project-origin="intro"
            className="opening-project"
          >
            <small>{ko ? "대표 프로젝트" : "Featured project"}</small>
            <span className="opening-credit">
              <strong>{projectName(featured, lang)}</strong>
              <span>
                {role || (ko ? "담당 역할 미등록" : "Role not recorded")}
              </span>
            </span>
            <span className="opening-ring" aria-hidden="true">
              <svg viewBox="0 0 24 24">
                <path d="M5 19 19 5M6 5h13v13" />
              </svg>
            </span>
          </Link>
          <Link className="opening-story" href="#featured">
            {ko ? "세 장면 보기" : "View story"}
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="m5 9 7 7 7-7" />
            </svg>
          </Link>
        </div>
      )}
    </section>
  );
}
