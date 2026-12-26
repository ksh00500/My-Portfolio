import type { Locale, Technology } from "@/lib/types";

// The emblem is decorative. Names, counts and project associations always come from the atlas.
function symbolFor(name: string, category: string) {
  const text = name.toLowerCase();
  if (text.includes("typescript")) return "ts";
  if (text.includes("socket.io")) return "socket";
  if (text.includes("nestjs")) return "nest";
  if (text.includes("next.js")) return "next";
  if (text.includes("node.js")) return "node";
  if (text.includes("fastapi")) return "bolt";
  if (text.includes("mcp")) return "mcp";
  if (text.includes("react")) return "react";
  if (text.includes("python")) return "python";
  if (text.includes("phaser")) return "game";
  if (text.includes("aws")) return "cloud";
  if (text.includes("vue.js")) return "vue";
  if (text.includes("prisma")) return "prisma";
  if (text.includes("lightgbm")) return "layers";
  if (text.includes("java") && !text.includes("javascript")) return "coffee";
  if (text.includes("docker")) return "box";
  if (text.includes("git")) return "branch";
  if (text.includes("linux")) return "terminal";
  switch (category) {
    case "Database": return "data";
    case "Mobile": return "phone";
    case "Cloud & Infrastructure": return "cloud";
    case "Data & ML": return "layers";
    case "Collaboration": return "messages";
    case "Game Development": return "game";
    case "Design": return "pen";
    default: return "code";
  }
}

const outlines: Record<string, string> = {
  vue: "M3 8h10l11 18L35 8h10L24 42ZM13 8h6l5 9 5-9h6",
  prisma: "M6 33 26 4l15 35-23 5ZM26 4l-8 40",
  data: "M7 12a17 7 0 1 0 34 0a17 7 0 1 0-34 0M7 12v24c0 9 34 9 34 0V12M7 23c0 9 34 9 34 0",
  bolt: "M36 4 9 27h13l-6 17 24-26H27z",
  mcp: "m6 21 14-14a8 8 0 1 1 11 11L19 30m-7-5 10-10m18 12L26 41l-6-6 15-15a6 6 0 0 1 9 8L32 40",
  game: "M17 12h14q8 0 10 9l3 12q1 9-7 6l-7-7H18l-7 7q-8 3-7-6l3-12q2-9 10-9ZM11 23h10m-5-5v10m14-3h.5m5-5h.5",
  next: "M11 38V10l25 30M36 10v18",
  branch: "M12 14v20M12 3a5 5 0 1 1 0 10 5 5 0 1 1 0-10M12 35a5 5 0 1 1 0 10 5 5 0 0 1 0-10M36 3a5 5 0 1 1 0 10 5 5 0 1 1 0-10M36 14q0 11-12 11T12 34",
  terminal: "m7 10 14 14L7 38m18-1h16",
  coffee: "M8 22h27v8c0 14-27 14-27 0ZM35 23h3c8 0 5 10-4 10M6 44h32M17 15C9 9 24 9 19 4m8 11c-7-4 7-7 3-11",
  box: "m24 4 19 10v20L24 44 5 34V14Zm0 40V24L5 14m19 10 19-10m-10 5L14 9",
  phone: "M15 4h18q4 0 4 4v32q0 4-4 4H15q-4 0-4-4V8q0-4 4-4M21 38h6",
  cloud: "M13 37a10 10 0 1 1-1-20 13 13 0 0 1 25 3 8.6 8.6 0 0 1-1 17Z",
  layers: "M4 15 24 4l20 11-20 10ZM5 25l19 10 19-10M5 34l19 10 19-10",
  messages: "M7 8h34v25H22l-10 8v-8H7ZM14 17h20m-20 7h12",
  pen: "M8 40l5-16L32 5l11 11-19 19Zm5-16 11 11M27 10l11 11",
  code: "M16 14 5 24l11 10m16-20 11 10-11 10M28 9l-8 30",
};

function SymbolMark({ symbol }: { symbol: string }) {
  switch (symbol) {
    case "socket": return (
      <>
        <circle cx="24" cy="24" r="20" strokeWidth="3" />
        <path fill="currentColor" stroke="none" d="M12 24 31 9l-8 14Zm24 0L17 39l8-14Z" />
      </>
    );
    case "ts": return (
      <path strokeWidth="4.8" d="M4 13h18m-9 0v24m29-21c-3-5-15-5-15 2 0 8 16 4 16 13 0 8-13 9-17 3" />
    );
    case "node": return (
      <path strokeWidth="3" d="M24 2 43 13v22L24 46 5 35V13ZM17 31V17h8q7 0 7 7v7" />
    );
    case "nest": return (
      <path fill="currentColor" stroke="none" d="M9 5q13 0 16 8l8-2-1 5 8 6-5 5-4-3-3 4 7 2q4 0 9-6-1 18-20 20l5-6q-11 5-20-1 8 0 9-6-7 4-14-2 9 2 7-6L4 19l7-6 6-1Z" />
    );
    case "react": return (
      <>
        {[0, 60, 120].map((angle) => <ellipse key={angle} cx="24" cy="24" rx="22" ry="8" strokeWidth="2.5" transform={`rotate(${angle} 24 24)`} />)}
        <circle cx="24" cy="24" r="3" fill="currentColor" />
      </>
    );
    case "python": return (
      <>
        {[0, 180].map((angle) => <path key={angle} transform={`rotate(${angle} 24 24)`} fill="currentColor" fillRule="evenodd" stroke="none"
          d="M14 12V8q0-5 10-5t10 5v9q0 5-6 5h-8q-9 0-9 10H8q-6 0-6-9t6-9h17v-2ZM20 7a2 2 0 1 0 .1 0" />)}
      </>
    );
    default: return <path d={outlines[symbol]} fill={symbol === "bolt" ? "currentColor" : "none"} />;
  }
}

export function SkillIcon({ tech }: { tech: Technology }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 48 48" stroke="currentColor" strokeWidth="3.6"
      strokeLinecap="round" strokeLinejoin="round" fill="none" width="20" height="20">
      <SymbolMark symbol={symbolFor(tech.name, tech.category)} />
    </svg>
  );
}

export function SkillGlass({ tech }: { tech: Technology }) {
  const symbol = symbolFor(tech.name, tech.category);
  return (
    <span className="skill-glass" data-symbol={symbol} aria-hidden="true">
      <SkillIcon tech={tech} />
    </span>
  );
}

export function SkillBead({ tech, count, lang, controls, active, related, featured, onChoose }: {
  tech: Technology;
  count: number;
  lang: Locale;
  controls: string;
  active: boolean;
  featured: boolean;
  related: boolean;
  onChoose: (tech: Technology) => void;
}) {
  const countLabel = lang === "ko"
    ? count ? `프로젝트 ${count}개` : "연결 프로젝트 미등록"
    : count ? `${count} project${count === 1 ? "" : "s"}` : "No project links recorded";
  return (
    <button
      type="button"
      data-skill={tech.id}
      data-projects={count}
      data-featured={featured || undefined}
      aria-label={`${tech.name}, ${countLabel}`}
      aria-controls={controls}
      aria-pressed={active}
      data-linked={related || undefined}
      className="skill-key"
      onClick={() => onChoose(tech)}
    >
      <SkillGlass tech={tech} />
      <span className="skill-name">{tech.name}</span>
    </button>
  );
}
