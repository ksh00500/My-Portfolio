"use client";
import { useState } from "react";
import { formatStudy, parseStudy, studyKinds, type StudyKind, type StudySection } from "@/lib/study";

const labels = { text: "본문", flow: "구조도", decision: "기술 선택", issue: "문제와 대응", check: "검증과 한계" };
const empty = (kind: StudyKind): StudySection => ({ kind, title: "", body: "", hidden: false });
const keys = ["content_markdown", "content_markdown_en"] as const;
type Pair = [StudySection[], StudySection[]];
type Props = { value: string; onChange: (s: string) => void; fields: string[]; entity: string };

export function StudyEditor({ value, onChange, fields, entity }: Props) {
  // Keep whitespace while typing. A manual edit to raw JSON takes precedence.
  const [draft, setDraft] = useState<{ value: string; parts: Pair }>();
  let row: Record<string, unknown>;
  try { row = JSON.parse(value); } catch { return null; }
  if (!row || Array.isArray(row) || typeof row !== "object") return null;
  const set = (changes: Record<string, unknown>) => {
    const next = JSON.stringify({ ...row, ...changes }, null, 2);
    if (draft?.value === value) setDraft({ ...draft, value: next });
    onChange(next);
  };
  const input = (key: string, label: string, type = "text") => fields.includes(key) &&
    <label>{label}<input type={type} step={key === "numeric_value" ? "any" : undefined} value={String(row[key] ?? "")} onChange={e =>
      set({ [key]: e.target.value === "" ? null : type === "number" ? e.target.valueAsNumber : e.target.value })} /></label>;

  if (entity === "project_metrics") return <div className="study-editor">
    {input("project_id", "프로젝트 ID")}{input("metric_key", "지표 키")}
    {input("metric_name", "지표명")}{input("metric_name_en", "Metric name")}
    {input("display_value", "표시값")}{input("display_value_en", "Display value")}
    {input("numeric_value", "수치", "number")}{input("measured_at", "측정 기준일", "date")}
    {input("note", "근거와 범위")}{input("note_en", "Source and scope")}
  </div>;
  if (entity !== "projects" || !keys.every(k => fields.includes(k))) return null;
  const pair: Pair = draft?.value === value ? draft.parts :
    [parseStudy(String(row[keys[0]] ?? "")), parseStudy(String(row[keys[1]] ?? ""))];
  const count = Math.max(...pair.map(a => a.length));
  const update = (change: (parts: Pair) => void) => {
    const parts = structuredClone(pair);
    change(parts);
    const next = JSON.stringify({ ...row, [keys[0]]: formatStudy(parts[0]) || null,
      [keys[1]]: formatStudy(parts[1]) || null }, null, 2);
    setDraft({ value: next, parts });
    onChange(next);
  };
  const edit = (i: number, lang: number, changes: Partial<StudySection>) => update(parts => {
    while (parts[lang].length <= i) parts[lang].push(empty(parts[1-lang][parts[lang].length]?.kind ?? "text"));
    Object.assign(parts[lang][i], changes);
  });
  const shift = (i: number, delta: number) => update(parts => parts.forEach(arr => {
    if (arr[i] && arr[i + delta]) [arr[i], arr[i + delta]] = [arr[i + delta], arr[i]];
  }));
  const aligned = pair[0].length === pair[1].length;
  return <div className="study-editor">
    <h4>상세 페이지 구성</h4>
    {input("team_size", "팀 인원", "number")}
    {input("evidence_url", "공개 증빙 링크", "url")}
    <p>한·영 섹션을 같은 순서로 작성하세요. 문제와 대응은 여러 개 넣을 수 있습니다. 구조도는 한 줄에 한 단계씩 입력합니다. 변경 사항은 아래 DB 저장을 눌러야 반영됩니다.</p>
    {!aligned && <p role="alert">두 언어의 섹션 수가 달라 순서 이동을 잠갔습니다. 빈 항목을 채우고 짝을 확인하세요.</p>}
    {Array.from({ length: count }, (_, i) => {
      const current = pair[0][i] ?? pair[1][i];
      return <details key={i}>
        <summary>{i+1}. {current.title || labels[current.kind]} {current.hidden ? "· 숨김" : ""}</summary>
        <div className="study-tools">
          <select aria-label="섹션 종류" value={current.kind} onChange={e => update(parts =>
            parts.forEach(a => { if (a[i]) a[i].kind = e.target.value as StudyKind; }))}>
            {studyKinds.map(k => <option value={k} key={k}>{labels[k]}</option>)}
          </select>
          <button type="button" disabled={!aligned || i===0} onClick={() => shift(i,-1)}>위로</button>
          <button type="button" disabled={!aligned || i===count-1} onClick={() => shift(i,1)}>아래로</button>
          <button type="button" onClick={() => update(parts => parts.forEach(a => {
            if (a[i]) a[i].hidden = !current.hidden;
          }))}>{current.hidden ? "다시 표시" : "두 언어 숨기기"}</button>
          <button type="button" disabled={!aligned} onClick={() => {
            if (window.confirm("두 언어의 이 섹션을 편집본에서 제거할까요?")) update(parts => parts.forEach(a => a.splice(i,1)));
          }}>제거</button>
        </div>
        {["한국어","English"].map((label, lang) => <div key={lang}>
          <label>{label} 제목<input value={pair[lang][i]?.title ?? ""}
            onChange={e => edit(i,lang,{ title: e.target.value })} /></label>
          <label>{label} 내용<textarea rows={4} value={pair[lang][i]?.body ?? ""}
            onChange={e => edit(i,lang,{ body: e.target.value.replace(/^##(?=\s|$)/gm,"＃＃") })} /></label>
        </div>)}
      </details>;
    })}
    <div className="study-tools">{studyKinds.map(k => <button key={k} disabled={!aligned} type="button"
      onClick={() => update(parts => parts.forEach(arr => arr.push(empty(k))))}>+ {labels[k]}</button>)}</div>
    <p>본문 외의 항목은 아래 원본에서 편집합니다. 비어 있는 섹션은 표시하지 않습니다.</p>
  </div>;
}
