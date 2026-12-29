import type { ReactNode } from "react";
import "./log-body.css";

// Deliberately small Markdown subset. The editor and public article render the
// same React text nodes, including user-supplied HTML and fenced code.
export function LogBody({ text }: { text: string }) {
  const blocks: ReactNode[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  let i = 0;
  while (i < lines.length) {
    const key = i;
    const line = lines[i++];
    if (!line.trim()) continue;
    if (line.startsWith("```")) {
      const code: string[] = [];
      while (i < lines.length && !lines[i].startsWith("```")) code.push(lines[i++]);
      i++;
      blocks.push(<pre key={key}><code>{code.join("\n")}</code></pre>);
    } else if (line.startsWith("## ")) {
      blocks.push(<h2 key={key}>{line.slice(3)}</h2>);
    } else if (line.startsWith("- ")) {
      const items = [line.slice(2)];
      while (lines[i]?.startsWith("- ")) items.push(lines[i++].slice(2));
      blocks.push(<ul key={key}>{items.map((item,j) => <li key={j}>{item}</li>)}</ul>);
    } else {
      const paragraph = [line];
      while (lines[i]?.trim() && !/^(?:## |- |```)/.test(lines[i])) paragraph.push(lines[i++]);
      blocks.push(<p key={key}>{paragraph.join("\n")}</p>);
    }
  }
  return <div className="log-body">{blocks}</div>;
}
