"use client";
import { useRef, useState, useEffect } from "react";
import type { Locale } from "@/lib/types";

function useCopyAddress(lang: Locale, kind: "project" | "email") {
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState("");
  const address = useRef<HTMLInputElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(() => {
    if (manual) address.current?.select();
  }, [manual]);
  useEffect(() => () => {
    if (timer.current) clearTimeout(timer.current);
  }, []);
  async function copy(value: string) {
    if (timer.current) clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(value);
      setManual("");
      setStatus(kind === "project"
        ? lang === "ko" ? "링크를 복사했습니다." : "Link copied."
        : lang === "ko" ? "이메일을 복사했습니다." : "Email copied.");
      timer.current = setTimeout(() => setStatus(""), 4000);
    } catch {
      setManual(value);
      address.current?.select();
      setStatus(lang === "ko"
        ? "자동 복사가 차단됐어요. 아래 주소를 직접 복사해 주세요."
        : "Automatic copying is unavailable. Copy the address below.");
    }
  }
  const field = !!manual && (
    <input
      ref={address}
      aria-label={kind === "project"
        ? lang === "ko" ? "프로젝트 링크" : "Project link"
        : lang === "ko" ? "이메일 주소" : "Email address"}
      readOnly
      value={manual}
      onFocus={(event) => event.currentTarget.select()}
      onClick={(event) => event.currentTarget.select()}
    />
  );
  return { copy, status, field };
}

export function CopyEmail({ email, lang }: { email: string; lang: Locale }) {
  const { copy, status, field } = useCopyAddress(lang, "email");
  return (
    <div className="copy-email">
      <button type="button" onClick={() => copy(email)}>
        {lang === "ko" ? "주소 복사" : "Copy email"}
        <span aria-hidden="true">⧉</span>
      </button>
      <span role="status">{status}</span>
      {field}
    </div>
  );
}

export function CopyProjectLink({ slug, lang }: { slug: string; lang: Locale }) {
  const { copy, status, field } = useCopyAddress(lang, "project");
  return (
    <div className="copy-project">
      <button type="button" onClick={() => copy(new URL(
        `/${lang}/projects/${encodeURIComponent(slug)}`, window.location.origin,
      ).href)}>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M10 8l3-3a4.25 4.25 0 0 1 6 6l-3 3M8 10l-3 3a4.25 4.25 0 0 0 6 6l3-3M9 15l6-6" />
        </svg>
        {lang === "ko" ? "링크 복사" : "Copy link"}
      </button>
      <span role="status">{status}</span>
      {field}
    </div>
  );
}

export function PrintResume({ lang }: { lang: Locale }) {
  return (
    <button className="text-link print-button" type="button" onClick={() => window.print()}>
      {lang === "ko" ? "PDF로 저장" : "Save as PDF"}
      <span aria-hidden="true">↓</span>
    </button>
  );
}
