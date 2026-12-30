# Goya Jin 관리자

공개 포트폴리오와 분리된 Next.js 관리자입니다. Vercel 프로젝트의 Root Directory는 `management`입니다.

## 보호 범위

- 글쓰기(`/write`)와 프로필 편집(`/profile`)은 서버에서 goya-jin 로그인 세션을 검사합니다.
- 모든 저장 API도 인증과 요청 Origin을 검사합니다.
- GitHub 로그인뿐 아니라 계정 ID `330348134`를 함께 확인합니다.
- GitHub 토큰은 HttpOnly 암호화 세션에 보관하며 클라이언트 session API에 반환하지 않습니다.
- 비밀키가 준비되지 않았을 때는 관리자 페이지와 API를 차단합니다.

## 로그인 설정

Vercel 환경변수에 아래 세 값을 Production으로 등록하세요. 비밀값은 GitHub 저장소나 채팅에 올리지 않습니다.

- AUTH_SECRET: 32바이트 이상의 난수 (로컬에서 `openssl rand -base64 32`로 생성)
- AUTH_GITHUB_ID: GitHub OAuth App의 Client ID
- AUTH_GITHUB_SECRET: 같은 앱의 Client Secret

OAuth App의 Homepage URL은 실제 관리자 Production URL입니다.
Authorization callback URL은 `https://관리자도메인/api/auth/callback/github`입니다.
등록 후 같은 production commit을 재배포합니다.

권한 범위 `read:user public_repo`는 GitHub 로그인 및 공개 portfolio 저장소 글/프로필 수정을 위해 사용합니다.
저장 대상은 서버 코드에서 `goya-jin/portfolio`로 고정되어 있습니다.
OAuth 앱 생성과 승인, 비밀값 등록은 계정 소유자가 직접 완료해야 합니다.

## 편집

프로필: 이름·지역·소개·학력·회사 경력·작품 이력을 편집합니다. 작품 이력은 역할·제목·연도·카테고리로 분리되고 순서를 바꿀 수 있습니다.
프로필 저장은 `info.html`을 갱신합니다. 다른 곳에서 먼저 변경한 경우 덮어쓰지 않습니다.
글쓰기·프로젝트·소개 편집에는 오픈소스 Tiptap 시각 편집기를 사용합니다. 커서 위치에 사진을 넣고, 붙여넣기·끌어놓기·이동 버튼으로 순서를 조정하며 사진 크기와 캡션을 편집합니다.
사진은 선택 즉시 GitHub 저장소에 업로드됩니다. 영상 파일은 Vercel Blob에 직접 올려 편집기 본문에 삽입하며 MP4, WebM, MOV, M4V와 파일당 최대 500MB를 지원합니다. Vercel 프로젝트에 Blob Store를 연결해야 영상 업로드가 작동합니다. 본문 초안은 브라우저에 자동 저장되며, 공개하려면 저장/발행을 눌러야 합니다. 사진은 한 번에 최대 8개, 압축 후 전체 3MB까지 지원하며 업로드 중에는 발행할 수 없습니다.
전체 서식에서 글자 크기·줄간격·문단 간격을 변경하면 기존 글과 포트폴리오 전체에 적용됩니다. 기존 Markdown 글도 불러올 때 시각 편집기로 변환하며 사진·영상·X 게시물을 유지합니다.
공개 사이트 반영은 기존 GitHub Pages 자동 배포를 사용합니다.

글 관리: `/write`에서 제목과 공개 상태를 보고 기존 글을 선택한 뒤 **불러오기**를 누릅니다. **숨기기**는 본문을 보존하고 배포 후 공개 목록·이전/다음 링크·글 주소에서 제외합니다. **다시 공개**로 되돌릴 수 있으며 숨긴 글을 수정 저장해도 숨김 상태가 유지됩니다. **게시물 삭제**는 확인창을 거쳐 해당 글 원문만 삭제하며, 업로드한 사진과 GitHub 이력은 보관합니다. 숨김은 비밀글 기능이 아니며 원문은 공개 GitHub 저장소에 남습니다. 다른 곳에서 먼저 변경된 글은 다시 불러와야 하며 덮어쓰지 않습니다.

## 검증

`pnpm test` / `pnpm build`
미인증 `/write`, `/profile`은 `/login`으로 이동하고, 저장 API는 401 또는 미설정 시 503을 반환해야 합니다.
실제 goya-jin OAuth 로그인과 저장 E2E는 환경변수 등록·사용자 승인 후 실행합니다.

## 포트폴리오 편집

