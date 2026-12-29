"use client";

import { useEffect, useState, type FormEvent } from "react";
import { mediaKind, mediaLimit, mediaUrl } from "@/lib/project-media";
import "./project-media-editor.css";

type Asset = {
  id: string; caption: string; caption_en: string; file_name: string; media_type: string;
  display_order: number; is_public: boolean; editable: boolean;
};
type Gallery = { revision: string; entries: { id: string; kind: string; caption: string; order: number; cover: boolean }[] };
const endpoint = "/api/admin/project-media";

export function ProjectMediaEditor({ projects, selected }: {
  projects: Record<string, unknown>[]; selected: string;
}) {
  const [id, setId] = useState(selected);
  const project = projects.find(p => p.id === id);
  return <details className="media-editor">
    <summary>프로젝트 사진·영상 관리</summary>
    <div className="media-form-row">
      <label>프로젝트
        <select value={id} onChange={e => setId(e.target.value)}>
          <option value="">프로젝트 선택</option>
          {projects.map(p => <option value={String(p.id)} key={String(p.id)}>{String(p.name)}</option>)}
        </select>
      </label>
      {project?.is_public === true && <a target="_blank" rel="noreferrer"
        href={"/ko/projects/" + encodeURIComponent(String(project.slug))}>상세 페이지 열기 ↗</a>}
    </div>
    {project && <Attachments key={id} project={id} published={project.is_public === true} />}
  </details>;
}

