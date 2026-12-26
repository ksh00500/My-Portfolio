"use client";

import { usePathname, useRouter } from "next/navigation";
import { useLayoutEffect, useRef, useState, type ReactNode } from "react";
import type { Locale } from "@/lib/types";
import { projectOrigin } from "./PortfolioNavState";

const backLabels: Record<string, [string, string]> = {
  intro: ["첫 화면으로 돌아가기", "Back to intro"],
  featured: ["대표작으로 돌아가기", "Back to featured project"],
  projects: ["검색 결과로 돌아가기", "Back to results"],
  tech: ["기술로 돌아가기", "Back to skills"],
  recognition: ["수상 내역으로 돌아가기", "Back to awards"],
};

export function ProjectPreview({ children, lang }: { children: ReactNode; lang: Locale }) {
  const ref = useRef<HTMLDialogElement>(null);
  const closing = useRef(false);
  const router = useRouter();
  const ko = lang === "ko";
  const pathname = usePathname();
  const [from] = useState(() => projectOrigin(pathname));
  const label = backLabels[from?.link.dataset.projectOrigin || "projects"];

  function dismiss() {
    if (closing.current) return;
    closing.current = true;
    router.back();
  }

  useLayoutEffect(() => {
    const dialog = ref.current!;
    closing.current = false;
    dialog.showModal();
    dialog.scrollTop = 0;
    return () => {
      dialog.close();
      // Wait for history restoration and the browser's native dialog focus
      // handling. Skip redirects and the development Strict Mode remount.
      requestAnimationFrame(() => {
        if (!from?.link.isConnected || dialog.open || location.href !== from.url) return;
        from.link.focus({ preventScroll: true });
        // Cancel any pending fragment animation, even if a sticky link
        // happens to have the same viewport coordinates during the scroll.
        window.scrollTo({ top: from.scrollTop, behavior: "instant" });
        // Rotating the phone can move a station from a vertical route to a
        // horizontal one. Keep the original scroll position if it still fits.
        if (from.link.dataset.projectOrigin === "tech") {
          const { top, bottom } = from.link.getBoundingClientRect();
          const header = parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0;
          if (top < header || bottom > window.innerHeight) {
            from.link.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
          }
        }
      });
    };
  }, [from]);

  return (
    <dialog
      ref={ref}
      className="project-preview"
      lang={lang}
      aria-labelledby="preview-title"
      onCancel={(event) => {
        event.preventDefault();
        dismiss();
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const box = event.currentTarget.getBoundingClientRect();
        if (event.clientX < box.left || event.clientX > box.right ||
            event.clientY < box.top || event.clientY > box.bottom) dismiss();
      }}
    >
      <div className="preview-controls">
        <button type="button" onClick={dismiss}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 12H3m8-8-8 8 8 8" /></svg>
          {label?.[ko ? 0 : 1] || (ko ? "돌아가기" : "Go back")}
        </button>
        <button type="button" aria-label={ko ? "상세 닫기" : "Close details"} onClick={dismiss}>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19" /></svg>
        </button>
      </div>
      {children}
    </dialog>
  );
}
