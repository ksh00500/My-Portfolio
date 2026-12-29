import Link from "next/link";
import Image from "next/image";
import { entryDate, listDevLogs, logProjects, rebuildParts } from "@/lib/dev-logs";
import { publicCopy } from "@/lib/repository";
import type { Locale } from "@/lib/types";
import "./journal.css";

type Props = {
  params: Promise<{ lang: Locale }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};
function param(value: string | string[] | undefined) {
  return typeof value === "string" ? value.trim().slice(0, 128) : "";
}
export async function generateMetadata({ params }: Props) {
  return {title: (await publicCopy())["devlog.title"][(await params).lang]};
}
export default async function Journal({ params, searchParams }: Props) {
  const { lang } = await params;
  const ko = lang === "ko";
  const copy = await publicCopy();
  const search = await searchParams;
  const project = param(search.project);
  const q = param(search.q);
  const page = Math.min(100000, Math.max(1, Math.floor(Number(param(search.page))) || 1));
  const [{entries, more}, projects, series] = await Promise.all([listDevLogs(lang, {project, q, page}), logProjects(lang), rebuildParts(lang)]);
  const root = "/" + lang + "/devlog";
  const href = (p: number) => root + "?" + new URLSearchParams({project, q, page: String(p)});
  const filtering = !!(q || project || page > 1);
  return (
    <section className="journal">
      <div className="journal-index">
        <h1>{copy["devlog.title"][lang]}</h1>
        <p className="journal-lede">{copy["devlog.description"][lang]}</p>
        {!filtering && series.length > 0 && <Link href={root + "/" + series[0].slug} className="journal-series">
          <span>{ko ? "포트폴리오 리빌드" : "Rebuilding my portfolio"} <small>{ko ? series.length + "편" : series.length + " entries"}</small></span>
          <span>{ko ? "첫 글부터 읽기" : "Start from the beginning"} →</span>
        </Link>}
        {(entries.length > 0 || filtering) && (
          <form action={root} role="search" className="journal-filters" key={project + "/" + q}>
            {projects.length > 0 && <select name="project" defaultValue={project} aria-label={ko ? "프로젝트" : "Project"}>
              <option value="">{ko ? "모든 프로젝트" : "All projects"}</option>
              {projects.map(p => <option key={p.slug} value={p.slug}>{p.name}</option>)}
            </select>}
            <input name="q" type="search" aria-label={ko ? "제목과 본문 검색" : "Search title and text"} defaultValue={q} maxLength={128} placeholder={ko ? "제목과 본문 검색" : "Search entries"} />
            <button>{ko ? "검색" : "Search"}</button>
          </form>
        )}
        {!entries.length && <div className="journal-empty">
          <span aria-hidden="true" />
          <p>{filtering ? (ko ? "조건에 맞는 글이 없습니다." : "No matching entries.") : copy["devlog.empty"][lang]}</p>
          <Link href={filtering ? root : "/" + lang + "/projects"}>{filtering ? (ko ? "모두 보기" : "Clear filters") : (ko ? "프로젝트 둘러보기" : "Browse projects")} →</Link>
        </div>}
        <ol className="journal-list">{entries.map((entry,index) => (
          <li key={entry.slug}>
            <time dateTime={entry.entry_date}>{entryDate(entry.entry_date, lang)}</time>
            <a href={root + "/" + entry.slug} data-illustrated={entry.comparison ? "" : undefined}>
              {entry.comparison && <div className="jc-thumbs" data-part={entry.comparison.part} aria-hidden="true">
                {[entry.comparison.before,entry.comparison.after].map(image =>
                  <div className="jc-mini" key={image.src}>
                    <Image alt="" fill loading={index === 0 ? "eager" : "lazy"} sizes="(max-width: 840px) 42vw, 118px" src={image.src} />
                  </div>)}
                <i>→</i>
              </div>}
              {series.some(p => p.slug === entry.slug) && <span>
                {ko ? "포트폴리오 리빌드" : "Rebuilding my portfolio"} · {entry.slug.slice(-2)}
              </span>}
              {entry.project_name && <span>{entry.project_name}</span>}
              <h2>{entry.title}</h2>
              <p>{entry.body.replace(/^(?:## |- |```.*$)/gm, "").trim()}</p>
              <b aria-hidden="true">↗</b>
            </a>
          </li>
        ))}</ol>
        {(page > 1 || more) && <nav className="journal-pages" aria-label={ko ? "일지 페이지" : "Journal pages"}>
          {page > 1 && <a href={href(page - 1)}>← {ko ? "이전" : "Previous"}</a>}
          {more && <a href={href(page + 1)}>{ko ? "다음" : "Next"} →</a>}
        </nav>}
      </div>
    </section>
  );
}