function Attachments({ project, published }: { project: string; published: boolean }) {
  const [gallery, setGallery] = useState<Gallery>();
  const [items, setItems] = useState<Asset[]>([]);
  const [mode, setMode] = useState<"file" | "url">("file");
  const [preview, setPreview] = useState("");
  const [link, setLink] = useState("");
  const [kind, setKind] = useState("");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch(endpoint + "?project=" + encodeURIComponent(project), { cache: "no-store", signal: controller.signal })
      .then(async r => { if (!r.ok) throw Error(); return r.json(); })
      .then(data => { if (!controller.signal.aborted) setItems(data.items); })
      .catch(() => { if (!controller.signal.aborted) setMessage("연결된 자료를 확인할 수 없습니다."); });
    if (published) fetch(endpoint + "?view=gallery&project=" + encodeURIComponent(project), { cache: "no-store", signal: controller.signal })
      .then(async r => { if (!r.ok) throw Error(); return r.json(); })
      .then(data => { if (!controller.signal.aborted) setGallery(data); })
      .catch(() => { if (!controller.signal.aborted) {setGallery(undefined);setMessage("공개 갤러리를 불러오지 못했습니다.");} });
    return () => controller.abort();
  }, [project, refresh, published]);
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function submit(init: RequestInit, success: string) {
    setBusy(true);
    setMessage("");
    try {
      const res = await fetch(endpoint, init);
      const data = await res.json().catch(() => null);
      if (!res.ok) throw Error(data?.error || (res.status === 413 ? "파일이 너무 큽니다." : "저장하지 못했습니다."));
      setMessage(success);
      setRefresh(value => value + 1);
      return true;
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "네트워크 상태를 확인해 주세요.");
      return false;
    } finally { setBusy(false); }
  }
  async function add(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    data.set("project", project);
    if (await submit({ method: "POST", body: data }, data.has("public") ? "프로젝트에 공개했습니다." : "비공개로 저장했습니다.")) {
      form.reset();
      setPreview("");
      setLink("");
    }
  }
  const url = mediaUrl(link);
  return <>
    {published && gallery && gallery.entries.length > 0 && <div className="gallery-controls">
      <h4>공개 갤러리 · 그록과 공유</h4>
      <p>작은 번호부터 표시합니다. 대표 사진은 목록과 연결도에 사용합니다.</p>
      {gallery.entries.map(item => <form key={gallery.revision + item.id} onSubmit={e => {
        e.preventDefault();
        const form = new FormData(e.currentTarget);
        const cover = form.has("cover");
        void submit({ method: "PATCH", headers: { "content-type": "application/json" },
          body: JSON.stringify({ view: "gallery", project, id: item.id, revision: gallery.revision,
            order: Number(form.get("order")), cover: cover === item.cover ? undefined : cover }) }, "갤러리에 반영했습니다.");
      }}>
        <span>{item.caption}{item.cover && <b> · 대표</b>}</span>
        <label>순서<input type="number" min={0} max={99999} required name="order" defaultValue={item.order}/></label>
        {item.kind === "image" && <label><input type="checkbox" name="cover" defaultChecked={item.cover}/> 대표 사진</label>}
        <button disabled={busy} type="submit">적용</button>
      </form>)}
      <button type="button" disabled={busy} onClick={() => setRefresh(v=>v+1)}>목록 새로고침</button>
    </div>}
    <form onSubmit={add}>
      <fieldset disabled={busy}>
        <div className="media-form-tabs">
          {(["file", "url"] as const).map(key => <button type="button" key={key} aria-pressed={mode === key}
            onClick={() => { if (mode !== key) { setMode(key); setPreview(""); setLink(""); setMessage(""); } }}>
            {key === "file" ? "파일 업로드" : "링크 추가"}
          </button>)}
        </div>
        {mode === "file" ? <label>사진 또는 영상 한 개 · 최대 48MB
          <input type="file" name="file" accept="image/jpeg,image/webp,image/png,video/mp4,video/webm" required
            onChange={e => {
              const file = e.target.files?.[0];
              setPreview("");
              if (!file) return;
              if (file.size > mediaLimit) {
                e.target.value = "";
                setMessage("48MB를 초과하는 영상은 링크로 추가해 주세요.");
                return;
              }
              setMessage("");
              setKind(file.type.split("/")[0]);
              setPreview(URL.createObjectURL(file));
            }} />
          <small>JPG, PNG, WebP, MP4, WebM</small>
        </label> : <label>공개 이미지·동영상 주소 또는 YouTube 링크
          <input type="url" name="url" placeholder="https://" value={link} required maxLength={2048}
            onChange={e => setLink(e.target.value)} />
          {link && <small>{url.startsWith("https://") && mediaKind(url) ? "링크 형식을 확인했습니다." : "확장자가 있는 HTTPS 주소 또는 YouTube 링크를 입력하세요."}</small>}
        </label>}
        {preview && (kind === "image" ? <img src={preview} alt="첨부 사진 미리보기" /> :
          <video src={preview} controls playsInline aria-label="첨부 영상 미리보기" />)}
        <div className="media-form-row">
          <label>자료 설명 (영어)<input name="caption_en" lang="en" maxLength={240} placeholder="Describe the photo or video" required /></label>
          <label>자료 설명 (한국어)<input name="caption" maxLength={240} placeholder="화면에서 볼 수 있는 내용을 적어 주세요" required /></label>
          <label>표시 순서<input type="number" name="order" min="0" max="9999" defaultValue="0" required /></label>
        </div>
        <label className="media-publish"><input type="checkbox" name="public" value="yes" disabled={!published} />
          {published ? "저장과 동시에 상세 창에 공개" : "비공개 프로젝트에는 비공개로 저장됩니다."}</label>
        <button type="submit">{busy ? "저장 중…" : "자료 저장"}</button>
      </fieldset>
    </form>
    <p role="status">{message}</p>
    {items.map(item => <div className="media-row" key={item.id}>
      <span><small>{item.media_type === "video" ? "영상" : "사진"} · 순서 {item.display_order} · {item.is_public ? "공개" : "비공개"}</small>
        {item.caption || item.file_name}{item.caption_en && <small lang="en"> · {item.caption_en}</small>}</span>
      {item.editable && <button type="button" disabled={busy || (!published && !item.is_public)}
        onClick={() => submit({ method: "PATCH", headers: { "content-type": "application/json" },
          body: JSON.stringify({ project, id: item.id, visible: !item.is_public }) },
          item.is_public ? "상세 창에서 숨겼습니다." : "상세 창에 공개했습니다.")}>
        {item.is_public ? "숨기기" : "공개하기"}</button>}
    </div>)}
  </>;
}
