# 포트폴리오 미디어 연동

운영 사이트에는 한영 미디어 목록 이관이 적용됐다. 기존 설정을 유지한다. 새 환경의 DB 준비는 [한영 콘텐츠와 개발 일지](BILINGUAL.md)를 참고한다. 이후 사진·영상 변경은 다음 페이지 요청에 반영된다.

## 운영자에게 보낼 내용

> 김시호 포트폴리오에 미디어 MCP를 연결해 주세요. 변경이 main에 병합되었는지 먼저 확인해 주세요. 패치만 전달받았다면 별도 개발 체크아웃에서 아래 검증 절차를 거친 뒤 기존 검토·병합 절차를 따라 주세요. 운영 체크아웃에 직접 패치를 적용하지 마세요.
>
> 전용 난수 32바이트를 64자리 16진 문자열로 만들어 PORTFOLIO_MEDIA_TOKEN에 넣고 그록봇의 비밀 저장소에도 같은 값을 안전하게 주입해 주세요. 토큰을 채팅이나 로그에 출력하지 마세요. 기존 프로젝트명 portfolio-fullstack과 project-media 볼륨을 유지하고 웹 서비스만 배포해 주세요. 기존 DB, 관리자 계정, DB 권한, 터널은 변경하지 마세요.
>
> 배포 후 기존 상태 API와 한·영 화면, 인증 없는 미디어 요청이 401인지 확인해 주세요. 그록봇 쪽에서는 첨부 전용 폴더를 연결하고 아래 읽기 전용 점검을 실행해 주세요. 실제 파일 등록·공개는 하지 말고 배포 커밋, 점검 결과, 미연결 항목만 알려주세요.

## 1. 웹 앱 배포

- 패키지에 `portfolio-media.patch`가 있으면 기준 커밋은 `fee891eb27548bf55bbde7e5b4c735e148136673`이다. 적용 전 기존 변경과 중복 여부를 확인한다. 일반 개발용 복제본의 깨끗한 최신 main에서 다음 명령을 순서대로 실행한다. 실패하면 중단하고 충돌을 검토한다. 이미 병합되었다면 패치 단계를 생략한다.

```sh
git switch -c feature/portfolio-media-integration
git apply --check /path/to/portfolio-media.patch
git am /path/to/portfolio-media.patch
npm ci
npm run typecheck
npm run check:static
npm run build
npm run check:media
docker compose config --no-interpolate --quiet
```

- 검토 후 main에 병합한다. 운영 서버의 기존 체크아웃은 `~/services/portfolio/portfolio-next`다. Compose용 환경 설정에 전용 토큰을 보관한다. `.env`나 비밀값을 Git, 봇 프롬프트, 첨부함에 넣지 않는다. 토큰이 비어 있거나 형식이 맞지 않으면 봇 경로가 503으로 닫힌다. 그록봇의 기존 DB 권한은 그대로 유지되며 이 연동에 사용하지 않는다.
- 기존 미디어 볼륨을 백업하고 `~/services/portfolio`에서 아래 절차로 웹 서비스만 배포한다. 커밋이 같고 설정만 바뀐 경우 마지막 명령에 `FORCE=1`을 붙여 컨테이너를 다시 만든다. 기존 배포 스크립트가 main과 다른 브랜치를 추적하거나 작업 트리 변경을 감지하면 먼저 점검한다.

```sh
cd ~/services/portfolio
./deploy-portfolio.sh --check
./deploy-portfolio.sh
```

- 기존 Cloudflare Tunnel과 로컬 웹 포트 3001을 유지한다. 프록시에서 Authorization, Accept, MCP-Protocol-Version 및 multipart 본문이 전달되고 봇 경로가 캐시되지 않는지 확인한다. 파일 하나의 한도는 48 MiB이며 multipart 여유가 필요하다.
- `/api/health`, `/api/portfolio`, `/ko`, `/en`이 정상인지 확인한다. 인증 없는 `POST /api/mcp/portfolio-media`는 토큰을 설정한 상태에서 401, 설정하지 않았으면 503이다. 브라우저용 주소가 아니므로 일반 GET은 405다.

