// Public portfolio snapshot, 2026-11-10. Identifiers below belong to the
// local seed only. No raw database keys, credentials or external connections.
const skills = [
  ["Azure AI Fundamentals","Cloud & Infrastructure","learning","Microsoft AI-900 자격 취득으로 확인된 Azure AI 기초 학습 이력."],
  ["Daytona","Cloud & Infrastructure","usable","Daytona HackSprint Seoul에서 Repo2Ready 현장 제작에 사용."],
  ["GitHub Copilot","AI & Agents","learning","Dev Days Seoul의 GitHub Copilot 앱·CLI AI 코딩 워크숍 참석 이력."],
  ["Microsoft Power Apps","Web & Frameworks","usable","연성 AI-X 해커톤에서 AI 기반 앱을 개발·발표할 때 활용한 로우코드 플랫폼."],
  ["ChatGPT","AI & Agents","usable","OpenAI Experience Lab Seoul의 제품 QA·테스트에서 활용한 생성형 AI 도구."],
  ["Nosana","Cloud & Infrastructure","usable","Daytona HackSprint Seoul에서 Repo2Ready 현장 제작에 사용."],
];
// Short display copy paraphrased from the eight public evidence notes.
const evidence = [
  ["Nosana","practice","experience","daytona","해커톤 현장에서 Daytona와 Nosana를 활용해 Repo2Ready를 개발했습니다."],
  ["GitHub Copilot","attendance","experience","dev-days","GitHub Copilot 앱과 CLI를 다루는 AI 코딩 워크숍에 참석했습니다."],
  ["Azure AI Fundamentals","credential","certification","cert-01","Azure AI 기초를 학습하고 Microsoft AI-900 자격을 취득했습니다."],
  ["Daytona","practice","experience","daytona","해커톤 현장에서 Daytona와 Nosana를 활용해 Repo2Ready를 개발했습니다."],
  ["ChatGPT","attendance","experience","prog-19","과제와 학습에 ChatGPT를 활용하는 방법을 다룬 세미나에 참석했습니다."],
  ["MSSQL","practice","employment","emp-01","NRC테크에서 MSSQL을 사용해 데이터베이스 구조를 설계하고 데이터를 전처리했습니다."],
  ["Microsoft Power Apps","practice","recognition","rec-07","Power Apps로 AI 기반 앱을 개발하고 발표했습니다."],
  ["ChatGPT","practice","recognition","rec-03","ChatGPT의 결제 과정과 요청 라우팅을 테스트해 오류를 발견했습니다."],
];

// A shared experience ID means one event appears in two source tables.
const attendance = {
  "prog-01": ["2026-10-15","completed","Leadership & Activity"],
  "prog-02": ["2026-10-14","attended","Event & Workshop"],
  "prog-03": ["2026-08-03","attended","Event & Workshop"],
  "prog-04": ["2026-06-01","attended","rec-03"],
  "prog-05": ["2026-06-01","completed","Program & Training"],
  "prog-06": ["2026-05-20","completed","Program & Training"],
  "prog-07": ["2026-05-04","completed","lead-02"],
  "prog-08": ["2026-04-29","attended","lead-04"],
  "prog-09": ["2026-04-02","completed","Program & Training"],
  "prog-10": ["2026-04-01","completed","lead-06"],
  "prog-11": ["2026-01-31","completed","Program & Training"],
  "prog-12": ["2026-01-13","completed","Program & Training"],
  "prog-13": ["2025-12-20","completed","Program & Training"],
  "prog-14": ["2025-12-13","completed","rec-04"],
  "prog-15": ["2025-12-12","attended","Event & Workshop"],
  "prog-17": ["2025-10-31","completed","Program & Training"],
  "prog-18": ["2025-10-10","completed","Program & Training"],
  "prog-19": ["2025-09-30","attended","Event & Workshop"],
  "prog-20": ["2025-09-15","attended","Event & Workshop"],
  "prog-22": ["2025-06-30","completed","Program & Training"],
  "prog-23": ["2025-06-13","attended","Event & Workshop"],
  "prog-24": ["2024-12-13","completed","Program & Training"],
  "prog-25": ["2024-12-12","attended","Event & Workshop"],
  "prog-26": ["2024-12-10","completed","Program & Training"],
  "prog-27": ["2024-11-09","completed","rec-07"],
  "prog-28": ["2024-07-21","completed","rec-06"],
  "prog-29": ["2024-04-19","attended","Event & Workshop"],
};

export async function addPreviewHistory({ data, insert, experience, uuid, date }) {
  const project = (slug) => uuid(data.projects.find((p) => p.slug === slug).id);
  const technologies = new Map(data.technologies.map((t) => [t.name, uuid(t.id)]));
  for (const [name, category, proficiency, description] of skills) {
    if (technologies.has(name)) throw Error("Duplicate preview skill: " + name);
    const id = uuid("skill-" + name);
    await insert("technologies", { id, name, category, proficiency, description, display_order: technologies.size });
    technologies.set(name, id);
  }
  for (const [id, name, category, started_at, ended_at, role] of [
    ["dev-days","Dev Days | Seoul, South Korea (2026.10.10)","Event & Workshop","2026-10-10","2026-10-10","참가자"],
    ["daytona","Daytona HackSprint Seoul (2026)","Competition & Hackathon","2026-09-19","2026-09-19","참가자·개발자"],
    ["esg","YSU ESG 캐릭터 디자인","Competition & Hackathon","2025-12-05",null,null],
    ["health","보건의료 빅데이터 공모전","Competition & Hackathon","2026-05-01","2026-06-30",null],
    ["docker-meetup","Docker Korea Community Meetup (2026.09)","Event & Workshop","2026-09-18","2026-09-18","참가자"],
  ]) await experience(id, { name, category, started_at, ended_at, role, status: "completed" });

  for (const p of data.programs) {
    const record = attendance[p.id];
    if (record && record[0] !== p.started_at) throw Error("Unexpected program date: " + p.id);
    const [, attendance_status = "unknown", parent] = record || [];
    const experience_id = !parent ? null : /^(rec|lead)-/.test(parent)
      ? uuid("exp-" + parent)
      : await experience(p.id, { name: p.title, category: parent, status: "completed",
          started_at: date(p.started_at), ended_at: date(p.ended_at) });
    await insert("participations", { id: uuid(p.id), title: p.title, experience_id, attendance_status,
      started_at: date(p.started_at), ended_at: date(p.ended_at) });
  }
  for (const [slug, event] of [["fresk","rec-02"], ["nrc-ddss","emp-01"], ["senro","prog-01"], ["florence","health"]]) {
    await insert("project_experiences", { project_id: project(slug), experience_id: uuid("exp-" + event) });
  }
  for (const [name, evidence_kind, source, event, evidence_note] of evidence) {
    await insert("technology_evidence", { id: uuid(name + event), technology_id: technologies.get(name),
      evidence_kind, evidence_note, [source + "_id"]: uuid((source === "experience" ? "exp-" : "") + event) });
  }
}
