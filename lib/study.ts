/** A small, text-only subset of Markdown. No HTML, embeds or arbitrary links. */
export const studyKinds = ["text", "flow", "decision", "issue", "check"] as const;
export type StudyKind = typeof studyKinds[number];
export interface StudySection {
  kind: StudyKind;
  title: string;
  body: string;
  hidden: boolean;
}

export function parseStudy(value?: string | null): StudySection[] {
  const output: StudySection[] = [];
  let current: StudySection | undefined;
  for (const line of (value ?? "").replace(/\r\n?/g, "\n").split("\n")) {
    const match = /^##(?:\s+|$)(?:(\[off\])\s*)?(?:\[(flow|decision|issue|check)\]\s*)?(.*)$/.exec(line);
    if (match) {
      current = { hidden: !!match[1], kind: (match[2] || "text") as StudyKind, title: match[3], body: "" };
      output.push(current);
    } else if (current || line.trim()) {
      if (!current) {
        current = { hidden: false, kind: "text", title: "", body: "" };
        output.push(current);
      }
      current.body += (current.body ? "\n" : "") + line;
    }
  }
  return output.map(s => ({ ...s, body: s.body.trim() }));
}

export function formatStudy(parts: StudySection[]): string {
  return parts.map((s, i) => {
    const prefix = (s.hidden ? "[off] " : "") + (s.kind === "text" ? "" : "[" + s.kind + "] ");
    const heading = i || prefix || s.title ? "## " + prefix + s.title + "\n\n" : "";
    return heading + s.body;
  }).join("\n\n");
}

// Strip drafts on the server, before either language reaches a public client component.
export function publishedStudy(value?: string | null) {
  return formatStudy(parseStudy(value).filter(s => !s.hidden && s.body)) || null;
}

export function projectUrl(value: unknown, publicCode: boolean) {
  if (typeof value !== "string" || !/^https:\/\//i.test(value)) return null;
  try {
    const u = new URL(value);
    if (u.username || u.password || u.protocol !== "https:") return null;
    if (!publicCode && /(^|\.)(github\.com|githubusercontent\.com|gitlab\.com|bitbucket\.org)\.?$/i.test(u.hostname)) return null;
    return u.href;
  } catch { return null; }
}
// Legacy prose may have different headings across translations. Once authors opt into
// typed or draft blocks, make a missing translation or an exposed draft a save error.
export function pairedStudy(ko: string, en: string) {
  const a = parseStudy(ko), b = parseStudy(en);
  if (![...a,...b].some(s => s.hidden || s.kind !== "text")) return true;
  return a.length === b.length && a.every((s, i) =>
    s.kind === b[i].kind && s.hidden === b[i].hidden && !!s.body === !!b[i].body);
}
