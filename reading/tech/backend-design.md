# 독서 앱 서버 설계 v0.1

- 상태: 초안 (2026-11-23 대표와 대화로 작성. 하네스 비평 전)
- 입력: [기획 v0.2](../planning/concept.md), [모바일 시안 v0.1](../design/mockups/prototype.html), [재방문 조사](../research/r6-return-loop.md)
- 스택(대표 결정): Java 25, Spring Boot 4.1, Spring Data JPA, MySQL 9.7 LTS, AWS 서울 — `.claude/agents/backend.md`
- 표시: **(확인)** 출처로 확인 · **(가설)** 검증 전 · **⚠️** 확인 필요

## 1. 대표 결정 (2026-11-23)

- 글귀 입력: **전자책은 스크린샷, 종이책은 사진.**
- 사진·스크린샷에서 글자를 읽고(OCR), **밑줄·형광펜 친 부분을 자동으로 찾아 글귀 후보로 미리 골라 둔다.** 사용자는 확인하거나 범위만 고친다 (시안 B3 화면).

## 2. 전체 구조

```mermaid
flowchart LR
  App["미니앱 (WebView)<br>Vite + React"] -- "HTTPS / 우리 세션 토큰" --> API["API 서버<br>Spring Boot 4.1 · Java 25"]
  API --> DB[("MySQL 9.7")]
  API -- "이미지 1장" --> OCR["OCR 서비스<br>(CLOVA OCR 또는 Google Vision)"]
  API -- "곱씹기 질문 생성" --> LLM["LLM API"]
  API -- "mTLS" --> Toss["앱인토스 서버 API<br>anonKey 교환 · 스마트 발송"]
  Cron["스케줄러<br>(1분마다)"] --> API
```

- 서버 1대(가상 스레드)로 시작한다. OCR·LLM 호출은 외부 API라 서버 부하가 작다 (가설).
- 원본 이미지는 **저장하지 않는다.** 메모리에서 OCR과 표시 감지를 끝내고 버린다 (저작권·개인정보·저장 비용).

## 3. 사용자 식별: 로그인 없이 anonKey