`/projects`에서 홈과 각 프로젝트 페이지를 선택해 문구, 이미지, 영상을 편집합니다. 기존 HTML의 문구 노드와 미디어 위치만 변경해 갤러리·컬럼·크레딧·임베드 배치를 보존합니다. 미디어 순서는 같은 배치 그룹 안에서 변경하며 새 미디어는 마지막에 추가합니다. 이미지 업로드는 전체 3MB, 최대 8개입니다. 영상은 YouTube/Vimeo 주소를 넣거나 **영상 파일**에서 MP4·WebM·MOV·M4V 파일을 직접 올릴 수 있으며, 파일당 최대 500MB입니다. 직접 올린 영상과 자동 생성 첫 프레임 썸네일은 Vercel Blob에 저장되고, 공개 페이지에 넣으려면 저장·사이트 반영을 눌러야 합니다. 기존 영상은 이동하거나 수정하지 않습니다. Vercel 프로젝트의 Blob Store를 사용하며 Writing에서 쓰는 동일 저장 공간 사용량에 합산됩니다.

새 프로젝트는 제목·주소·역할·연도·설명·크레딧·메뉴 카테고리로 생성합니다. 최초 저장 후 미디어를 추가할 수 있습니다. 새 프로젝트 링크는 모든 루트 HTML 페이지의 프로젝트 메뉴에 함께 추가합니다. 홈의 기존 소개 문구는 별도로 홈 페이지를 선택해 편집합니다.

페이지 SHA 및 브랜치 최신 커밋을 모두 확인하고 파일·미디어·메뉴를 하나의 커밋으로 저장합니다. 삭제된 미디어의 원본 파일은 보관합니다. 서버의 소유자 인증과 Origin 검사는 목록·불러오기·미리보기·저장 모두에 적용됩니다. 미리보기는 스크립트를 제거하고 sandbox iframe에 표시합니다.


## 새 화면 편집기

`/projects`, `/profile`(About), `/write`는 GrapesJS 0.23.9 기반의 공통 시각 편집기를 사용합니다. 본문을 클릭해 입력하고 사진·영상·표·서식을 추가합니다. 열 나누기는 1·2·3열로 통일하며, 1열로 돌아가도 기존 열의 내용을 버리지 않습니다. 너비 비율과 간격은 선택한 열의 배치 설정에 있습니다. 글·사진을 넣으면 편집 화면에 즉시 표시하고 같은 HTML·CSS를 공개합니다.

첨부 사진은 저장소에 즉시 업로드하며 `content/editor-media.json`에서 안정적인 image 번호와 원본 파일명을 보존합니다. 아래 첨부함에서 사진을 다시 선택하거나 `{image1}` / `{image1} {image2}`를 입력하고 Enter로 넣을 수 있습니다. Writing은 레이아웃 CSS를 글 메타데이터에 보존하고 Python 빌더가 해당 글에만 삽입합니다. 기존 Markdown/HTML과 글 숨김·삭제 기능을 유지합니다.

`/editor-preview`는 로그인 없이 조작할 수 있는 샘플이며, 샘플 사진은 서버에 업로드하거나 실제 페이지에 저장하지 않습니다. 프로젝트 새로 만들기와 예전 세부 설정은 고급 설정에서 이용할 수 있습니다. 편집기 기본 폰트는 기존 11px Helvetica를 유지합니다.

## Writing CMS v2 — 신규 글 전용 (writing-cms-v2)

- 기존 `/write`에서 한영 병렬 편집과 기존 편집기를 선택합니다. 기존 포스트 원본과 URL은 마이그레이션하지 않습니다.
- 새 글의 한국어 Master 문단과 공유 미디어를 블록 ID로 저장합니다. 영어는 해당 ID의 별도 텍스트·캡션·대체 텍스트이며 레이아웃은 Master만 편집합니다. 문단별 승인 상태는 승인 당시 한국어와 비교하며, 영어 직접 수정은 재승인이 필요합니다.
- 새 글은 `content/articles/<UUID>.json`과 기존 발행 형식의 `content/posts/<slug>.md`를 같은 Git 커밋에 기록합니다. 기존 빌더, URL, 공유 토큰, 방문 통계, 그룹 전환 동작은 그대로 사용합니다. 영문까지 발행하기 전에는 이전 승인 영어 스냅샷(레이아웃/미디어 포함)을 공개합니다. 원본 및 발행 HTML에 동시 수정이 있으면 발행을 차단합니다.
- GitHub 우선 이미지·영상 저장: 파일당 3MiB, 기존 Git blob SHA 동일 파일 재사용, 새 공유 경로는 `assets/writing/shared/<sha256>.<ext>`. 이미지 압축 시 최대 긴 변 2000px, 작은 파일/더 큰 압축 결과는 원본 유지. assets 총합 800MB에서 새 업로드 차단(실측 Pages 전체 크기가 아닌 안전 여유 기준). 큰 영상은 기존 Vercel Blob 저장 경로를 확인 후 사용합니다. 미디어 참조 삭제 시 파일을 삭제하지 않습니다.
- 번역은 수동 입력 후 승인하며 자동 AI 번역 API는 연결하지 않습니다. 미발행 편집 내용은 브라우저 로컬 초안이며 JSON 백업이 가능합니다. 공개 GitHub에 저장된 승인 문서/미디어는 비밀 데이터가 아닙니다.
- 기존 글을 새 CMS로 전환하는 도구, 신규 CMS 글의 숨김·삭제 UI, 리치 WYSIWYG 편집은 이번 단계에 포함하지 않습니다. 기존 글은 기존 편집기에서 관리합니다. 신규 글의 구형 편집기 덮어쓰기를 차단합니다.
- 안전장치: Vercel production + Git main에서만 신규 CMS 쓰기 가능. 개발 브랜치의 Preview 자동 배포는 허용하되, 운영 경로는 Preview에서 차단합니다. 실제 운영 배포에 앞서 환경변수, OAuth, Blob 연결 및 브라우저 검증 필요.
- 개발 검증: `node --test management/tests/article-model.test.mjs`, `python -m unittest discover -s tests -p test_article_projection.py` (저장소 루트). 임시 디렉터리에만 샘플을 작성해 실제 Pages 빌더를 실행합니다. 운영 저장소에는 샘플을 게시하지 않습니다.
- 복구: 개발 브랜치는 기존 main 커밋을 부모로 가지며 운영 변경은 없습니다. 운영 적용 후 필요 시 CMS 코드만 되돌리고 발행된 JSON/.md 쌍과 미디어는 보존합니다. 글별 복구는 해당 JSON/.md 쌍을 동일 커밋에서 복원하며 파일 경로·slug·참조는 유지합니다. 기존 글은 수정/삭제하지 않습니다.

