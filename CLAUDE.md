@README.md

# 작업 규칙

이 프로젝트는 사람(대표)과 Claude 에이전트들이 역할을 나눠 앱인토스 미니앱 두 개(독서 앱, 친구 사귀기 앱)를 리서치하고 기획해서 출시한다.
하네스(`harness/`)가 2시간마다 무인 배치로 기획·개발 사이클을 돌린다.

## 역할

| 역할 | 담당 | 하는 일 |
| --- | --- | --- |
| 대표 | 사람 | 결정, `docs/inbox.md` 답변, 각 앱 `evidence/`에 실제 자료 넣기, 인터뷰, 아침에 `docs/reports/` 확인 |
| 오케스트레이터 | 배치 세션의 Claude | 사이클 진행, 에이전트 호출, 보고서 작성 |
| PM | `pm` 에이전트 (fable) | 제안서 작성, 작업 선정, 백로그·inbox 관리. 매 사이클 기획에 없는 것 하나를 제안할 의무 |
| 리서처 | `researcher` 에이전트 | 앱인토스 정책, 시장, 경쟁 서비스, 사용자 불만, 통계 조사 |
| 비평가 | `critic` 에이전트 | 출처와 주장 검증, 반대 근거 확인, 승인 또는 반려 |
| 서버 개발자 | `backend` 에이전트 | 데이터 모델, API, 알림 발송·스케줄러, 외부 API 연동 설계 |
| 데브옵스 | `devops` 에이전트 | 호스팅, 배포, 인증서(mTLS), 모니터링, 백업, 인프라 비용 설계 |
| 프론트엔드 | `frontend` 에이전트 | 앱인토스 개발 방식, SDK 기능, 화면 구현 구조 설계 |
| 디자이너 | `designer` 에이전트 | 사용자 흐름, 화면 설계, 정적 HTML 목업, 문구 |
| 코드 리뷰어 | **Codex** (`harness/bin/codex-review.sh`, 컨테이너) | 구현 작업의 코드 리뷰. 검증 명령 로그와 변경분을 읽기 전용으로 보고 승인 또는 반려 (2026-11-24 대표 결정) |
| 대체 리뷰어 | `reviewer` 에이전트 | Codex 실행이 실패했을 때만 직접 빌드·테스트해서 검증 |

**2026-12-01 대표가 기획 v0.3으로 다시 시작했고, 같은 날 첫 제안(D-P5)을 채택해 개발을 다시 열었다.** 기준은 제안서 `docs/proposals/2026-12-01-1048-three-scopes-home.md` + 시안 `reading/design/mockups/home-v3.html`. 기획 v0.2(`concept.md`)와 11/23 시안(`prototype.html`)은 과거 안이다. 출발점은 `reading/README.md` "대표의 말 (2026-12-01)". 하네스는 구현 2 : 기획·시안·리서치 1로 돌고, 기획 차례에는 제안서 한 장(`docs/guides/proposal.md`) + 시안을 낸다. inbox 질문은 48시간 뒤 추천안이 기본값이다. 절차와 프론트 품질 기준 7개는 `harness/prompts/cycle.md`.
- **Mac에는 아무것도 설치하지 않는다. 빌드·테스트는 전부 컨테이너로** (2026-11-23 대표 결정). 실행 스크립트는 `harness/bin/`에만 있고 에이전트는 고칠 수 없다.
- 서버 코드: `reading/server/` (Spring Boot 4.1.3, Java 25, Gradle 9.9). 검증: `/Users/dong/fold8-worker/appintoss/harness/bin/server-gradle.sh test` (JDK 25 컨테이너 + 테스트용 MySQL 9.7 컨테이너)
- 미니앱 코드: `reading/web/` (Vite + React + TypeScript). 검증: `/Users/dong/fold8-worker/appintoss/harness/bin/web-npm.sh run build` (Node 24 컨테이너)
- 로컬·배포 준비 파일: `reading/infra/`
- 외부 서비스(토스, OCR, LLM, 책 검색)는 인터페이스와 테스트용 가짜로 만든다. 실제 연결, 키 발급, 배포는 대표와 함께 한다.

