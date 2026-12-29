import Link from "next/link";
import { notFound } from "next/navigation";
import { entryDate, getDevLog } from "@/lib/dev-logs";
import type { Locale } from "@/lib/types";
import { LogBody } from "@/components/LogBody";
import "../journal.css";

type Props = {params: Promise<{lang: Locale; slug: string}>};
export async function generateMetadata({params}: Props) {
  const {lang, slug} = await params;
  const entry = await getDevLog(lang, slug);
  return entry ? {title: entry.title, description: entry.body.slice(0, 150)} : {};
}
export default async function Article({params}: Props) {
  const {lang, slug} = await params;
  const ko = lang === "ko";
  const entry = await getDevLog(lang, slug);
  if (!entry) notFound();
  const root = "/" + lang + "/devlog";
  const project = entry.project_slug && encodeURIComponent(entry.project_slug);
  return <article className="journal">
    <div className="journal-article">
      <Link href={root} className="journal-back">← {ko ? "개발 일지" : "Dev log"}</Link>
      <header>
        <time dateTime={entry.entry_date}>{entryDate(entry.entry_date, lang)}</time>
        {project && <Link href={root + "?project=" + project}>{entry.project_name}</Link>}
        <h1>{entry.title}</h1>
      </header>
      <LogBody text={entry.body} />
      <footer>
        {project && <Link href={"/" + lang + "/projects/" + project}>{entry.project_name} ↗</Link>}
        <Link href={root}>{ko ? "모든 일지 보기" : "All entries"} →</Link>
      </footer>
    </div>
  </article>;
}
