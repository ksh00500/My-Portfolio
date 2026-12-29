"use client";

import { useEffect, useState } from "react";
import { LogBody } from "@/components/LogBody";
import "./dev-log-editor.css";

type Row = Record<string, unknown>;
type Props = {items: Row[]; refresh: () => Promise<void>};

function entry(row: Row = {}) {
  return {
    id: String(row.id ?? ""),
    title: String(row.title ?? ""), title_en: String(row.title_en ?? ""),
    body: String(row.body ?? ""), body_en: String(row.body_en ?? ""),
    entry_date: String(row.entry_date ?? new Intl.DateTimeFormat("sv-SE", {timeZone: "Asia/Seoul"}).format(new Date())).slice(0,10),
    slug: String(row.slug ?? ""), project_id: String(row.project_id ?? ""),
    is_public: row.is_public === true,
  };
}

export function DevLogEditor({items, refresh}: Props) {
  const [data, set] = useState(() => entry());
  const [projects, setProjects] = useState<Row[]>([]);
  const [busy, setBusy] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [mode, setMode] = useState<"edit"|"ko"|"en">("edit");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/admin/projects", {cache:"no-store",signal:controller.signal})
      .then(r => {if (!r.ok) throw Error(); return r.json()})
      .then(r => setProjects(r.items))
      .catch(() => {if (!controller.signal.aborted) setError("프로젝트 목록을 불러오지 못했습니다.")});
    return () => controller.abort();
  }, []);
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => {e.preventDefault(); e.returnValue = true};
    window.addEventListener("beforeunload",warn);
    return () => window.removeEventListener("beforeunload",warn);
  },[dirty]);
  function select(row?: Row) {
    if (dirty && !confirm("저장하지 않은 내용을 지우고 이동할까요?")) return;
    set(entry(row)); setMode("edit"); setDirty(false); setNotice(""); setError("");
  }
  function update(field: keyof typeof data, value: string) {
    set({...data,[field]: value}); setDirty(true); setNotice(""); setError("");
  }
  async function save(publish: boolean) {
    setError(""); setNotice("");
    const {id, ...fields} = data;
    if (!fields.title.trim() || !fields.body.trim() || !fields.entry_date)
      return setError("작성일과 한국어 제목, 본문을 입력해 주세요.");
    if (publish && (!fields.title_en.trim() || !fields.body_en.trim()))
      return setError("공개하려면 영문 제목과 본문도 필요합니다.");
    if (publish && fields.project_id && !projects.some(p => p.id === fields.project_id && p.is_public))
      return setError("비공개 프로젝트에 연결된 글은 초안으로 저장해 주세요.");
    if (fields.slug && !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(fields.slug))
      return setError("주소는 영문 소문자와 숫자를 하이픈으로 연결해 주세요.");
    if (publish !== fields.is_public && !confirm(publish ? "한국어와 영어 일지를 함께 공개할까요?" : "일지를 비공개 초안으로 전환할까요?")) return;
    setBusy(true);
    try {
      const payload = {
        ...fields, is_public: publish, project_id: fields.project_id || null,
        slug: fields.slug || "log-" + fields.entry_date + "-" + crypto.randomUUID().slice(0,8),
        title: fields.title.trim(), title_en: fields.title_en.trim() || null,
        body: fields.body.trim(), body_en: fields.body_en.trim() || null,
      };
      const r = await fetch("/api/admin/dev_logs" + (id ? "/" + id : ""), {
        method: id ? "PUT" : "POST", headers: {"content-type":"application/json"}, body: JSON.stringify(payload),
      });
      if (!r.ok) throw Error(r.status === 409 ? "주소가 겹치거나 연결한 프로젝트가 없습니다." : r.status === 401 ? "로그인 세션을 확인해 주세요." : "저장하지 못했습니다. 입력 내용을 확인해 주세요.");
      set(entry((await r.json()).item)); setDirty(false);
      setNotice(publish ? "두 언어로 공개했습니다." : "비공개 초안으로 저장했습니다.");
      await refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "저장하지 못했습니다.");
    } finally {
      setBusy(false);
    }
  }
  return <div className="log-editor">
    <aside>
      <button disabled={busy} onClick={() => select()}>+ 새 일지</button>
      <div className="admin-records">{items.filter(row => row.entry_date).map(row =>
        <button key={String(row.id)} disabled={busy} onClick={() => select(row)} className={row.id === data.id ? "selected" : ""}>
          <span>{String(row.entry_date).slice(0,10)} · {row.is_public ? "공개" : "초안"}</span>
          <strong>{String(row.title)}</strong>
        </button>)}</div>
    </aside>
    <fieldset disabled={busy}>
      <div className="log-meta">
        <label>작성일<input type="date" value={data.entry_date} onChange={e=>update("entry_date", e.target.value)} /></label>
        <label>연결할 프로젝트<select value={data.project_id} onChange={e=>update("project_id", e.target.value)}>
          <option value="">독립 일지</option>
          {projects.map(p=><option key={String(p.id)} value={String(p.id)}>{String(p.name)}{!p.is_public && " (비공개)"}</option>)}
        </select></label>
        <label>글 주소<input value={data.slug} maxLength={96} readOnly={Boolean(data.id)} placeholder="비워 두면 자동 생성" onChange={e=>update("slug", e.target.value)} /></label>
      </div>
      <div className="log-controls">
        <button onClick={()=>setMode("edit")} aria-pressed={mode==="edit"}>작성</button>
        <button onClick={()=>setMode("ko")} aria-pressed={mode==="ko"}>한국어 미리보기</button>
        <button onClick={()=>setMode("en")} aria-pressed={mode==="en"}>영어 미리보기</button>
      </div>
      {mode === "edit" ? <>
        <p>소제목은 ##, 목록은 - 뒤에 공백을 넣어 시작하세요. 코드는 ```로 앞뒤를 감싸세요.</p>
        <div className="log-fields">{(["ko","en"] as const).map(lang => {
          const title = lang === "ko" ? "title" : "title_en";
          const body = lang === "ko" ? "body" : "body_en";
          return <div key={lang}>
            <label>{lang==="ko"?"한국어 제목":"영문 제목"}<input lang={lang} value={data[title]} maxLength={180} onChange={e=>update(title,e.target.value)} /></label>
            <label>{lang==="ko"?"한국어 본문":"영문 본문"}<textarea lang={lang} value={data[body]} maxLength={50000} rows={15} onChange={e=>update(body,e.target.value)} /></label>
          </div>;
        })}</div>
      </> : <article lang={mode}>
        <h1>{mode === "ko" ? data.title : data.title_en}</h1>
        <LogBody lang={mode} text={(mode === "ko" ? data.body : data.body_en) || (mode === "ko" ? "본문이 없습니다." : "No text yet.")} />
      </article>}
      {error && <div role="alert" className="admin-error">{error}</div>}
      {notice && <div role="status" className="admin-success">{notice}</div>}
      <div className="log-controls">
        <button onClick={()=>save(false)}>{data.is_public?"비공개로 전환":"초안 저장"}</button>
        <button className="log-publish" onClick={()=>save(true)}>{data.is_public?"공개 글 수정":"두 언어로 공개"}</button>
        {data.is_public && <a href={"/ko/devlog/" + data.slug} target="_blank" rel="noreferrer">공개 글 보기 ↗</a>}
      </div>
    </fieldset>
  </div>;
}
