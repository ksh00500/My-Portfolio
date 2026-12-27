/** Only the disposable local preview imports this file.
 * Public project/skill pairs from 2026-11-10, expressed in the historical
 * fixture's slugs and names. The last field is the recorded primary flag.
 * No production IDs, private material, database settings, or URLs.
 */
export const previewPairs = [
  ["blueprinter", "AWS (EC2 · S3 · RDS · Lambda)", true],
  ["blueprinter", "MySQL", true],
  ["code-review-site", "Spring Boot", true],
  ["first-portfolio", "MySQL", true],
  ["first-portfolio", "Vue.js", true],
  ["florence", "React", true],
  ["keyda", "Git · GitHub", true],
  ["keyda", "HTML / CSS", true],
  ["mungsil", "Docker · Nginx", false],
  ["mungsil", "NestJS", false],
  ["mungsil", "Next.js", true],
  ["mungsil", "PostgreSQL", false],
  ["mungsil", "Prisma ORM", false],
  ["mungsil", "TypeScript · JavaScript", true],
  ["murim-roguelike", "Phaser 3", true],
  ["murim-roguelike", "TypeScript · JavaScript", true],
  ["nrc-ddss", "MSSQL", true],
  ["order-kiosk", "MSSQL", true],
  ["order-kiosk", "Vue.js", true],
  ["portfolio-aws", "AWS (EC2 · S3 · RDS · Lambda)", true],
  ["postit-meeting", "HTML / CSS", true],
  ["postit-meeting", "Node.js · Fastify", false],
  ["postit-meeting", "Socket.IO", false],
  ["postit-meeting", "TypeScript · JavaScript", true],
  ["senro", "AWS (EC2 · S3 · RDS · Lambda)", false],
  ["senro", "Android · Capacitor", false],
  ["senro", "Docker · Nginx", false],
  ["senro", "Node.js · Fastify", true],
  ["senro", "PostgreSQL", false],
  ["senro", "React", true],
  ["senro", "Socket.IO", false],
  ["setstop", "React", true],
  ["setstop", "TypeScript · JavaScript", true],
  ["skillmcp", "AWS (EC2 · S3 · RDS · Lambda)", false],
  ["skillmcp", "MCP · WebMCP", true],
  ["skillmcp", "React", true],
  ["timetable-generator", "Vue.js", true],
  ["web-chess", "Vue.js", true],
  ["ysu-cloud-mlops", "FastAPI", true],
  ["ysu-cloud-mlops", "LightGBM · XGBoost", false],
  ["ysu-cloud-mlops", "Python", true],
];

// English display names for the Korean titles in the original fixture.
export const previewNames = {
  mungsil: "MUNGSIL",
  "murim-roguelike": "Martial Arts Roguelike (working title)",
  "nrc-ddss": "NRC Tech DDSS Database",
  "web-chess": "Web Chess",
  "code-review-site": "Code Review Site",
  "portfolio-aws": "Portfolio on AWS",
  "order-kiosk": "Ordering Kiosk",
  "timetable-generator": "Timetable Generator",
  "first-portfolio": "Personal Portfolio",
};

// Short, localized summaries of recorded public contributions.
export const previewWork = {
  senro: [
    "기획·개발·배포·운영 100%", "Solo planning, development, deployment and operations",
    "실시간 대전과 AI 대전 엔진을 만들고, 계정·전적·보상 시스템과 Android 앱까지 구현했습니다.",
    "Built live matches, an AI opponent, accounts, match history, rewards and the Android app.",
  ],
  "postit-meeting": [
    "기획·풀스택 개발", "Planning and full-stack development",
    "참여자가 회의 코드로 입장해 메모를 실시간으로 공유하도록 만들고, 투표 집계와 회의 기록 저장을 구현했습니다.",
    "Built code-based meeting access, live notes, timed voting, vote counts and saved meeting records.",
  ],
  mungsil: [
    "기획·개발 100%", "Solo planning and development",
    "할 일을 공유하고 소통하는 서비스로 제품을 재설계하고 웹 화면과 서버를 개발하고 있습니다.",
    "Redesigning and developing the web client and server for a social to-do service.",
  ],
  "murim-roguelike": [
    "게임 기획·개발", "Game design and development",
    "탑뷰 액션 게임의 플레이 구조와 상호작용을 기획하고 웹 프로토타입을 개발해 테스트했습니다.",
    "Designed the gameplay and interactions of a top-down action game, then built and tested a web prototype.",
  ],
  "ysu-cloud-mlops": [
    "4인 팀원, 주별 역할 순환", "Four-person team with rotating roles",
    "팀원들과 역할을 바꾸며 예지보전 데이터 분석, 모델 비교와 예측 API 개발에 참여했습니다.",
    "Rotated through data analysis, model comparison and prediction API development on a four-person team.",
  ],
  "nrc-ddss": [
    "ERD 설계·데이터 전처리·DB 관리", "Schema design, preprocessing and database management",
    "업무 데이터의 관계를 설계하고 중복을 정리한 뒤 MSSQL로 이전해 무결성을 확인했습니다.",
    "Designed the schema, removed duplicate records, migrated the data to MSSQL and checked its integrity.",
  ],
  setstop: [
    "축제 게임 팀장", "Festival game team lead",
    "타이머와 방해 효과, 점수 랭킹과 API를 구현하고 팀의 작업을 통합했습니다.",
    "Built timers, penalties, rankings and APIs, and led integration for the team.",
  ],
  skillmcp: [
    "제품 기획·풀스택 개발", "Product planning and full-stack development",
    "한영 마켓과 스킬 빌더를 구현하고 MCP와 WebMCP로 연결했습니다. EC2와 Nginx로 서비스를 운영했습니다.",
    "Built a bilingual skill marketplace and builder, integrated MCP and WebMCP, and ran the service on EC2 with Nginx.",
  ],
  florence: [
    "대시보드·메인 화면 개발", "Dashboard and home screen development",
    "약국 재고 관리와 수요 예측을 돕는 서비스의 메인 화면과 대시보드를 구현했습니다.",
    "Built the home screen and dashboard for a pharmacy inventory and demand forecasting tool.",
  ],
  blueprinter: [
    "데이터 모델링·로드맵 생성", "Data modelling and roadmap generation",
    "16개 테이블의 관계를 설계하고, 진로 정보를 수집해 LLM으로 단계별 로드맵을 만드는 기능을 개발했습니다.",
    "Designed a 16-table schema and built a career roadmap generator using collected career information and an LLM.",
  ],
  "portfolio-aws": [
    "개발·인프라 구성", "Development and infrastructure",
    "EC2, S3, RDS로 포트폴리오를 배포하고 Nginx 리버스 프록시를 설정했습니다.",
    "Deployed the portfolio on EC2, S3 and RDS and configured the Nginx reverse proxy.",
  ],
};
