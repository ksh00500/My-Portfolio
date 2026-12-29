import { parseStudy } from "@/lib/study";

function Paragraphs({ text }: { text: string }) {
  return text.split(/\n{2,}/).filter(Boolean).map((line, i) =>
    /^[-*] /m.test(line) && line.split("\n").every(v => /^[-*] /.test(v))
      ? <ul key={i} className="study-points">{line.split("\n").map((v, n) => <li key={n}>{v.slice(2)}</li>)}</ul>
      : <p key={i}>{line}</p>);
}

export function StudyBody({ text, ko, modal, omit }: {
  text?: string | null; ko: boolean; modal: boolean; omit: (string | null | undefined)[];
}) {
  const Heading = modal ? "h3" : "h2";
  const match = (v: string) => v.trim().replace(/\s+/g, " ");
  const seen = new Set(omit.filter(Boolean).map(t => match(t!)));
  const entries = parseStudy(text).filter(s => !s.hidden && s.body && !seen.has(match(s.body)));
  let issue = 0;
  const label = {
    text: ko ? "핵심 기능" : "How it works",
    flow: ko ? "시스템 구성" : "Architecture",
    decision: ko ? "설계와 기술 선택" : "Design decisions",
    issue: ko ? "문제와 대응" : "Problem and response",
    check: ko ? "검증과 한계" : "Validation and limits",
  };
  return entries.map((s, i) => {
    const title = s.title || label[s.kind];
    const body = <Paragraphs text={s.body} />;
    if (s.kind === "issue") {
      issue += 1;
      return <details key={i} className="study-issue" open={issue === 1}>
        <summary><small>{ko ? "문제와 대응" : "Challenge"} {String(issue).padStart(2, "0")}</small>
          <span>{title}</span></summary>
        <div>{body}</div>
      </details>;
    }
    if (s.kind === "flow") {
      const steps = s.body.split(/→|\n/).map(v => v.trim()).filter(Boolean);
      if (!steps.length) return null;
      return <section className="study-system" key={i}>
        <Heading>{title}</Heading>
        <ol aria-label={title}>{steps.map((step, n) =>
          <li key={n}><b aria-hidden="true">{String(n + 1).padStart(2, "0")}</b>{step}</li>)}</ol>
      </section>;
    }
    return <section key={i} data-kind={s.kind}><Heading>{title}</Heading>{body}</section>;
  });
}
