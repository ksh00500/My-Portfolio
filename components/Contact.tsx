"use client";
import { useRef, useState, useEffect } from "react";
import type { Locale } from "@/lib/types";

export function CopyEmail({ email, lang }: { email: string; lang: Locale }) {
  const [status, setStatus] = useState("");
  const [manual, setManual] = useState(false);
  const address = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (manual) address.current?.select();
  }, [manual]);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );
  async function copy() {
    if (timer.current) clearTimeout(timer.current);
    try {
      await navigator.clipboard.writeText(email);
      setManual(false);
      setStatus(lang === "ko" ? "이메일을 복사했습니다." : "Email copied.");
    } catch {
      setManual(true);
      address.current?.select();
      setStatus(
        lang === "ko"
          ? "자동 복사가 차단됐어요. 아래 주소를 직접 복사해 주세요."
          : "Automatic copying is unavailable. Copy the address below.",
      );
      return;
    }
    timer.current = setTimeout(() => setStatus(""), 4000);
  }
  return (
    <div className="copy-email">
      <button type="button" onClick={copy}>
        {lang === "ko" ? "주소 복사" : "Copy email"}
        <span aria-hidden="true">⧉</span>
      </button>
      <span role="status">{status}</span>
      {manual && (
        <input
          ref={address}
          aria-label={lang === "ko" ? "이메일 주소" : "Email address"}
          readOnly
          value={email}
          onFocus={(event) => event.currentTarget.select()}
          onClick={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
export function PrintResume({ lang }: { lang: Locale }) {
  return (
    <button
      className="text-link print-button"
      type="button"
      onClick={() => window.print()}
    >
      {lang === "ko" ? "PDF로 저장" : "Save as PDF"}
      <span aria-hidden="true">↓</span>
    </button>
  );
}
