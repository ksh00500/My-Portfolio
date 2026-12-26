import type { Locale, Metric } from "./types";

// Only translate known labels. Preserve editor-supplied wording and units.
const labels = new Map([
  ["누적 이용자", "Total users"],
  ["가입자", "Sign-ups"],
  ["앱 다운로드", "App downloads"],
  ["설치 유지 인원", "Current installs"],
]);

export function metricLabel(label: string, lang: Locale) {
  return lang === "en" ? labels.get(label) ?? label : label;
}

// The preview data has no display order. Put reach ahead of the smaller
// subsets without changing values, combining groups or reordering custom lists.
export function projectMetrics(metrics: Metric[], id: string) {
  const result = metrics.filter((metric) => metric.project_id === id);
  if (result.some((metric) => "display_order" in metric)) return result;
  return result.sort((a, b) => Number(b.metric_key === "total_users") - Number(a.metric_key === "total_users"));
}
