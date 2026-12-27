import { useId } from "react";
import type { Project } from "@/lib/types";

// Each cover keeps its own ink, even when the list is filtered or reordered.
const colors = new Map(Object.entries({
  senro: "#dd7044", skillmcp: "#8253c8", setstop: "#d38523", florence: "#4975cf",
  mungsil: "#348ada", "murim-roguelike": "#ad5178", "postit-meeting": "#cc8716",
  blueprinter: "#138ca6", "portfolio-aws": "#517ccf", "ysu-cloud-mlops": "#19847b",
}));
const fallback = ["#d37250", "#4386d4", "#249a93", "#8061c7", "#bc5682", "#c88a20"];
export function projectInk(slug: string) {
  const index = Array.from(slug).reduce((n, c) => (31 * n + c.charCodeAt(0)) >>> 0, 0);
  return colors.get(slug) ?? fallback[index % fallback.length];
}

export function skillInk(name: string) {
  if (name.startsWith("AWS")) return "#c16a10";
  if (name.startsWith("Socket")) return "#6455b9";
  if (/^(React|TypeScript|Docker|PostgreSQL|MySQL)/.test(name)) return "#087fa6";
  if (/^(MCP|Prisma|Phaser)/.test(name)) return "#8547ac";
  return "#0a876b";
}

export function ConnectionPaths({ items, active }: {
  items: {project: Project}[]; active: number;
}) {
  const key = useId().replace(/[^a-z0-9_-]/gi, "");
  return <svg className="graph-branches" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
    {items.map(({ project }, i) => {
      const end = (i + .5) * 100 / items.length;
      const line = "M0 50 C48 50 48 " + end + " 100 " + end;
      const id = key + "-ink-" + i;
      const paint = "url(#" + id + ")";
      return <g key={project.id} className="flow-route" data-active={i === active || undefined}>
        <defs>
          <linearGradient id={id} gradientUnits="userSpaceOnUse" x1="0" x2="100" y1="0" y2="0">
            <stop stopColor="var(--source)" />
            <stop offset=".48" stopColor={i === active ? projectInk(project.slug) : "var(--source)"} stopOpacity={i === active ? .88 : .74} />
            <stop offset=".91" stopColor={projectInk(project.slug)} />
          </linearGradient>
        </defs>
        <path d={line} stroke={paint} className="flow-band" vectorEffect="non-scaling-stroke" />
        <path d={line} stroke={paint} className="flow-strand" vectorEffect="non-scaling-stroke" />
        {i === active && <path d={line} pathLength="1" className="flow-glint" vectorEffect="non-scaling-stroke" />}
      </g>;
    })}
  </svg>;
}
