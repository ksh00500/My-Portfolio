"use client";

import { useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { youtubeId, type ProjectSlide } from "@/lib/project-media";
import type { Locale } from "@/lib/types";

const paths = {
  left: "M15 5l-7 7 7 7", right: "M9 5l7 7-7 7",
  expand: "M4 9V4h5m6 0h5v5m0 6v5h-5M9 20H4v-5",
  close: "M5 5l14 14M19 5L5 19", play: "M6 4l13 8-13 8z",
};
function Glyph({ icon }: { icon: keyof typeof paths }) {
  return <svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none"
    stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2"><path d={paths[icon]}/></svg>;
}

function Frame({ item, ko, expand }: { item: ProjectSlide; ko: boolean; expand?: () => void }) {
  const [failed, setFailed] = useState(false);
  const [loadPlayer, setLoadPlayer] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  if (failed) return <div className="reel-message" role="status">
    <span>{ko ? "미리보기를 불러오지 못했어요." : "Preview unavailable."}</span>
    <a href={item.url} target="_blank" rel="noopener noreferrer">{ko ? "원본 열기 ↗" : "Open original ↗"}</a>
  </div>;
  if (item.kind === "youtube") {
    return loadPlayer
      ? <iframe src={"https://www.youtube-nocookie.com/embed/" + youtubeId(item.url) + "?autoplay=1"}
          title={item.caption} referrerPolicy="strict-origin-when-cross-origin" allow="autoplay; fullscreen; picture-in-picture" allowFullScreen />
      : <button type="button" className="reel-message" onClick={() => setLoadPlayer(true)}>
          <Glyph icon="play"/>{ko ? "YouTube 영상 재생" : "Play on YouTube"}
        </button>;
  }
  if (item.kind === "video") return <>
    <video ref={video} src={item.url} poster={item.poster} preload={item.poster ? "none" : "metadata"}
      playsInline controls={loadPlayer || !item.poster} aria-label={item.caption} onError={() => setFailed(true)}
      onClick={() => { if (!loadPlayer && item.poster) startVideo(); }} />
    {item.poster && !loadPlayer && <button type="button" className="reel-play" onClick={startVideo}
      aria-label={ko ? "영상 재생" : "Play video"}><Glyph icon="play"/></button>}
  </>;
  function startVideo() {
    setLoadPlayer(true);
    video.current?.focus();
    void video.current?.play().catch(() => { /* Native controls remain available for retry. */ });
  }
  const image = <img src={item.url} alt={item.caption} draggable={false} referrerPolicy="no-referrer"
    onError={() => setFailed(true)} />;
  if (!expand) return image;
  return <button className="reel-image" type="button" data-art={item.artwork}
    aria-label={(ko ? "이미지 확대 " : "Enlarge image ") + item.caption} onClick={expand} aria-haspopup="dialog">
    {item.artwork === "lobby" && <img className="reel-board" src="/images/senro-board.svg" alt="" draggable={false} />}
    {image}<span className="reel-enlarge"><Glyph icon="expand"/></span>
  </button>;
}

function Gallery({ slides, ko }: { slides: ProjectSlide[]; ko: boolean }) {
  const [position, setPosition] = useState(0);
  const [large, setLarge] = useState(false);
  const viewer = useRef<HTMLDialogElement>(null);
  const inline = useRef<HTMLDivElement>(null);
  const start = useRef<{x: number; y: number} | null>(null);
  const active = slides[position];
  const count = slides.length;
  function move(delta: number) { setPosition(i => (i + delta + count) % count); }
  function open() {
    setLarge(true);
    viewer.current?.showModal();
  }
  function focusInline() {
    requestAnimationFrame(() => {
      inline.current?.querySelector<HTMLElement>("button, video[controls], a")?.focus({ preventScroll: true });
    });
  }
  function navigate(event: KeyboardEvent<HTMLElement>) {
    if (count < 2 || event.target instanceof HTMLVideoElement || event.altKey || event.metaKey || event.ctrlKey) return;
    if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
      event.preventDefault();
      move(event.key === "ArrowLeft" ? -1 : 1);
      if (!large && event.target instanceof Element && event.target.closest(".reel-stage")) focusInline();
    }
  }
  const stage = (expanded: boolean) => (
    <div className="reel" role="group" aria-label={ko ? "프로젝트 미디어" : "Project media"}>
      <div className="reel-stage" data-kind={active.kind}
        onTouchStart={e => {
          const t = e.touches[0];
          start.current = e.touches.length === 1 && active.kind === "image" ? { x: t.clientX, y: t.clientY } : null;
        }}
        onTouchCancel={() => { start.current = null; }}
        onTouchEnd={e => {
          const from = start.current;
          start.current = null;
          if (!from || count < 2) return;
          const t = e.changedTouches[0], dx = t.clientX - from.x;
          if (Math.abs(dx) > 48 && Math.abs(dx) > Math.abs(t.clientY - from.y) * 1.6) move(dx < 0 ? 1 : -1);
        }}>
        {expanded === large && <Frame key={position} item={active} ko={ko} expand={expanded ? undefined : open}/>}
      </div>
      <div className="reel-bar">
        <span className="reel-caption" role="status">
          {count > 1 && <b>{position + 1} / {count}</b>}
          {active.caption}
        </span>
        {count > 1 && <span className="reel-arrows">
          <button type="button" aria-label={ko ? "이전 자료" : "Previous media"} onClick={() => move(-1)}><Glyph icon="left"/></button>
          <button type="button" aria-label={ko ? "다음 자료" : "Next media"} onClick={() => move(1)}><Glyph icon="right"/></button>
        </span>}
      </div>
    </div>
  );
  return <>
    <div ref={inline} inert={large} onKeyDown={navigate}>{stage(false)}</div>
    <dialog ref={viewer} className="reel-viewer" aria-label={ko ? "자료 크게 보기" : "Media viewer"}
      onClose={() => { setLarge(false); focusInline(); }} onKeyDown={navigate} onCancel={e => e.stopPropagation()}
      onClick={e => { if (e.target === e.currentTarget) viewer.current?.close(); }}>
      <button className="reel-dismiss" type="button" aria-label={ko ? "확대 닫기" : "Close viewer"}
        onClick={() => viewer.current?.close()}><Glyph icon="close"/></button>
      {large && stage(true)}
    </dialog>
  </>;
}

export function ProjectMedia({ slides, lang, children }: {
  slides: ProjectSlide[]; lang: Locale; children?: ReactNode;
}) {
  const [demo, setDemo] = useState(false);
  const ko = lang === "ko";
  const videoOnly = slides.every(s => s.kind !== "image");
  return <div className="project-media">
    {children && slides.length > 0 && <div className="reel-modes">
      <button type="button" aria-pressed={!demo} onClick={() => setDemo(false)}>
        {videoOnly ? ko ? "영상 보기" : "Video" : ko ? "자료 보기" : "Media"}
      </button>
      <button type="button" aria-pressed={demo} onClick={() => setDemo(true)}>
        {ko ? "직접 체험" : "Try it"}
      </button>
    </div>}
    {demo || !slides.length ? children : <Gallery key={slides.map(item => item.url).join("\n")} slides={slides} ko={ko} />}
  </div>;
}
