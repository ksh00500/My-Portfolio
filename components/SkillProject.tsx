import Link from "next/link";
import { ArrowRight } from "./ArrowRight";
import type { CSSProperties } from "react";
import { projectInk } from "./ConnectionPaths";
import { hasArtwork, ProjectArtwork } from "./ProjectArtwork";
import { projectName } from "@/lib/presentation";
import { projectSummary, type Project, type Locale } from "@/lib/types";

// The covers illustrate the projects. Only explicit public records supply the skill links.
const covers = new Map([
  ["senro", "senro"], ["setstop", "timer"], ["florence", "pharmacy"],
  ["nrctech-ddss", "database"], ["martial-roguelike", "mountain"],
  ["postit-meeting", "postit"], ["nrc-ddss", "database"], ["mungsil", "cloud"],
  ["ysu-cloud-mlops", "layers"], ["murim-roguelike", "mountain"], ["skillmcp", "connections"],
]);

export function ProjectLink({ project, lang, note }: {
  project: Project;
  lang: Locale;
  note?: string | null;
}) {
  const summary = projectSummary(project, lang);
  return (
    <div className="skill-project">
      <Link
        className="skill-case"
        href={`/${lang}/projects/${encodeURIComponent(project.slug)}`}
        data-project-origin="tech"
        aria-haspopup="dialog"
        scroll={false}
      >
        <ProjectCover project={project} />
        <span className="skill-case-name">{projectName(project, lang)}<ArrowRight /></span>
      </Link>
      {note && <p className="skill-note">{note}</p>}
      {summary && note !== summary && <p>{summary}</p>}
    </div>
  );
}

export function ProjectCover({ project, small }: { project: Project; small?: boolean }) {
  if (project.coverUrl) return <span className="skill-cover" data-cover="photo" aria-hidden="true">
    <img className="project-cover-photo" src={project.coverUrl} alt="" loading="lazy" referrerPolicy="no-referrer" />
  </span>;
  const hideBoard = project.slug === "senro" && project.gallery && !project.gallery.ko.some(s => s.artwork === "board");
  const cover = hideBoard ? undefined : covers.get(project.slug);
  if (!cover && !hasArtwork(project.slug)) {
    const name = project.name.trim() || project.slug;
    const label = small ? Array.from(name)[0]?.toUpperCase() : name.match(/\d{2,3}$/)?.[0] ?? Array.from(name).slice(0, 2).join("").toUpperCase();
    return <span className="skill-cover" data-cover="initials" aria-hidden="true"
      style={{ "--ink-tile": projectInk(project.slug) } as CSSProperties}>
      <svg viewBox="0 0 64 64" width="100%" height="100%">
        <text x="32" y="42" fontSize={small ? 36 : label.length > 2 ? 23 : 28} textAnchor="middle" fontWeight="670">{label}</text>
      </svg>
    </span>;
  }
  return (
    <span className="skill-cover" aria-hidden="true" data-cover={cover}>
      {!cover && <ProjectArtwork slug={project.slug} />}
    </span>
  );
}
