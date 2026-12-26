import Link from "next/link";
import { ArrowRight } from "./ArrowRight";
import { ProjectArtwork } from "./ProjectArtwork";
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

export function ProjectCover({ project }: { project: Project }) {
  const cover = covers.get(project.slug);
  return (
    <span className="skill-cover" aria-hidden="true" data-cover={cover}>
      {!cover && <ProjectArtwork slug={project.slug} />}
    </span>
  );
}
