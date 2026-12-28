import Image from "next/image";
import Link from "next/link";
import type { CSSProperties } from "react";
import type { HomePhoto, Locale, PhotoFocus, Project } from "@/lib/types";
import { WorkReel } from "./WorkReel";
import { projectName, categoryLabel } from "@/lib/presentation";
import { defaultSiteContent } from "@/lib/site-content";
import { projectRole } from "@/components/ProjectCard";

const focalPoint = (point?: PhotoFocus) => point && point.x + "% " + point.y + "%";

export function Hero({
  photo,
  lang,
  title,
  subtitle,
  name,
  picks,
  total,
  school,
}: {
  photo?: HomePhoto;
  lang: Locale;
  title: string;
  subtitle: string;
  name: string;
  picks: Project[];
  total: number;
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
  const items = picks.map((p) => ({
    name: projectName(p, lang),
    slug: p.slug,
    coverUrl: p.coverUrl,
    credit: projectRole(p, lang) === "Solo planning, development and operation"
      ? "Solo project"
      : projectRole(p, lang) || categoryLabel(p.project_type, lang),
  }));

  return (
    <section
      className="opening-scene"
      aria-labelledby="intro-title"
      data-chapter="01 / INTRO"
      data-scene-color="#bfedd3"
      data-scene-label={ko ? "소개" : "Intro"}
    >
      <div className="opening-photo" style={photo ? {
        "--photo-focus": focalPoint(photo.focus) ?? "50% 50%",
        "--photo-mobile-focus": focalPoint(photo.mobile_focus) ?? "50% 50%",
      } as CSSProperties : undefined}>
        <Image
          src={photo?.url ?? "/images/siho-mountain.png"}
          unoptimized={!!photo}
          referrerPolicy="no-referrer"
          alt={photo ? (!ko && photo.caption_en || photo.caption)
            : ko ? `산 위 바위에 앉아 있는 ${name}` : `${name} sitting on a rock above the city`}
          fill
          preload
          sizes="(max-width: 760px) 100vw, 68vw"
        />
      </div>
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
          {picks.length > 0 && (
            <Link href="#featured" className="opening-primary">
              {ko ? "대표작 보기" : "Featured project"}
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M12 3v18m-8-8 8 8 8-8" />
              </svg>
            </Link>
          )}
          <Link href={total ? "#projects" : "#about"} className="opening-about">
            {total ? (ko ? "전체 프로젝트" : "All projects") : (ko ? "개발자 소개" : "About me")}
            {total > 0 && <sup>{total}</sup>}
          </Link>
        </div>
        {school && <p className="opening-school">{school}</p>}
      </div>
      {items.length > 0 && <WorkReel items={items} lang={lang} />}
    </section>
  );
}