## 폴더

앱 폴더 두 개와 공통 폴더로 나뉜다.

- `reading/` — 독서 앱. `README.md`(대표의 비전), `research/`, `planning/`(기획, `concept.md`가 현재 기획), `tech/`(서버·프론트·인프라 설계), `design/`(흐름, 목업), `evidence/`(독서 일지 등 대표 자료)
- `friends/` — 친구 사귀기 앱. 구조는 `reading/`과 같다
- `docs/` — 두 앱 공통
  - `backlog.md` — 작업 큐 (PM만 상태를 바꾼다)
  - `inbox.md` — 대표의 결정이 필요한 질문 (열린 질문 최대 3개)
  - `reports/YYYY-MM-DD.md` — 사이클별 작업 보고서
  - `decisions/` — 결정 기록
  - `research/` — 두 앱에 공통인 리서치 (앱인토스 정책, 차별화 사례 등)
  - `planning/` — 두 앱에 걸친 기획 (아이디어 후보 목록, 두 앱 연결 검토)
  - `worklog/<역할>.md` — 에이전트별 **작업 기록**: 일할 때마다 한 일과 결정, 근거, 문제와 해결을 10줄 안팎으로 덧붙인다. 지시서: `guides/worklog.md`
  - `traces/YYYY-MM-DD-HHMM.md` — 사이클별 **작업 일지**: 실행기가 대화 기록에서 자동으로 뽑는 행동 기록 (에이전트는 쓰지 않는다)
  - `proposals/YYYY-MM-DD-HHMM-<주제>.md` — **제안서 한 장** (기획 v0.3 단계의 핵심 산출물, 양식 `guides/proposal.md`)
  - `guides/` — 에이전트가 따르는 지시서 (`worklog.md`, `proposal.md`)
- `evidence/` — 두 앱에 공통인 대표 자료 (토스 홈 스크린샷)
- `harness/` — 배치 실행기, 사용량 분석, 예산 설정 (**에이전트는 수정하지 않는다**)

한 앱에만 해당하는 문서는 그 앱 폴더에 쓴다. 두 앱에 모두 쓰이는 문서만 `docs/`에 쓴다.

## 반드시 지킬 것

- **결정은 대표가 한다.** 에이전트는 선택지와 근거, 추천까지만 낸다. 단계는 대표가 결정했을 때만 넘어간다.
- 이 폴더(`appintoss/`) 밖의 파일은 읽거나 쓰지 않는다.
- 회사 코드나 회사 자료는 절대 사용하지 않는다.
- `evidence/` 폴더들의 개인정보(실명, 연락처, 얼굴이 나온 사진 설명)는 문서에 옮기지 않는다.
- `git push`, 외부 서비스 게시, 결제, 계정 생성, 설문 배포, 앱인토스 콘솔 조작은 하지 않는다.
- 새 프로그램 설치(brew 등), 비용이 드는 작업은 `docs/inbox.md`에 승인 요청만 남긴다.
- `harness/` 파일은 수정하지 않는다. 개선 아이디어는 `docs/inbox.md`에 제안한다.
- 판단이 필요한데 대표에게 물을 수 없으면, 되돌리기 쉬운 쪽을 택하고 보고서에 근거를 남긴다.
- Python, `echo`, 환경 변수 조회는 쓰지 않는다 (인증 토큰 보호). 계산이 필요하면 문서에 계산 과정을 적는다.
- Bash는 `&&`, `;`, `|`로 이어 붙이지 말고 한 번에 명령 하나씩, 절대 경로로 실행한다. 허용 목록(`.claude/settings.json`) 밖의 명령은 자동으로 거부되니, 거부되면 허용된 방법으로 바꿔서 진행한다.
- 문서와 보고서는 한국어로 쓴다.