토스 로그인은 사업자 등록이 먼저 필요하다 (확인: https://toss.im/apps-in-toss/blog/business-registration-deferral-guide). 그래서 **anonKey로 시작한다.**

| 사실 | 출처 |
| --- | --- |
| `getAnonymousKey()`는 로그인·사용자 동의 없이 발급. 같은 사용자는 같은 미니앱에서 항상 같은 값, 미니앱마다 다른 값 (확인) | https://toss.im/apps-in-toss/blog/toss-login-vs-anonkey |
| 클라이언트가 보낸 anonKey 문자열만으로는 "요청자가 그 사용자"임을 증명할 수 없다. 검증 API도 "발급된 키인지"만 답한다 (확인) | https://developers-apps-in-toss.toss.im/api/en/user-key |
| 안전한 방법: SDK `createAnonymousKeyAuthCode`로 일회용 코드(5분, 1회)를 받아 서버가 mTLS로 `/anon-key/exchange`에 교환 (확인) | 같은 문서, https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user |
| anonKey로 기능성 알림 발송 가능 (`x-anon-key` 헤더) (확인) | https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message |

**흐름**

```mermaid
sequenceDiagram
  participant A as 미니앱
  participant S as 우리 서버
  participant T as 앱인토스 API
  A->>A: createAnonymousKeyAuthCode()
  A->>S: POST /api/session {authCode}
  S->>T: POST /anon-key/exchange (mTLS)
  T-->>S: anonKey
  S->>S: users에서 찾거나 만들기
  S-->>A: 세션 토큰 (우리가 발급, 만료 30일)
  A->>S: 이후 요청마다 Authorization: Bearer 토큰
```

- 세션 토큰은 서버가 만든 무작위 값을 DB에 해시로 저장한다 (JWT 대신 단순·폐기 가능).
- ⚠️ 폰을 바꾸거나 토스를 재설치해도 anonKey가 같은지 문서에 없다. 같다면 시안 D4의 "기기를 바꾸면 문장을 잃어요" 안내가 필요 없다 → 개발 초기에 직접 확인.
- 나중에 사업자 등록 후 토스 로그인을 붙이면 `toss_user_key` 칸에 연결한다.

## 4. 데이터 모델

```mermaid
erDiagram
  users ||--o{ quotes : "저장"
  users ||--o{ reflections : "작성"
  books ||--o{ quotes : "출처"
  quotes ||--o{ reflections : "생각"
  quotes ||--o{ notifications : "발송"
  users ||--o{ sessions : "로그인"
```

| 테이블 | 주요 칸 | 메모 |
| --- | --- | --- |
| `users` | id, anon_key(유일), toss_user_key(null), notify_time(시:분, null이면 알림 끔), notify_agreed_at, onboarded_at, created_at | 이름·전화번호 등 개인정보는 받지 않는다 |
| `sessions` | id, user_id, token_hash, expires_at | |
| `books` | id, isbn13(유일, null 가능), title, author, publisher, cover_url, source(api/manual) | 책 검색 API 결과를 캐시 |
| `quotes` | id, user_id, book_id(null), text, page(null), input_type(photo/screenshot/manual/starter), review_stage(0~4), next_review_at, created_at, deleted_at | 간격 반복 상태를 문장에 둔다 |
| `reflections` | id, quote_id, user_id, body, review_stage_at_write, created_at | "N주 전의 나" 타임라인 |
| `quote_prompts` | quote_id, review_stage, question, model, created_at | AI 곱씹기 질문 캐시 |
| `notifications` | id, user_id, quote_id, send_date, sent_at, status, error | (user_id, send_date) 유일: 하루 1회 보장 |
| `captures` | id, user_id, status, provider, ocr_ms, marked_spans_count, created_at | 원본 이미지·전체 텍스트는 저장하지 않고 처리 결과의 통계만 남긴다 |
| `starter_quotes` | id, text, author, work, source_note | 저작권 만료 문장 (첫날 문제, D-R4) |

**구현 메모 (D-I1, 2026-11-23, `reading/server/src/main/resources/db/migration/V1__init.sql`)**

- 모든 테이블은 `utf8mb4` / `utf8mb4_0900_ai_ci`, 기본 키는 `BIGINT AUTO_INCREMENT`. 시각은 `DATETIME(6)`에 UTC로 저장한다 (`hibernate.jdbc.time_zone=UTC`).
- 날짜 기준 칸은 `DATE`로 둔다: `quotes.next_review_at`, `notifications.send_date` (Asia/Seoul의 날짜). "내일 돌아온다"는 시각이 아니라 날짜 단위 개념이라 `DATE`가 질의도 단순하다. `users.notify_time`은 `TIME`.
- `quote_prompts`는 설계표에 없던 `id` 기본 키를 두고 `(quote_id, review_stage)`를 유일 제약으로 둔다. 이유: JPA 복합 키(`@IdClass`)보다 단순하다.
- `notifications.quote_id`는 null 허용. 이유: 글귀가 지워지면 `ON DELETE SET NULL`로 발송 기록은 남기고, 저장한 문장이 없는 사용자에게 starter 문장을 보내는 경우도 담을 수 있다.
- 외래 키 삭제 정책: 사용자를 지우면 세션·글귀·생각·알림·캡처 기록이 `ON DELETE CASCADE`로 함께 지워진다 (`DELETE /api/me` 구현을 단순하게). 글귀 → 생각·질문 캐시도 cascade. 책은 공유 캐시라 지우지 않고, 지워져도 글귀는 `book_id = NULL`로 남는다.
- 인덱스: `users.anon_key` 유일, `sessions.token_hash` 유일, `books.isbn13` 유일(null 허용), `quotes (user_id, next_review_at)`, `notifications (user_id, send_date)` 유일, `captures (user_id, created_at)`(하루 50장 제한 확인용), `users.notify_time`(1분 스케줄러 조회용).
- 열거형(`input_type`, `source`, `status`)은 MySQL `ENUM` 대신 `VARCHAR`에 이름을 저장한다. 값을 추가할 때 마이그레이션이 필요 없다. 엔티티는 `@Enumerated(STRING)` + `@JdbcTypeCode(VARCHAR)`로 `ddl-auto=validate`를 통과시킨다.
- `review_stage`는 `INT` (설계의 0~4 범위 검사는 서비스 계층에서).

## 5. API (MVP)

| 화면 | 메서드·경로 | 하는 일 |
| --- | --- | --- |
| 진입 | `POST /api/session` | authCode → anonKey 교환 → 세션 토큰 |
| D1 홈 | `GET /api/home` | 오늘의 문장(있으면), 최근 문장 5개, 알림 상태 |
| A1·A2 | `GET /api/starter` | 첫 체험용 고전 문장 1개와 질문 |
| B1~B3 | `POST /api/captures` | 이미지 1장(멀티파트) → OCR + 표시 감지 → 전체 글과 **표시된 구간 후보** 반환 (6절) |
| B4 | `GET /api/books?query=` · `GET /api/books/recent` | 책 검색(외부 API 프록시 + 캐시), 최근 책 |
| B5 | `POST /api/quotes` | 글귀 저장 (text, bookId, page, inputType, 첫 생각 선택) → review_stage 0, 내일 돌아오게 |
| C1 | `GET /api/today` | 오늘 돌아올 문장 1개 (+ 몇 번째, 저장일) |
| C2 | `GET /api/quotes/{id}/prompt` | 곱씹기 질문 (캐시 없으면 생성) |
| C2·C3 | `POST /api/quotes/{id}/reflections` | 생각 저장(건너뛰기면 빈 값) → 다음 단계로, 다음 돌아올 날 반환 |
| D2 | `GET /api/quotes/{id}` | 문장 + 생각 타임라인 + 다음 돌아올 날 |
| D2 | `PATCH` · `DELETE /api/quotes/{id}` | 고치기·삭제 |
| D3 | `GET /api/books/mine` | 내 책별 문장 수 |
| A4·D4 | `PUT /api/settings/notification` | 알림 시각·동의 기록 (동의 창 결과 `newAgreement`/`agreementRejected`) |
| D4 | `DELETE /api/me` | 내 데이터 모두 삭제 |

## 6. 글자 읽기와 밑줄 자동 찾기

### 6.1 처리 순서

```mermaid
flowchart TB
  I["이미지 1장<br>(사진 또는 스크린샷)"] --> P["전처리<br>회전 보정 · 장축 2,000px로 축소"]
  P --> O["OCR<br>단어마다 글자 + 위치(좌표)"]
  P --> M["표시 감지 (OpenCV)<br>① 형광펜·하이라이트: 색 영역<br>② 밑줄: 글자 줄 아래 가로선"]
  O --> J["겹침 판정<br>단어 상자와 표시가 겹치면 '표시된 단어'"]
  M --> J
  J --> G["구간 묶기<br>읽는 순서로 이어진 표시 단어를 한 구간으로"]
  G --> R["응답: 전체 글 + 구간 후보<br>(시안 B3에서 미리 선택된 상태)"]
```

### 6.2 표시 감지 방법 (가설, 시험으로 확정)

| 표시 | 전자책 스크린샷 | 종이책 사진 | 방법 |
| --- | --- | --- | --- |
| 하이라이트(형광펜) | 앱이 칠한 색 배경. 색이 고르고 경계가 또렷하다 | 형광펜. 번짐·그림자·조명 때문에 색이 흔들린다 | HSV 색공간에서 채도가 높은 영역을 찾는다. 종이 바탕(채도 낮음)과 검은 글자(명도 낮음)는 빠진다 |
| 밑줄 | 앱이 그린 색 선 | 펜·연필 선. 기울고 끊기고 글자에 닿는다 | 이진화 → 긴 가로 커널로 모폴로지 열기 → 가로선만 남김. 단어 상자 바로 아래(글자 높이의 0~50%)에 있고 단어 폭의 60% 이상을 덮으면 밑줄로 본다 |
| 둘 다 없음 | | | 후보 없이 전체 글을 보여 주고 사용자가 고른다 (지금 시안 그대로) |

- 판정 기준 숫자(겹침 50%, 덮음 60% 등)는 대표의 실제 책 사진·스크린샷으로 시험해서 정한다 (8절).
- 구간 묶기: 표시된 단어가 줄을 넘어 이어지면 하나로 묶는다. 앞뒤 문장 끝(마침표)까지 넓히는 것은 "넓혀서 고르기" 버튼으로 사용자에게 맡긴다 (가설).
- 규칙 기반 정확도가 낮으면 2단계 대안: **OCR이 읽은 줄 목록 + 이미지**를 비전 LLM에 보내 "표시된 줄 번호만" 답하게 한다. 글자는 OCR 것을 쓰므로 LLM이 문장을 지어낼 위험이 없다. 비용이 늘어서 1단계 결과를 보고 정한다.

### 6.3 OCR 서비스 후보

| 후보 | 한국어 | 단어 좌표 | 가격 | 메모 |
| --- | --- | --- | --- | --- |
| 네이버 CLOVA OCR (General) | 강함 (가설) | 있음 (`boundingPoly`) (확인) | 종량제, 단가는 콘솔 안내 ⚠️ | https://guide.ncloud-docs.com/docs/clovaocr-general . 2026-04-23부터 한국 리전은 장축 8,000px 미만 |
| Google Cloud Vision (`DOCUMENT_TEXT_DETECTION`) | 지원 (가설) | 있음 | 매달 처음 1,000장 무료, 이후 1,000장당 $1.50 (확인) | https://cloud.google.com/vision/pricing |
| AWS Textract·Rekognition | ⚠️ 한국어 미지원으로 알려짐, 확인 필요 | | | 인프라가 AWS여도 OCR은 외부 서비스를 쓸 가능성이 크다 |

- 비용 감 (가설): 사용자 1명이 한 달에 10장 찍으면 Google 기준 장당 $0.0015 → 1,000명이면 월 약 $15. 첫 1,000장 무료.
- ⚠️ 책 페이지 이미지를 외부 OCR에 보내는 것의 약관·저작권 검토 (D-R4).
- 고르는 기준: 대표의 실제 이미지로 두 서비스를 같은 조건에서 시험 → 한국어 정확도, 좌표 품질, 속도, 가격.

### 6.4 구현 메모

- OpenCV는 Java 바인딩(JavaCV 또는 OpenPNP OpenCV)으로 서버 안에서 돌린다. ⚠️ EC2를 ARM(Graviton)으로 하면 해당 라이브러리의 ARM 지원을 확인한다.
- `POST /api/captures`는 동기 호출로 시작한다 (OCR 1~3초 예상, 제한 시간 10초). 느리면 작업 큐로 바꾼다.
- 업로드 크기 상한 10MB, 사용자당 하루 50장 제한 (비용 보호, 가설).

## 7. 문장이 돌아오는 구조

### 7.1 간격 반복

| review_stage | 다음 돌아오는 간격 | 메모 |
| --- | --- | --- |
| 0 (막 저장) | 1일 | 기획 v0.2 |
| 1 | 3일 | |
| 2 | 7일 | |
| 3 | 21일 | |
| 4 이후 | 60일마다 (가설) | 기획 문서에 없음. 대표 확인 필요 |

- 오늘의 문장 고르기: `next_review_at <= 오늘`인 문장 중 가장 오래 기다린 것 1개. 없으면 `starter_quotes`에서 1개.
- 곱씹기를 남기거나 건너뛰면 stage +1, `next_review_at` 갱신. 안 열고 지나간 문장은 다음날 그대로 다시 후보.

### 7.2 알림 발송

- 1분마다 스케줄러: `notify_time = 지금(KST 시:분)`이고 동의한 사용자 → 오늘의 문장 1개 → 스마트 발송 단건 API(`x-anon-key`, mTLS) (확인: smart-message 문서).
- `notifications`의 (user_id, send_date) 유일 제약으로 하루 1회만. 실패는 1회 재시도 후 기록.
- 알림 본문: 글귀 앞부분만 넣는 안이 추천 (inbox I-4 b, 미정).
- ⚠️ 매일 글귀 알림이 기능성 템플릿으로 승인되는지 미확인 (inbox I-4 a). 승인 전에는 테스트 발송도 안 된다 → 개발 초기에 콘솔 신청.
- 서버 1대 전제. 2대 이상이면 중복 발송 방지 잠금 추가.

## 8. 바로 할 일: 밑줄 감지 시험 (PoC)

설계에서 가장 불확실한 부분이 6.2절이다. 앱을 만들기 전에 작은 시험으로 확인한다.

1. 대표가 이미지 10장을 `reading/evidence/ocr-samples/`에 넣는다
   - 종이책 사진 5장: 펜 밑줄 2장, 형광펜 2장, 표시 없음 1장
   - 전자책 스크린샷 5장: 하이라이트 3장, 밑줄 1장, 표시 없음 1장 (가능하면 서로 다른 앱)
2. 두 OCR 서비스로 글자와 좌표를 뽑고, OpenCV 규칙으로 표시를 찾는다
3. 측정: 표시 구간을 맞힌 비율, 글자 오류율, 처리 시간, 장당 비용
4. 결과로 OCR 서비스와 판정 기준을 정한다. 정확도가 낮으면 6.2절의 비전 LLM 대안을 같은 이미지로 비교한다

⚠️ 시험에는 코드 실행과 외부 API 키(과금)가 필요하다. 하네스는 지금 코드를 실행하지 않으므로, 대표가 개발 단계를 열거나 대화 세션에서 진행한다.

## 9. 개인정보·저작권

| 데이터 | 저장 | 이유·기간 |
| --- | --- | --- |
| anonKey | 저장 | 사용자 식별. 탈퇴(전체 삭제) 시 삭제 |
| 원본 이미지 | **저장 안 함** | OCR·표시 감지 후 메모리에서 버린다 |
| OCR 전체 글 | **저장 안 함** | 응답으로만 돌려주고, 사용자가 고른 글귀만 저장 |
| 고른 글귀, 생각, 책 정보 | 저장 | 서비스 본체. 사용자가 지우면 즉시 삭제, 백업에서는 보관 기간 후 삭제 (devops 문서) |
| 알림 시각, 동의 시각 | 저장 | 기능성 알림 발송 근거 |

- 글귀는 사용자 개인 보관용이다. 공유 기능(나중)을 붙일 때 저작권 범위를 다시 본다 (D-R4).

## 10. 열린 질문

| 질문 | 누가 |
| --- | --- |
| anonKey가 폰을 바꿔도 같은가 | 개발 초기 직접 확인 |
| 매일 글귀 알림의 기능성 승인 | 대표가 토스에 문의 (I-4 a) |
| OCR 서비스 선택, 표시 감지 기준 | 8절 시험 |
| 책 이미지를 외부 OCR에 보내도 되는가 (약관·저작권) | D-R4 |
| 4단계 이후 반복 간격 (60일?) | 대표 |
| 곱씹기 질문 LLM과 비용 | D-R3 |
| 책 검색 API 선택 | D-R4 |
