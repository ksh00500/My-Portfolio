import type { Technology } from "@/lib/types";
import { SkillIcon } from "./SkillBead";

export function Mark({ tech }: { tech: Technology }) {
  return <span className="stack-mark" data-tech={tech.name.split(/[ .·(]/)[0]} aria-hidden="true">
    {tech.name.startsWith("AWS") ? <svg viewBox="0 0 48 48" fill="currentColor">
      <text x="24" y="29" fontSize="23" fontWeight="660" textAnchor="middle" letterSpacing="-1">aws</text>
      <path d="M5 32q17 12 36 2M36 32l6 1-2 5" stroke="#f09017" strokeWidth="2.6" strokeLinecap="round" fill="none"/>
    </svg> : tech.name.startsWith("Android") ? <svg viewBox="0 0 48 48" fill="currentColor">
      <path d="M3 35a21 21 0 0 1 42 0Z" /><path d="M15 18 9 8m24 10 6-10" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5"/>
      <g fill="white"><circle cx="14" cy="27" r="2"/><circle cx="34" cy="27" r="2"/></g>
    </svg> : tech.name.startsWith("Docker") ? <svg viewBox="0 0 48 48" fill="currentColor">
      <path d="M2 24h31q4 0 6-2-3-3-2-8 5 2 6 6l5 1q-2 6-8 6Q34 41 17 40 4 40 2 24Z"/>
      {[0,1,2,3,4,6,7,8,12].map(i => <rect key={i} x={5+6*(i%5)} y={17-6*Math.floor(i/5)} width="5" height="5" rx=".5"/>)}
    </svg> : <SkillIcon tech={tech} />}
  </span>;
}