## 2. 그록봇 호스트 설정

파일을 받으려면 Node.js 22 이상인 봇 호스트에 `scripts/portfolio-media-stdio.mjs` 하나를 복사한다. 별도 npm 설치는 필요 없다. 운영자가 스크립트와 설정을 관리하고, 대화별로 신뢰할 수 있는 계정만 이 도구를 호출하도록 설정한다. 파일은 봇이 사용자의 채팅 첨부물을 전용 폴더에 저장한 뒤에만 업로드할 수 있다. 이 스크립트가 메신저에서 파일을 직접 수집하지는 않는다.

| 환경변수 | 설정 |
| --- | --- |
| `PORTFOLIO_MEDIA_URL` | `https://ksh.keyda.site/api/mcp/portfolio-media` |
| `PORTFOLIO_MEDIA_TOKEN` | 운영자가 그록봇 프로세스에 주입한 전용 비밀값 |
| `PORTFOLIO_MEDIA_INBOX` | 예를 들어 `/srv/grok/portfolio-inbox`처럼 이 사용자 전용으로 만든 폴더의 절대 경로 |

홈 폴더나 공용 다운로드 폴더를 쓰지 않는다. 첨부함에는 허용한 사용자 파일만 넣고 별도 보존 기간을 정한다. 토큰과 스크립트는 첨부함 밖에 둔다. 첨부함 환경변수를 생략하면 파일 업로드 도구가 목록에서 빠지고, 나머지 도구는 유지된다.

봇이 stdio MCP를 지원하면 아래와 같이 등록한다. 경로는 설치 위치에 맞게 바꾼다. 자식 프로세스에 환경변수가 자동 상속되지 않는 호스트는 환경변수 세 개를 비밀 설정에서 따로 연결한다. 코드에 토큰을 적지 않는다.

```json
{
  "mcpServers": {
    "portfolio-media": {
      "command": "node",
      "args": ["/opt/portfolio/portfolio-media-stdio.mjs"]
    }
  }
}
```

**읽기 전용 점검**은 그록봇과 동일한 실행 계정 및 환경에서 실행한다.

```sh
node /opt/portfolio/portfolio-media-stdio.mjs --check
```

`home`과 `inbox`가 true이고, 공개 프로젝트 수와 도구 다섯 개가 나타나면 조회와 첨부함 등록까지 확인한 것이다. 쓰기 권한이나 실제 채팅 첨부 전달은 이 명령으로 시험하지 않는다. 그록봇에 [그록봇 프롬프트](GROK-PROMPT.md)를 전달한다.

**MCP 등록이 어려운 경우** 승인된 명령 실행 환경에서 같은 스크립트의 단일 호출 모드를 쓸 수 있다. JSON은 표준입력으로 전달한다. 파일명이나 캡션을 셸 명령 문자열에 이어 붙이지 않는다.

```sh
printf '%s' '{"target":"home"}' | node /opt/portfolio/portfolio-media-stdio.mjs --call portfolio_media_list
```

**원격 HTTP MCP만 쓰는 경우** Streamable HTTP 주소는 위 URL이다. 서버 측 클라이언트의 인증 설정에 Bearer 토큰을 연결한다. 브라우저 Origin이 있는 요청은 거부된다. HTTP MCP 도구는 조회·링크 등록·편집 4개다. 실제 파일은 stdio 어댑터 또는 봇 호스트가 같은 인증으로 하위 경로 `/upload`에 multipart POST로 전달한다. `file`에 파일 하나, `metadata`에는 아래 등록 인자에서 filename을 뺀 JSON 문자열을 넣는다. 본문 크기를 알 수 있는 요청이어야 한다. 파일 경로나 Base64를 채팅에 붙이지 않는다.

## 3. 도구 사용법

