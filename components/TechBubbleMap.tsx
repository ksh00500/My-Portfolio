"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import {
  layoutTechBubbles,
  techBubbleRadius,
  TECH_CATEGORY_COLORS,
} from "@/lib/tech-atlas";
import type { Locale, Technology } from "@/lib/types";
import { categoryLabel } from "@/lib/presentation";

export function TechBubbleMap({
  technologies,
  categories,
  counts,
  contextCounts,
  maximum,
  selectedId,
  projectSelected,
  linkedIds,
  peers,
  detailId,
  lang,
  onSelect,
}: {
  technologies: Technology[];
  categories: string[];
  counts: Record<string, number>;
  contextCounts: Record<string, number>;
  maximum: number;
  selectedId?: string;
  projectSelected: boolean;
  linkedIds: Set<string>;
  peers: Set<string>;
  detailId: string;
  lang: Locale;
  onSelect: (technology: Technology) => void;
}) {
  const descriptionId = useId();
  const chartElement = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(760);
  const ko = lang === "ko";
  useEffect(() => {
    const element = chartElement.current;
    if (!element) return;
    const measure = () => {
      const next = Math.round(element.getBoundingClientRect().width);
      if (next > 0) setWidth(next);
    };
    measure();
    if (typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver(measure);
      observer.observe(element);
      return () => observer.disconnect();
    }
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const chart = useMemo(
    () =>
      layoutTechBubbles(
        technologies
          .filter((t) => counts[t.id] > 0)
          .map((t) => ({ id: t.id, count: counts[t.id] })),
        maximum,
        width,
      ),
    [technologies, counts, maximum, width],
  );
  const byId = new Map(technologies.map((t) => [t.id, t]));
  const activeNode = chart.nodes.find((n) => n.id === selectedId);
  const outside = technologies.filter((t) => !counts[t.id] && contextCounts[t.id]);
  const unlinked = technologies.filter((t) => !counts[t.id] && !contextCounts[t.id]);
  const groups = [
    { title: ko ? "프로젝트 외 이력이 있는 기술" : "Skills with other records", items: outside },
    { title: ko ? "프로젝트 연결 미등록" : "No project links recorded", items: unlinked },
  ];
  const buttonProps = (t: Technology) => ({
    "aria-pressed": t.id === selectedId,
    "aria-controls": detailId,
    "data-skill": t.id,
    onClick: () => onSelect(t),
  });

  return (
    <div className="tech-map" ref={chartElement}>
      {chart.nodes.length > 0 && (
        <>
          <p className="tech-hint" id={descriptionId}>
            {ko
              ? "원 넓이는 연결된 프로젝트 수를 나타냅니다. 함께 쓴 기술은 강조해서 표시합니다."
              : "Circle area grows with the number of distinct projects. Skills used together are highlighted."}
          </p>
          <div
            className="tech-chart"
            style={{ "--chart-height": `${chart.height}px` } as CSSProperties}
            role="group"
            aria-label={ko ? "프로젝트 사용 횟수별 기술 지도" : "Technology map by project usage"}
            aria-describedby={descriptionId}
          >
            {activeNode && (
              <svg
                className="tech-edges"
                viewBox={`0 0 ${chart.width} ${chart.height}`}
                aria-hidden="true"
              >
                {chart.nodes
                  .filter((node) => node.id !== selectedId && peers.has(node.id))
                  .map((node) => (
                    <path
                      key={node.id}
                      d={`M${activeNode.x},${activeNode.y} Q${(activeNode.x + node.x) / 2},${Math.max(8, Math.min(activeNode.y, node.y) - 20)} ${node.x},${node.y}`}
                    />
                  ))}
              </svg>
            )}
            {chart.nodes.map((node) => {
              const t = byId.get(node.id)!;
              const linked = projectSelected ? linkedIds.has(t.id) : peers.has(t.id) && t.id !== selectedId;
              const color = TECH_CATEGORY_COLORS[categories.indexOf(t.category) % TECH_CATEGORY_COLORS.length];
              return (
                <button
                  key={t.id}
                  className="tech-bubble"
                  type="button"
                  {...buttonProps(t)}
                  aria-label={`${t.name}, ${ko ? `프로젝트 ${node.count}개` : `${node.count} project${node.count === 1 ? "" : "s"}`}, ${categoryLabel(t.category, lang)}`}
                  title={`${t.name} · ${categoryLabel(t.category, lang)}`}
                  data-linked={linked || undefined}
                  style={
                    {
                      "--bubble-left": `${node.x}px`,
                      "--bubble-top": `${node.y - node.r}px`,
                      "--bubble-size": `${node.r * 2}px`,
                      "--bubble-small": `${techBubbleRadius(node.count, maximum) * 1.35}px`,
                      "--bubble-color": color,
                    } as CSSProperties
                  }
                >
                  <strong>{node.count}</strong>
                  <span>{t.name}</span>
                </button>
              );
            })}
          </div>
        </>
      )}
      {groups.map(({ title, items }) =>
        items.length > 0 && (
          <section className="tech-family" key={title}>
            <h3>{title}</h3>
            <div className="tech-picks">
              {items.map((t) => (
                <button type="button" key={t.id} {...buttonProps(t)}>
                  {t.name}
                  <small>0</small>
                </button>
              ))}
            </div>
          </section>
        ),
      )}
    </div>
  );
}
