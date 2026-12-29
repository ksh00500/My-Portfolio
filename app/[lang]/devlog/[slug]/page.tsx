import Link from "next/link";
import { notFound } from "next/navigation";
import { entryDate, getDevLog, rebuildParts } from "@/lib/dev-logs";
import type { Locale } from "@/lib/types";
import { LogBody } from "@/components/LogBody";
import { journalVisuals } from "@/lib/journal-visuals";
import "../journal.css";

type Props = {params: Promise<{lang: Locale; slug: string}>};
export async function generateMetadata({params}: Props) {
  const {lang, slug} = await params;
  const entry = await getDevLog(lang, slug);
  return entry ? {title: entry.title, description: journalVisuals(entry.body).prose.slice(0, 150)} : {};
}
export default async function Article({params}: Props) {
  const {lang, slug} = await params;
  const ko = lang === "ko";
  const entry = await getDevLog(lang, slug);
  if (!entry) notFound();
  const series = slug.startsWith("portfolio-rebuild-") ? await rebuildParts(lang) : [];
  const index = series.findIndex(p => p.slug === entry.slug);
  const prev = series[index - 1];
  const next = index >= 0 ? series[index + 1] : undefined;
  const root = "/" + lang + "/devlog";
  const project = entry.project_slug && encodeURIComponent(entry.project_slug);
  return <article className="journal">
    <div className="journal-article">
      <a href={root} className="journal-back">← {ko ? "개발 일지" : "Dev log"}</a>
      <header>
        <time dateTime={entry.entry_date}>{entryDate(entry.entry_date, lang)}</time>
        {project && <Link href={root + "?project=" + project}>{entry.project_name}</Link>}
        {index >= 0 && <span className="journal-issue">{ko ? "포트폴리오 리빌드" : "Rebuilding my portfolio"} · {slug.slice(-2)}</span>}
        <h1>{entry.title}</h1>
      </header>
      <LogBody text={entry.body} lang={lang} />
      {index >= 0 && <nav className="journal-related" aria-label={ko ? "연재 순서" : "Series navigation"}>
        {/* A new article starts at the top even when the previous article still fits the viewport. */}
        {prev && <a href={root + "/" + prev.slug}><small>← {ko ? "이전 글" : "Previous"}</small>{prev.title}</a>}
        {next ? <a href={root + "/" + next.slug}><small>{ko ? "다음 글" : "Next"} →</small>{next.title}</a>
          : <a href={"/" + lang + "?view=mind#tech"}><small>{ko ? "직접 보기" : "Explore"} ↗</small>{ko ? "스택 연결도와 마인드맵" : "Stack connections and mind map"}</a>}
      </nav>}
      <footer>
        {project && <Link href={"/" + lang + "/projects/" + project}>{entry.project_name} ↗</Link>}
        <a href={root}>{ko ? "모든 일지 보기" : "All entries"} →</a>
      </footer>
    </div>
  </article>;
}
