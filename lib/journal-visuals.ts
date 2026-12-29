export type Illustration = { src: string; caption: string };
export type Comparison = { part: string; before: Illustration; after: Illustration };

// Two adjacent Markdown images at the very end of an entry. Only the reviewed
// local archive is renderable. Never fetch arbitrary URLs from an editor.
const pair = /(?:^|\n\n)!\[([^\[\]\n]{1,160})\]\(\/images\/rebuild\/(0[1-8])-before\.webp\)\n!\[([^\[\]\n]{1,160})\]\(\/images\/rebuild\/\2-after\.webp\)$/;

export function journalVisuals(text: string): { prose: string; comparison?: Comparison } {
  const body = text.replace(/\r\n?/g, "\n").trimEnd();
  const match = pair.exec(body);
  if (!match || !match[1].trim() || !match[3].trim()) return { prose: body };
  const prose = body.slice(0, match.index).trimEnd();
  if ((prose.match(/^\x60{3}/gm)?.length ?? 0) % 2 !== 0) return { prose: body };
  const part = match[2];
  const prefix = "/images/rebuild/" + part;
  return { prose, comparison: {
    part,
    before: { src: prefix + "-before.webp", caption: match[1] },
    after: { src: prefix + "-after.webp", caption: match[3] },
  }};
}