| 도구 | 용도 |
| --- | --- |
| `portfolio_projects` | 공개 프로젝트 이름과 slug를 조회한다. |
| `portfolio_media_list` | `target`에 `home` 또는 slug를 넣어 최신 revision, 항목 ID, 설명, 공개 및 대표 상태를 조회한다. |
| `portfolio_media_upload` | 첨부함의 파일 한 개를 `filename`으로 등록한다. JPG, PNG, WebP, MP4, WebM을 지원한다. 하위 경로와 링크는 거부한다. |
| `portfolio_media_add` | `url`로 지속적으로 공개할 HTTPS 이미지·영상 직링크 또는 YouTube 링크를 등록한다. 외부 파일은 복사하지 않는다. |
| `portfolio_media_update` | 대상 내부의 `id`로 설명, 순서, 대표 이미지, 공개·보관 상태나 메인 사진 위치를 갱신한다. |

모든 쓰기에 `target`과 해당 목록의 최신 `revision`을 넣는다. 등록하거나 설명을 바꿀 때는 `caption`과 `caption_en`이 모두 필요하다. 새 파일은 기본 비공개다. 아래 예시는 실제 응답의 값으로 바꿔 사용한다.

```json
{ "target": "senro", "revision": "조회한 값", "filename": "demo.mp4", "caption": "온라인 대국 시연", "caption_en": "Online match demo", "order": 10 }
```

- 성공하면 변경한 항목의 `id`와 새 목록 및 `revision`이 반환된다. 사용자가 사이트 적용을 요청하면 이 값을 사용해 `publish: true`로 공개한다. `order`는 작은 수가 먼저다. 프로젝트 대표는 공개 이미지에만 `cover: true`를 지정한다. 대표 해제는 `cover: false`다.
- 교체는 새 항목 공개 시 `replace_id`에 이전 공개 항목 ID를 넣는다. 이전 항목이 보관되고 순서를 승계한다. 이미지끼리 교체 시 기존 대표 지정도 승계한다. `publish: false`는 숨김이다. 되돌릴 때는 보관한 ID를 다시 공개한다. 새 대표 이미지나 순서를 지정하려면 다시 함께 명시한다.
- 메인은 이미지 한 장만 공개한다. 새 사진을 공개하면 이전 사진은 보관된다. `builtin:home`을 공개하면 기본 산 사진으로 돌아간다. 별도 등록한 사진의 `focus`, `mobile_focus`에 각각 `{"x":50,"y":40}`처럼 0~100 정수 좌표를 넣는다. 좌상단이 0,0이고 중앙은 50,50이다. 원본 사진을 편집하지 않는다.
- 변경 중 충돌, 응답 지연 또는 연결 중단이 발생하면 재시도 전에 목록부터 다시 조회한다. 사이트 표시 여부는 새로고침 후 확인한다. 외부 링크의 실제 가용성, 저작권과 공개 여부는 등록 전에 확인한다. 비공개 자료, 일회용 다운로드 주소, 서명 URL은 외부 링크로 등록하지 않는다.

## 4. 운영과 복구

- 원본은 기존 `project-media` 볼륨의 `/var/lib/portfolio/media`에 보관한다. 설명과 순서, 공개 상태는 DB의 `portfolio_media_catalog`에 보관한다. 이관 이전의 `catalog-v1.json`은 신규 쓰기가 반영되지 않는다. 관리자가 DB에서 비공개로 바꾼 자료는 MCP로 다시 공개할 수 없다.
- 원본 영구 삭제 도구는 없다. 사이트에서 숨긴 서버 업로드는 공개 파일 경로도 차단된다. 이미 받은 사본, 정적 번들 파일이나 외부 호스팅 주소 자체의 공개 권한은 바뀌지 않는다. DB와 별도로 볼륨 전체를 주기적으로 백업하고 여유 공간을 확인한다. 새 볼륨 생성이나 볼륨 삭제 명령을 실행하지 않는다.
- 수정 도중 강제 종료해 잠금이 계속 남으면 웹 쓰기를 중단하고 다른 작업이 없는지 확인한다. 백업 후 운영자가 볼륨의 `.catalog.lock`을 확인한다. 손상된 목록을 빈 목록으로 덮어쓰지 않는다. 토큰을 교체하거나 비워서 연동을 끌 때는 웹 컨테이너와 봇 프로세스에 변경된 설정을 적용한다. 토큰을 제거해도 기존 공개 콘텐츠는 그대로 유지된다.