### 분리 테스트 환경 (운영 미배포)

- Next.js 16.4.3 → 16.4.5 보안 패치. package.json/pnpm-lock.yaml만 패치 버전에 맞춰 갱신했습니다.
- Vercel Preview 또는 writing-cms-v2 ref에서는 `/writing-cms-preview`만 열리며 /write와 /는 테스트 화면으로 이동합니다. API·공유 링크·관리 페이지·통계 수집·운영 미디어 업로드는 차단됩니다. 운영 main은 기존 경로와 동작을 유지합니다.
- 테스트는 로그인/운영 토큰 없이 동일한 ArticleWriter, 발행 검증, HTML projection을 사용합니다. 글은 별도 브라우저 localStorage, 미디어는 IndexedDB에 SHA-256 공유 경로로 저장합니다. 운영 API/Blob/GitHub에는 요청하지 않습니다. 테스트 영상/이미지는 20MiB 한도이며 저장소·사이트 간 전송을 검증하지 않습니다. 테스트 게시본은 실제 공개 URL이 없고, JSON/미디어는 브라우저별로 분리됩니다.
- 실제 GitHub 저장과 Vercel Blob 업로드는 승인 후 운영 연동 검증이 필요합니다. 실제 Production으로 승격하거나 main을 병합하지 마세요.
- `node --test tests/writing-sandbox.test.mjs tests/article-model.test.mjs`로 로컬 발행 및 접근 차단 검증. `WRITING_CMS_SANDBOX=1 pnpm dev`로 로컬 테스트 화면을 볼 수 있습니다.

### 연속 글쓰기 화면

- 한영 문단마다 반복되던 폼 및 설정 버튼 대신 자동 높이 조절 본문과 선택 블록용 상단 고정 도구를 사용합니다. 한국어 집중/한영 병렬/English 모드를 지원하며 Cmd/Ctrl+Enter로 다음 문단을 추가할 수 있습니다. 데이터 블록 ID, 승인 상태, 기존 초안 저장 키는 유지됩니다.
- 사진·영상별 `sourceName`, `sourceUrl`을 선택 입력합니다. 공통 출처이며, 이미지 자체 클릭 링크와 별개입니다. 출처 URL은 HTTP(S)로 제한하고 공개 캡션 아래에 표시합니다. 이전 문서에 값이 없으면 렌더링 내용은 변경되지 않습니다.


## 방문 통계: D1 무료 저장소 전환

Cloudflare Workers Free의 D1 데이터베이스를 생성하고 SQL 콘솔에서 `management/analytics-d1.sql`을 실행합니다. D1 편집 권한만 있는 API 토큰을 해당 계정에 발급하고 Vercel의 Production 환경변수에 `ANALYTICS_D1_ACCOUNT_ID`, `ANALYTICS_D1_DATABASE_ID`, `ANALYTICS_D1_API_TOKEN`을 등록한 뒤 main을 재배포합니다. 토큰은 비밀값으로 취급합니다. 기존 AUTH_SECRET을 절대 변경하지 마세요. 새 조회는 암호화된 상태로 D1에 저장됩니다. 이전 Blob 데이터는 삭제하거나 덮어쓰지 않습니다. Blob 접근이 풀리면 `ANALYTICS_READ_LEGACY_BLOB=1`을 설정해 과거 기록을 함께 표시할 수 있습니다. 전환 이전 차단 기간의 누락된 방문은 복원되지 않을 수 있습니다.
