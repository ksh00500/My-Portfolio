import { useId, type CSSProperties } from "react";
import type { FolderKey } from "@/lib/stack-connections";

// Redraw the same tab and folded lip at both sizes. A second sheet and
// a distinct line symbol keep the folders legible without their colors.
const artwork = {
  products: ["#139575", "M12 2 22 7.5 12 13 2 7.5ZM2 7.5V17L12 22 22 17V7.5M12 13V22M7 5L17 10.3"],
  personal: ["#4281cf", "M16.1 6.7a4.1 4.1 0 1 1-8.2 0 4.1 4.1 0 1 1 8.2 0ZM4 21v-1a8 6 0 0 1 16 0v1"],
  teams: ["#8663c8", "M12.5 7.2a3.6 3.6 0 1 1-7.2 0 3.6 3.6 0 0 1 7.2 0ZM2 20a6.9 6 0 0 1 13.8 0M16 4a3.6 3.6 0 0 1 0 6.9M18 14.4q4 1.3 4 5.6"],
  academic: ["#ce8429", "M1 8.3 12 3l11 5.3-11 5.3ZM5 10.5v6.3q7 5.3 14 0v-6.3M22.8 8.5v7.1"],
  work: ["#4c7990", "M8 7V5q0-2 2-2h4q2 0 2 2v2M4 7H20Q22 7 22 9V19Q22 21 20 21H4Q2 21 2 19V9Q2 7 4 7ZM2 12Q12 16 22 12M12 13V16"],
  other: ["#737f84", "M6 7h12M6 12h12M6 17h8"],
} as const;

export function ProjectFolder({ kind }: { kind: FolderKey }) {
  const id = useId().replace(/[^a-z0-9_-]/gi, "") + "-lip";
  const [color, symbol] = artwork[kind];
  return <svg className="folder-art" viewBox="0 0 64 56" fill="none" aria-hidden="true"
    style={{ "--folder-ink": color } as CSSProperties}>
    <defs>
      <linearGradient id={id} x1="0" x2=".22" y1="0" y2="1">
        <stop stopColor="white" stopOpacity=".42" /><stop offset=".55" stopColor="white" stopOpacity=".12" />
        <stop offset="1" stopColor="white" stopOpacity="0" />
      </linearGradient>
    </defs>
    <path d="M3 11Q3 5 9 5h13q3 0 5 2l4 4h24q6 0 6 6v27q0 7-7 7H10q-7 0-7-7Z" fill="currentColor"/>
    <g className="folder-sheets">
      <rect x="8" y="13" width="48" height="29" rx="3" fill="white" fillOpacity=".72" transform="rotate(-6 32 27)" />
      <rect x="8" y="16" width="48" height="28" rx="3" fill="white" />
    </g>
    <g className="folder-lip">
      <path d="M1.5 25Q1 20 7 20h50q6 0 5.5 5L60 46q-.6 6-7 6H11q-6.4 0-7-6Z" fill="currentColor"/>
      <path d="M1.5 25Q1 20 7 20h50q6 0 5.5 5L60 46q-.6 6-7 6H11q-6.4 0-7-6Z" fill={"url(#" + id + ")"} />
      <path d={symbol} transform="translate(20.5 24.2) scale(.95)" stroke="white" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"/>
    </g>
  </svg>;
}
