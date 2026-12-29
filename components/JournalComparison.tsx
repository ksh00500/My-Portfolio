"use client";

import Image from "next/image";
import { useId, useRef, useState, type KeyboardEvent } from "react";
import type { Comparison, Illustration } from "@/lib/journal-visuals";
import type { Locale } from "@/lib/types";
import "./journal-comparison.css";

function Expand() {
  return <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
    <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7"/>
  </svg>;
}

export function JournalComparison({pair, lang}: {pair: Comparison; lang: Locale}) {
  const ko = lang === "ko";
  const [overlap, setOverlap] = useState(false);
  const [position, setPosition] = useState(50);
  const [side, setSide] = useState<0 | 1>(0);
  const [zoom, setZoom] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const viewport = useRef<HTMLDivElement>(null);
  const title = useId();
  const labels = ko ? ["이전", "개선 후"] : ["Before", "After"];
  const photos = [pair.before, pair.after];
  const source = pair.part === "06" ? (ko ? "미디어 관리 과정을 재구성한 도식" : "Illustration of the two publishing workflows")
    : pair.part === "07" ? (ko ? "이전 화면은 12월 28일 코드와 당시 공개 데이터로 재현했습니다." : "The earlier view was recreated with the December 28 build and public data from that day.")
    : pair.part === "04" ? (ko ? "같은 목록의 일부입니다. 확대하면 전체 화면이 보입니다." : "A detail from the same list. Open either image for the full screen.")
    : "";
  const enlarge = (index: number) => {
    setZoom(false);
    setSide(index === 0 ? 0 : 1);
    dialog.current?.showModal();
  };
  function toggleZoom() {
    setZoom(!zoom);
    requestAnimationFrame(() => {
      const box = viewport.current;
      if (!box) return;
      box.scrollTop = (box.scrollHeight - box.clientHeight) * (pair.part === "04" ? .79 : .5);
      box.scrollLeft = (box.scrollWidth - box.clientWidth) / 2;
    });
  }
  function key(event: KeyboardEvent) {
    if (event.key === "ArrowLeft") setSide(0);
    if (event.key === "ArrowRight") setSide(1);
  }
  function picture(photo: Illustration, i: number) {
    return <Image fill unoptimized loading="eager" src={photo.src} alt={photo.caption} data-image={i} />;
  }
  const caption = (photo: Illustration, i: number) =>
    <span className="jc-caption"><b>{labels[i]}</b><span>{photo.caption}</span></span>;
  return <section className="journal-comparison" data-part={pair.part} aria-labelledby={title}>
    <div className="jc-top">
      <h2 id={title}>{pair.part === "06" ? (ko ? "작업 과정 비교" : "Publishing workflow") : (ko ? "화면 비교" : "Screen comparison")}</h2>
      <div className="jc-toggle" role="group" aria-label={ko ? "비교 방식" : "Comparison layout"}>
        <button type="button" aria-pressed={!overlap} onClick={()=>setOverlap(false)}>{ko ? "두 장 보기" : "Both"}</button>
        <button type="button" aria-pressed={overlap} onClick={()=>setOverlap(true)}>{ko ? "겹쳐 보기" : "Slider"}</button>
      </div>
    </div>
    {!overlap ? <div className="jc-grid">
      {photos.map((photo,i) => <a className="jc-pane" key={photo.src} href={photo.src}
        aria-label={labels[i] + " · " + photo.caption + (ko ? " 확대" : " · Enlarge")}
        onClick={e => {
          if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || !dialog.current?.showModal) return;
          e.preventDefault();
          enlarge(i);
        }}>
        <span className="jc-photo">{picture(photo, i)}<span className="jc-expand"><Expand/></span></span>
        {caption(photo, i)}
      </a>)}
    </div> : <>
      <div className="jc-photo jc-overlay">
        {picture(pair.after, 1)}
        <span className="jc-cut" style={{clipPath:"inset(0 " + (100-position) + "% 0 0)"}}>{picture(pair.before, 0)}</span>
        <span className="jc-line" style={{left:position+"%"}} aria-hidden="true">
          <svg width="42" height="42" viewBox="0 0 42 42"><path d="M17 15l-6 6 6 6m8-12 6 6-6 6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" fill="none"/></svg>
        </span>
        <input type="range" min={0} max={100} value={position}
          aria-label={ko ? "좌우로 밀어 이전과 개선 후 비교" : "Slide to compare before and after"}
          aria-valuetext={labels[0]+" "+position+"%, "+labels[1]+" "+(100-position)+"%"}
          onChange={e=>setPosition(Number(e.target.value))}/>
      </div>
      <div className="jc-grid jc-key">{photos.map((photo,i)=>
        <button type="button" key={photo.src} onClick={()=>enlarge(i)}>
          {caption(photo,i)}<Expand/>
        </button>)}</div>
    </>}
    {source && <p className="jc-source">{source}</p>}
    <dialog className="jc-dialog" ref={dialog} data-zoom={zoom || undefined} aria-label={ko ? "화면 확대" : "Enlarged view"} onKeyDown={key}
      onClick={e=>{if(e.target===dialog.current)dialog.current.close()}}>
      <div className="jc-tools">
        <div className="jc-toggle">{labels.map((label,i)=>
          <button key={label} type="button" aria-pressed={side === i} onClick={()=>setSide(i===0 ? 0 : 1)}>{label}</button>)}</div>
        <button type="button" className="jc-zoom" aria-pressed={zoom} onClick={toggleZoom}>
          {zoom ? ko ? "맞춤" : "Fit" : ko ? "확대" : "Zoom"}
        </button>
        <button type="button" className="jc-close" aria-label={ko ? "닫기" : "Close"} onClick={()=>dialog.current?.close()}>×</button>
      </div>
      <div className="jc-viewport" ref={viewport} tabIndex={zoom ? 0 : -1}>
        <div className="jc-full" onClick={toggleZoom}>{picture(photos[side], side)}</div>
      </div>
      <p aria-live="polite">{photos[side].caption}</p>
    </dialog>
  </section>;
}
