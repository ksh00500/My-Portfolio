"use client";

import Link from "next/link";
import type { Locale } from "@/lib/types";
import { ProjectArtwork } from "./ProjectArtwork";
import { useTabState } from "./PortfolioNavState";
import { useSwipe } from "./useSwipe";

type Pick = { slug: string; name: string; credit: string; coverUrl?: string };

export function WorkReel({ items, lang }: { items: Pick[]; lang: Locale }) {
  const ko = lang === "ko";
  const [current, select] = useTabState("reel", 0);
  const active = current % items.length;
  const change = (by: number) => select((active + by + items.length) % items.length);
  const gestures = useSwipe(change);
  return (
    <nav className="opening-feature work-reel" aria-label={ko ? "추천 프로젝트" : "Project highlights"} {...gestures}>
      <div className="reel-track" aria-live="polite" aria-atomic="true">
        {items.map((item, index) => (
          <Link
            key={item.slug}
            href={`/${lang}/projects/${encodeURIComponent(item.slug)}`}
            scroll={false}
            aria-haspopup="dialog"
            data-project-origin="intro"
            data-current={active === index}
          >
            <ProjectArtwork slug={item.slug} coverUrl={item.coverUrl} />
            <span className="reel-copy">
              <strong>{item.name}<span aria-hidden="true"> ↗</span></strong>
              <small>{item.credit}</small>
            </span>
          </Link>
        ))}
      </div>
      {items.length > 1 && (
        <div className="reel-nav">
          <button type="button" aria-label={ko ? "이전 추천작" : "Previous highlight"} onClick={() => change(-1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
          </button>
          <button type="button" aria-label={ko ? "다음 추천작" : "Next highlight"} onClick={() => change(1)}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
          </button>
        </div>
      )}
      <span className="reel-position" aria-hidden="true">
        {items.map((item, i) => <i key={item.slug} data-current={i === active} />)}
      </span>
    </nav>
  );
}
