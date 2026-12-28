"use client";

import Link from "next/link";
import Image from "next/image";
import { useRef, type KeyboardEvent } from "react";
import { ProjectArtwork } from "./ProjectArtwork";
import { useTabState } from "./PortfolioNavState";
import { useSwipe } from "./useSwipe";
import type { Locale } from "@/lib/types";

export interface FeaturedStory {
  coverUrl?: string;
  showLobby?: boolean;
  name: string;
  slug: string;
  summary: string;
  description: string;
  role: string;
  period: string;
  status: string;
  technologies: string[];
  contributions: string;
  result: string;
  metrics: { id: string; name: string; value: string; verified: boolean }[];
  liveUrl: string | null;
}

function LobbyPreview({ ko }: { ko: boolean }) {
  const viewer = useRef<HTMLDialogElement>(null);
  const alt = ko ? "SENRO 모바일 로비의 AI 대국과 온라인 대국 선택 화면" : "SENRO mobile lobby with AI and online matches";
  const label = ko ? "실제 화면 확대" : "Enlarge screenshot";
  return (
    <div className="senro-stage">
      <button type="button" onClick={() => viewer.current?.showModal()} aria-haspopup="dialog" aria-label={label}>
        <span className="senro-board" aria-hidden="true" />
        <span className="product-phone">
          <Image src="/images/senro-lobby.jpg" alt={alt} width={375} height={844} unoptimized />
        </span>
        <span className="enlarge">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10V4h6m4 0h6v6m0 4v6h-6m-4 0H4v-6" /></svg>
          {label}
        </span>
      </button>
      <dialog
        className="lobby-viewer"
        ref={viewer}
        aria-label={alt}
        onClick={(event) => { if (event.target === event.currentTarget) viewer.current?.close(); }}
      >
        <button type="button" onClick={() => viewer.current?.close()}>
          {ko ? "닫기" : "Close"} <span aria-hidden="true">×</span>
        </button>
        <Image src="/images/senro-lobby.jpg" alt={alt} width={375} height={844} unoptimized />
      </dialog>
    </div>
  );
}

export function FeaturedSequence({ story, lang }: { story: FeaturedStory; lang: Locale }) {
  const ko = lang === "ko";
  const senro = story.slug === "senro" && /^https:\/\/(www\.)?senro\.site\/?$/i.test(story.liveUrl ?? "");
  const originalSummary = ko
    ? "단독 기획·개발·배포·운영한 실시간 웹·Android 게임. AI 대전 엔진 제공."
    : "A real-time web and Android game independently planned, built, launched, and operated, featuring an AI opponent.";
  const summary = senro && story.summary === originalSummary
    ? ko ? "웹과 안드로이드에서 즐기는 실시간 타일 전략 게임" : "A real-time tile strategy game for web and Android"
    : story.summary;
  const hasRole = Boolean(story.role || story.contributions || story.technologies.length);
  const hasResults = Boolean(story.metrics.length || story.result);
  const sections = [
    { key: "intro", label: ko ? "서비스 소개" : "Overview" },
    ...(hasRole ? [{ key: "role", label: ko ? "담당 역할" : "My role" }] : []),
    ...(hasResults ? [{ key: "results", label: ko ? "성과" : "Results" }] : []),
  ];
  const [current, choose] = useTabState("featured-" + story.slug, "intro");
  const tabs = useRef<HTMLDivElement>(null);
  const index = Math.max(0, sections.findIndex((section) => section.key === current));
  const offset = (n: number) => (index + n + sections.length) % sections.length;
  const swipe = useSwipe((step) => choose(sections[offset(step)].key));
  function navigate(event: KeyboardEvent) {
    const target = new Map([
      ["ArrowRight", offset(1)], ["ArrowLeft", offset(-1)], ["Home", 0], ["End", sections.length - 1],
    ]).get(event.key);
    if (target === undefined) return;
    event.preventDefault();
    choose(sections[target].key);
    tabs.current?.querySelectorAll("button")[target]?.focus({ preventScroll: true });
  }
  return (
    <div className="spotlight" data-topic={sections[index].key}>
      <div className="spotlight-title">
        <span className="eyebrow">02 / FEATURED PROJECT</span>
        <div>
          <h2 id="featured-title">{story.name}</h2>
          <span className="project-state" data-live={!!story.liveUrl}>{story.status}</span>
        </div>
      </div>
      {senro && !story.coverUrl && story.showLobby !== false ? (
        <LobbyPreview ko={ko} />
      ) : (
        <div className="spotlight-cover"><ProjectArtwork slug={story.slug} coverUrl={story.coverUrl} /></div>
      )}
      <div className="story" {...swipe}>
        <div className="story-nav" ref={tabs} role="tablist" aria-labelledby="featured-title" onKeyDown={navigate}>
          {sections.map(({ key, label }, i) => (
            <button
              type="button" role="tab" key={key}
              id={`story-tab-${key}`} aria-controls={`story-panel-${key}`}
              aria-selected={index === i} tabIndex={index === i ? 0 : -1}
              onClick={() => choose(key)}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="story-pages">
          {sections.map(({ key, label }, i) => (
            <article
              role="tabpanel" key={key} tabIndex={0}
              id={`story-panel-${key}`} aria-labelledby={`story-tab-${key}`}
              data-active={i === index}
            >
              <h3>{label}</h3>
              {key === "intro" && (
                <>
                  <p className="story-lead">{summary || story.name}</p>
                  {story.description && story.description !== story.summary
                    ? <p>{story.description}</p>
                    : senro && <p>{ko
                      ? "같은 색 타일을 세 개 이상 연결해 먼저 7점을 얻으면 이깁니다. AI와 연습하거나 친구를 초대해 대결할 수 있어요."
                      : "Connect at least three tiles of one color and be first to seven points. Practice against the AI or invite a friend."}</p>}
                  <p className="story-period">{story.period}</p>
                </>
              )}
              {key === "role" && (
                <>
                  {story.role && <p className="story-lead">{story.role}</p>}
                  {story.contributions && <p>{story.contributions}</p>}
                  {story.technologies.length > 0 && <p>{story.technologies.join(" · ")}</p>}
                  {senro && story.summary === originalSummary && !story.contributions && (
                    <ol className="story-stages">
                      {(ko ? ["기획", "개발", "배포", "운영"] : ["Plan", "Build", "Launch", "Operate"]).map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ol>
                  )}
                  <p className="story-period">{story.period}</p>
                </>
              )}
              {key === "results" && (
                <>
                  {story.result && <p>{story.result}</p>}
                  {!!story.metrics.length && (
                    <dl className="results-grid">
                      {story.metrics.map((m) => (
                        <div key={m.id}>
                          <dt>{m.name}{!m.verified && " *"}</dt>
                          <dd>{m.value}</dd>
                        </div>
                      ))}
                    </dl>
                  )}
                  {story.metrics.some((m) => !m.verified) && (
                    <p className="story-period">
                      {ko ? "* 프로젝트 기록 기준 수치입니다." : "* Figures from project records."}
                    </p>
                  )}
                </>
              )}
            </article>
          ))}
        </div>
        <div className="story-actions">
          <Link
            href={`/${lang}/projects/${encodeURIComponent(story.slug)}`}
            scroll={false}
            data-project-origin="featured"
            aria-haspopup="dialog"
          >
            {ko ? "프로젝트 상세" : "View project"} <span aria-hidden="true">↗</span>
          </Link>
          {story.liveUrl && (
            <a href={story.liveUrl} target="_blank" rel="noopener noreferrer">
              {ko ? "서비스 방문" : "Live site"} <span aria-hidden="true">↗</span>
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
