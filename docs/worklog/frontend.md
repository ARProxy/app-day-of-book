# 프론트엔드 작업 기록

## 2026-11-24 10:00 · D-E1a

- **목표**: `reading/tech/frontend-stack.md`에서 비평가가 지적한 출처 5건을 공식 URL을 직접 열어 사실·추정·확인 못함으로 다시 가른다
- **한 일과 결정**: 백로그 D-E1a 행과 문서 전체를 먼저 읽고, 관련 공식 문서 8개(sdk-3.x, update-26-11-18, permission.md, getting-started, tossads, googleadmob, smart-message, WebView 튜토리얼)를 한 번에 열어 원문 문장을 인용 단위로 받았다. 각 주장을 "원문에 그 문장이 있는가"로만 판정했다
- **문제와 해결**: (1) sdk-3.x 문서에는 RN 문장이 없어 RN 미지원 근거는 11-18 블로그 하나만 남았다. (2) "웹뷰 환경이 아닌 곳에서 호출하면 에러"는 TossAds가 아니라 GoogleAdMob 문서 문장이었다 — 우리가 쓰는 TossAds에는 그 보장이 없다. (3) `showAppsInTossAdMob`은 어느 문서에도 없다. (4) 기획 7절은 "전면 동영상 광고"만 제외하고 보상형은 말하지 않는다 — 내 판단을 기획 결정처럼 적었던 것이다. (5) 튜토리얼에는 "AIT Devtools"라는 이름이 없고 "오른쪽 아래 `AIT` 버튼"으로만 적혀 있다
- **바로잡은 실수**: 위 5건을 문서 본문·8절 확인 못함 표·9절 출처에 반영했다. 2026-11-24에 다시 연 문서는 ★로 표시해 2026-11-23 확인분과 구분했다. 편집 중 오타("오른쮤")를 내서 고쳤다
- **확인 못 한 것**: 보상형 광고 제외는 (추정)이라 대표 결정 후보. TossAds가 토스 앱 밖 브라우저에서 어떻게 실패하는지는 개발 때 실측. `showAppsInTossAdMob`은 비공식 자료 출처로 보이며 존재 자체를 확인 못함
- **인계**: D-I5 구현 때 광고 어댑터(`src/sdk/ads.ts`)는 TossAds 콜백 에러만 믿고 설계하라. RN 미지원 서술을 다른 문서에 옮길 때 sdk-3.x를 출처로 적지 말 것

## 2026-11-25 12:00 · D-E1b

- **목표**: `reading/tech/frontend-stack.md`의 "확인 못함"·"(추정)"·"(검색 요약만 확인)" 항목을 빠짐없이 모아 말미(8절)에 확인 방법이 붙은 종합 표로 만든다. 코드 변경 없음
- **한 일과 결정**: 문서 전체를 다시 읽어 항목 30개를 뽑고 SDK(S1~S15)·TDS(T1~T5)·설계 판단(J1~J6)·대표 결정 후보(D1~D4)로 나눴다. 재확인할 수 있는 공식 문서 13개를 열어 원문을 받았고, 해소된 4건(`openURL` 시그니처, `webView` 속성 6개, 라우팅 안내 원문, `appLogin` import)은 본문도 함께 고쳤다. 칩 제공 여부와 `appName`은 지시대로 "대표 결정 후보"로만 표시하고 inbox에는 올리지 않았다. 기존 "Node·npm 설치" 항목은 2026-11-23 컨테이너 결정으로 해소 처리
- **문제와 해결**: 라우팅 원문( guide/operation/function )에는 "React Router"라는 이름이 없고 `<Route>` 예시만 있다 — 이전에 "검색 요약만"으로 적었던 "웹 라우터 규칙을 그대로 따른다"는 문장도 원문에 없어서 지웠고, React Router 채택은 (추정)으로 내렸다. 최소 토스 앱 버전은 camera·smart-message·toss-login·open-url 네 문서를 다 열어도 없어서 "확인 못함" 유지
- **바로잡은 실수**: 없음 (이번에는 편집 오타 없이 끝냈다)
- **확인 못 한 것**: 최소 토스 앱 버전 4개 함수, `maxWidth`의 축, base64 상한, 3.x `permissions` 객체 형식, `fetchAlbumItems` 권한 이름, TDS 다크 모드·로컬 브라우저·React 19·라이선스, `showAppsInTossAdMob`, TossAds 브라우저 동작, RN 미지원 단일 출처. 대표 결정 후보: 칩(기본값 직접 만들기), `appName`(기본값 임시 이름), 보상형 광고(기본값 없음)
- **인계**: D-I5 구현 때 8절 표의 "확인 방법" 열을 체크리스트로 쓰라. 특히 S7(`defineConfig` 타입 정의)·T4(`web-npm.sh view @toss/tds-mobile@2.4.1 peerDependencies`)는 설치 직후 바로 확인할 수 있다. 칩은 디자이너와 정하기 전까지 `components/Chip`으로 진행

## 2026-11-25 14:00 · D-I5a

- **목표**: `reading/web/`에 미니앱 뼈대(Vite+React+TS+SDK 3.x+TDS)와 홈(D1) 화면, 가짜 데이터 모듈, 서버 호출 한 파일, 카메라 어댑터를 만들고 build·test를 통과시킨다
- **한 일과 결정**: 설계 문서 8절·시안 D1·서버 record 4개(HomeResponse 등)를 먼저 읽고 응답 타입을 1:1로 맞췄다. 컨테이너에서 `npm view`로 TDS 2.4.1 peer(`react ^18`까지)·vite 8.3.8·vitest 5.1.1·react-router 8(React ≥19.2.7 요구)을 확인해 **React 18.3 + react-router 7**로 정했다. create-vite 9.3.4 스캐폴드가 React 19·TypeScript 7.0(Go 포트)·oxlint를 깔아서 설계대로 TS 5.9.3 + ESLint + Prettier로 바꿨다. 서버 호출은 `src/api/client.ts`만 하고 `resolveApi()`가 환경 변수로 가짜(`src/fake/fakeApi.ts`)↔실제를 고른다. 카메라 어댑터는 SDK를 동적 import하고 의존성 주입으로 테스트한다(SDK 3.11.0 타입 정의에서 최상위 `openCamera`가 `@deprecated`라 `Device.openCamera` 사용). 결과: build(`tsc -b && vite build && ait build`) 통과, 테스트 13개 통과(홈 2, 카메라 7, 날짜 4), lint·format 통과
- **문제와 해결**: (1) 홈 렌더 테스트 2개가 `window.matchMedia is not a function`으로 실패 — TDS가 마운트 중 부른다. `src/test/setup.ts`에 가짜를 넣어 해결. (2) ESLint가 `reactHooks.configs['recommended-latest']`를 거부 — v7은 `configs.flat.recommended`. (3) `ait build`가 루트에 `sentence-diary.ait`(400KB)를 만들어 `.gitignore`에 `*.ait` 추가. (4) `docker info`·`rm -r`·heredoc `cat >>`은 허용 목록 밖이라 거부됨 → 파일 단위 `rm`과 Edit 도구로 처리
- **바로잡은 실수**: vite.config 주석 오타("오른쫙") 수정. Prettier가 5개 파일을 고쳐 다시 build·test 돌려 확인
- **확인 못 한 것**: Mac 브라우저에서 `run dev`로 TDS가 보이는지(컨테이너 포트 개방 필요), 토스 앱에서 base64 접두사·maxWidth 축·딥링크→라우트·다크 모드. 세션(anonKey) 교환은 미구현(`setSessionToken` 자리만). `appName`은 임시 `sentence-diary`. 번들 1.2MB(gzip 391KB)는 TDS 전체 포함 — 코드 분할은 뒤로. 설계와 달라진 점은 `frontend-stack.md` 10절, S7·T4 해소, S17 추가
- **인계**: D-I5b는 `src/app/App.tsx`의 Placeholder 라우트(C1·B1·D2·D3·D4)를 채우고 `src/sdk/session.ts`로 `POST /api/session`을 붙인다. 리뷰 포인트: `client.ts`의 `resolveApi()`, `camera.ts`의 `normalizeImageData` 정규식, `HomeScreen.tsx`의 `TodayResponse.kind` 분기(QUOTE/DONE/STARTER/NONE)

## 2026-11-25 15:09 · D-I5b

- **목표**: 오늘의 문장(C1)·곱씹기(C2)·N주 전의 나(C3)·오늘 끝(C4)을 시안대로 가짜 데이터로 끝까지 눌러 볼 수 있게 만들고, D-I5a 리뷰 권고 4건을 반영한다
- **한 일과 결정**: 시안 C1~C4 원문·서버 record(PromptResponse, ReflectionResult, QuoteDetailResponse)·TDS 타입 정의를 먼저 읽었다. 서버 호출은 `src/api/client.ts`에 4개 추가(getToday·getPrompt·postReflection·getQuote), 가짜(`fakeApi.ts`)는 상태를 가져 남기기 뒤 홈이 "오늘 곱씹은 문장"으로 바뀐다. C2→C3는 `replace` 이동이라 뒤로가기가 C2(두 번 저장→409)가 아닌 C1로 간다. C4 광고 자리는 어댑터·광고 ID가 없어 접었다(설계 2절 "빈 칸 남기지 않음"). TERMS_DISAGREED_MEMBER 문구는 디자이너와 못 정해 공식 문서 문장("설정 > 약관 및 개인정보 처리 동의 > 사용자 최적화 제품 동의", "전체 탭 → 설정 → 알림 → 서비스별 알림")을 그대로 `src/sdk/notification.ts`에 넣었다. 결과: build·lint 통과, 테스트 40개 통과(흐름 테스트가 홈→C1→C2 입력→C3→C4→홈을 실제로 누름)
- **문제와 해결**: (1) TDS `TextArea`·`TextField`가 jsdom에서 "Element type is invalid"로 렌더 실패(단독 렌더로 확인, TDS 번들 안) → 시안 textarea 모양의 `components/ThoughtInput`으로 대체, T6으로 기록. (2) `fakeApi`가 `ApiError`를 값으로 import하자 client↔fake 순환으로 `api`가 TDZ에 걸려 모든 화면이 비었다 → `api/errors.ts` 분리. (3) RTL 자동 cleanup이 없어 테스트가 늘자 DOM이 겹쳐 14개 실패 → setup에 afterEach(cleanup). (4) `vi.mock`은 node_modules 안 tds-mobile-ait→web-framework 참조에 안 걸려 SDK가 읽는 `window.__appsInTossConstants`를 직접 넣어 SafeArea stderr 제거. (5) `tsc -b`가 `noUncheckedIndexedAccess`로 2곳 실패 → 고침
- **바로잡은 실수**: TDS Button에 없는 `variant="primary"`를 써서 "backgroundColor undefined" 크래시 → `fill`. 주석 깨진 글자("오른�데") 수정. 처음 테스트 실행 때 build를 돌리기 전에 test만 봐서 타입 오류를 늦게 발견
- **확인 못 한 것**: 알림 재켜기 때 토스가 동의 창을 다시 띄우는지(어댑터는 항상 요청하고 `alreadyAgreed`면 `reagreed:false`), TDS TextArea가 토스 앱·브라우저에서는 되는지, 딥링크→`/today`, 다크 모드. 세션(anonKey)은 이번에도 미구현. 찜하기 안내는 기기 localStorage 플래그(`lib/notificationAsk.ts`)로 "묻지 않음/거절"을 가르는데 서버 홈 응답에 넣는 안은 backend 판단 후보
- **인계**: D-I5c는 `routes.capture`의 Placeholder를 채우고, D-I5d의 A4·D4는 `requestNotificationAgreement()` 뒤 `markNotificationAsked()`를 꼭 부른다. 리뷰 포인트: `ReflectScreen` 409 분기, `TimelineScreen.countPast`(오늘 생각 중복 제거), `camera.ts` 새 정규식. 설계 차이는 `frontend-stack.md` 11절

## 2026-11-26 00:00 · D-I5c

- **목표**: 글귀 저장 흐름(B1 입력 방법 → B3m 직접 쓰기 → B4 책 붙이기 → B5 저장 완료 → 홈)을 가짜 데이터로 시안대로 끝까지 눌러 볼 수 있게 하고 build·test·lint를 통과시킨다. 11-25 16:00 사이클이 rate_limited로 끊긴 것을 이어받음
- **한 일과 결정**: 먼저 git log·`web-npm.sh test`로 현 상태를 봤다. 16:00 커밋에 화면 5개(`Capture*Screen.tsx`)·`TextInput`·라우트·fakeApi 상태(savedQuotes·manualBooks)·`client.ts`(searchBooks·getRecentBooks·createQuote·addFirstReflection)·테스트 8개가 이미 들어 있었고, 테스트 3개가 실패 중이었다(디버그용 `throw new Error` 포함). 화면을 시안 B1~B5와 한 줄씩 대조해 코드 변경은 테스트 정리로 한정했다(화면·흐름은 시안과 백로그 조건을 이미 충족). 시안에 없는 것: B4 "검색 결과"+"찾는 책이 없으면 직접 적기"(백로그가 요구한 직접 입력 책), B2 자리의 "준비 중" 안내, B4 뒤로 ‹가 B3m(문장 유지). 세션(anonKey)은 D-I5e가 따로 있어 넣지 않음. C4 광고 자리는 접힌 채(빈 칸 없음) 확인. 결과: build 통과, 테스트 48개 통과, lint·format 통과. 설계 차이는 `frontend-stack.md` 12절, `reading/web/README.md` 화면 목록 갱신
- **문제와 해결**: (1) 실패 3건의 공통 증상은 `user.type` 직후 "다음" 버튼이 이름으로 안 잡히고 비활성 — TDS Button이 마운트 직후 글자를 `display:none`으로 잠깐 숨긴다(16:00 사이클이 끝내 못 찾은 원인). 리마운트 가설은 `waitFor`가 통과해 기각. `findByRole`로 버튼이 잡힐 때까지 기다린 뒤 입력하는 `writeSentence` 헬퍼로 고침. (2) 실패 시나리오(failAll)에서 `role="alert"`가 2개(최근 책 오류 + 저장 오류)라 `findByRole('alert')`가 중복 — 저장 오류 문구로 찾도록 바꿈. (3) Prettier가 5개 파일(fakeApi 들여쓰기 등)을 고쳐 다시 build 확인
- **바로잡은 실수**: 전 사이클이 남긴 디버그 `throw`·`vi.spyOn(console)` 코드를 지웠다. 그 밖에 이번 사이클의 편집 실수는 없음
- **확인 못 한 것**: 토스 앱·브라우저에서 `ListRow onClick` 터치 반응, 직접 만든 입력칸 모양, 숫자 키패드, 아래 고정 버튼과 iOS 키보드 겹침. B5 첫 생각은 저장 뒤 `POST /api/quotes/{id}/reflections`로 보내는데 **실제 서버는 저장 당일 409 QUOTE_NOT_DUE** → backend가 review_stage 0 허용해야 함(가짜는 허용). D2~D4 `PlaceholderScreen`의 "다음 조각에서 만들어요" 문구는 D-I5d 전까지 품질 기준 3 위반 상태
- **인계**: D-I5d는 `App.tsx`의 PlaceholderScreen 3곳(D2 `/quotes/:id`, D3 `/books`, D4 `/settings`)을 채운다. D-I5e는 `client.ts` `setSessionToken` 자리에 세션 교환, 번들 1.25MB 분할. 리뷰 포인트: `CaptureBookScreen.save()`의 bookId/manual 분기와 `replace` 이동, `CaptureFlow.test.tsx`의 `writeSentence` 대기 방식

## 2026-11-26 02:00 · D-I5d1

- **목표**: 둘러보기·설정 화면(시안 D2 문장 타임라인·D3 책별로 보기·D4 설정)을 가짜 데이터로 끝까지 눌러 볼 수 있게 만들고, `PlaceholderScreen`과 "다음 조각에서 만들어요"를 코드에서 없앤다
- **한 일과 결정**: 백로그 품질 기준 7개·시안 D2~D4·A4·서버 컨트롤러(Me·NotificationSetting·Book·Quote)를 먼저 읽었다. API 7개(`getMe`, `updateNotification`, `deleteMe`, `getMyBooks`, `getBookQuotes`, `updateQuote`, `deleteQuote`)를 `client.ts`·`queries.ts`·`fakeApi.ts`에 추가. 화면 5개(`QuoteScreen`, `BooksScreen`, `BookQuotesScreen`, `SettingsScreen`, `NotifyTimeScreen`)와 부품 4개(`QuoteRow`, `BookCover`, `TimeChips`, `ToggleSwitch`), 공통 절차 `lib/notificationFlow.ts`(가짜 모드는 `fake/fakeNotification.ts`가 바로 동의). D3 책을 누르면 시안(D2 직행) 대신 **책 한 권의 문장 목록**을 둠(문장이 여럿) — 서버에 없는 API라 `GET /api/quotes?bookId=`로 제안. D4 "토스 로그인(준비 중)" 줄은 설계 2절·품질 기준 3에 따라 숨김. 시각 바꾸기는 A4 전체 대신 칩 부분만 `/settings/time`에. 삭제·모두 지우기는 TDS Dialog 대신 화면 안 확인 상자(jsdom 위험 회피). 달라진 점은 `frontend-stack.md` 13절 표에 적었다
- **문제와 해결**: 테스트 3개 실패 → (1) `truncate(24)` 결과를 짐작한 정규식이 틀려 줄 아래 설명(`님의 침묵 · 생각 3개`)으로 찾게 바꿈 (2) 홈에 같은 문장이 카드·줄 두 번 있어 `findByText`가 중복 오류 (3) 시각 화면 제목도 "설정"이라 `findByRole('heading')`이 이동 전 요소를 잡고 떨어짐 → D4에만 있는 문구로 먼저 기다리게 바꿈. RTL DOM 덤프가 TDS DevTools 패널로 수천 줄이라 오류 문장이 잘려 `setup.ts`에서 상한 1,500자로 줄임(그때 `process` 타입 오류 → `globalThis`로 읽음)
- **바로잡은 실수**: `TextButton`·`Text`에 `css` prop을 바로 넘겼던 것을 자식 span·`color` prop으로 바꿈(TDS가 className을 받는지 미확인). `DEFAULT_NOTIFY_TIME`을 두 곳에 정의했다가 `notificationFlow.ts` 하나로 모음
- **확인 못 한 것**: TDS Mobile `Switch`의 존재·props(node_modules가 컨테이너에만 있어 못 봄) → 직접 만든 `ToggleSwitch`(코드 규칙 위반 가능, 확인되면 한 파일 교체). 토스 앱에서 동의 창이 D4 토글·시각 저장에서 뜨는지, `type="time"`이 기기 시각 선택기를 띄우는지. 실제 서버에서 `DELETE /api/me` 뒤 토큰 401 → 세션 재발급은 D-I5e 과제. 검증: build(ait 포함)·test 61개·lint·format:check 모두 통과(컨테이너)
- **인계**: D-I5d2(A1~A5)는 `TimeChips`·`notificationFlow.askNotificationAgreement()`를 재사용하면 된다. backend에 `GET /api/quotes?bookId={id|none}` 추가 요청. 디자이너·대표 확인 후보 4개(D3 중간 목록, D2 문장만 고치기, D4 로그인 줄 숨김, D4 시각 화면)는 13절 표 끝

## 2026-11-26 04:00 · D-I5d2

- **목표**: 첫 사용자 흐름(시안 A1 첫 화면 → A2 곱씹기 체험 → A3 첫 저장 권하기 → A4 돌아올 시각 → A5 알림 동의)을 가짜 데이터로 끝까지 눌러 볼 수 있게 만들고 build·test·lint를 통과시킨다
- **한 일과 결정**: 백로그 품질 기준 7개·시안 A1~A5·흐름도 A절·서버 `StarterController`·`V3__starter_quotes.sql`을 먼저 읽었다. API 1개(`getStarter`, `GET /api/starter`)를 `client.ts`·`queries.ts`·`fakeApi.ts`에 추가, 화면 4개(`WelcomeScreen`·`WelcomeReflectScreen`·`WelcomeSaveScreen`·`WelcomeTimeScreen`), 상태 모듈 `lib/intro.ts`(첫 화면 끝냄 = localStorage, A3에서 저장 시작 = sessionStorage), B1·A3 공용 `components/MethodOptions`. 진입은 홈이 "저장한 문장 없음 + 끝냄 표시 없음"일 때 A1로 보내는 방식(서버에 "첫 화면을 봤는가"가 없음). B5 완료는 A3에서 시작한 저장일 때만 A4로(흐름도 "처음이면 A4"). D4 모두 지우기(탈퇴) 뒤에는 표시를 지워 A1부터. A5는 토스 창이라 화면을 만들지 않고 가짜 모드는 바로 동의. 시안과 다른 곳: A1 예시 문장 「서시」→「별 헤는 밤」(서버 선정 기준이 「서시」를 제외), A2 안내 문구를 "저장되지 않아요"로(starter 생각 저장 API 없음), A4 괜찮아요에 "물어봤음" 표시(홈 찜하기 안내가 보이게). 모두 `frontend-stack.md` 14절
- **문제와 해결**: 흐름 테스트 1개 실패 — A4에서 동의한 뒤 홈에 찜하기 안내가 보였다. 원인은 홈 쿼리가 A4 동안 비활성이라 `invalidateQueries`가 stale 표시만 남기고, 홈 첫 렌더에 옛 `notifyAgreed:false`가 잠깐 보인 것(실제 UX에서도 깜빡임). `useUpdateNotificationMutation`에 `refetchType: 'all'`을 넣어 비활성 캐시도 다시 받게 해서 해결. Prettier가 2개 파일을 고쳐 build·lint·format:check 다시 확인
- **바로잡은 실수**: 주석 오타("오른쇽") 수정. 테스트에 장난스러운 `'괜찾아요'.replace(...)`를 썼다가 평문으로 고침. D-I5d1의 "모두 지우기 → 홈 빈 상태" 테스트와 홈 "최근 문장 없음" 테스트는 새 진입 규칙에 맞게 고쳤다(각각 A1로 감 / 끝냄 표시 뒤 빈 상태)
- **확인 못 한 것**: 토스 앱에서 A4 "받을게요"가 실제 동의 창을 띄우는지, 토스가 미니앱을 열 때 피처 주소가 항상 `/`인지(홈에서 A1로 가르는 전제), localStorage·sessionStorage가 토스 WebView에서 유지되는지(안 되면 매번 A1). B2 "직접 쓸게요" 뒤 B1 뒤로는 `from`이 사라져 홈→A1로 돌아간다(막다른 곳은 아님). 검증: build(ait 포함, 번들 1.29MB)·test 68개·lint·format:check 통과(컨테이너)
- **인계**: D-I14(backend)는 B5 첫 생각 409 건. A2 체험 생각을 저장하려면 서버에 starter 생각 저장 결정이 필요(대표·디자이너 후보). 가짜 데이터로 A1을 보려면 설정 → 내 문장 모두 지우기(README). 리뷰 포인트: `HomeScreen`의 `firstVisit` 분기와 `useEffect` 순서, `lib/intro.ts`의 두 저장소 구분, `CaptureDoneScreen.goHome`의 A4 분기

## 2026-11-26 12:00 · D-I5e

- **목표**: 세션(anonKey 교환)을 `src/api/`에 넣고 가짜/실제 전환점을 유지하며, 번들 1.29MB 분할을 판단한다
- **한 일과 결정**: 서버 `SessionController`(`POST /api/session` → `{token, expiresAt, newUser}`)와 `FakeTossUserClient` 규칙(`fake:<anonKey>#…`), SDK 3.11.0 `User.createAnonymousKeyAuthCode` 타입을 먼저 확인했다. `api/session.ts`(토큰 보관 localStorage·만료 1분 전 재사용·in-flight 공유), `sdk/session.ts`(SDK 어댑터), `fake/fakeSession.ts`(가짜 인증 코드), `fakeApi.fakeCreateSession`, `app/SessionGate.tsx`(여는 중·실패+다시 시도), `client.ts` 401 한 번 재발급·재시도, 탈퇴 뒤 `clearSession()`을 넣었다. 환경 변수 읽기를 `api/config.ts`로 빼고 `VITE_AUTH_CODE_SOURCE`(sdk/fake)를 추가해 Mac 브라우저+로컬 서버에서도 세션이 붙게 했다. **번들은 분할하지 않았다**: 벤더 분리로 재 보니 앱 코드 68kB / 라이브러리 1,217kB라 화면별 lazy import로는 줄지 않는다
- **문제와 해결**: `session.ts`에서 가짜 모듈을 lazy import 했더니 `client.ts`가 이미 정적으로 끌어와 rolldown이 "효과 없음" 경고를 냈다 → 정적 import로 바꿨다. Prettier가 테스트 2파일을 지적해 `run format`으로 고쳤다
- **바로잡은 실수**: 없음 (측정용으로 넣은 vite 벤더 분리 설정은 결과를 적고 되돌렸다)
- **확인 못 한 것**: 토스 앱 안에서 인증 코드 발급이 실제로 되는지, 토스 WebView의 localStorage 유지, 서버 모드 끝까지 연결(하네스가 서버를 띄우지 않아 fetch 가짜로만 테스트), `.ait`를 토스 앱이 통째로 받는지. 토큰을 localStorage에 둔 것은 대표 확인 후보(MVP 수용, 추정)
- **인계**: build·test 85개(새 17개: session 11, client 4, SessionGate 2)·lint·format:check 통과, 번들 1,286.63kB → 1,290.55kB(gzip 409.5 → 411.1kB). 리뷰는 `client.ts` 401 재시도 1회 제한과 `ensureSession` 동시 호출 공유를 중점으로. D-I5f(실기기 확인)에 "세션 교환·localStorage 유지" 항목 추가 권고

## 2026-11-26 14:00 · D-I20

- **목표**: 세션 401 경로 보강 — `clearSession`이 진행 중인 교환(`inFlight`)을 끊는 약점을 고치고, 동시 401 여러 건에도 교환이 한 번만 일어나는 테스트를 둔다
- **한 일과 결정**: `reading/web/src/api/session.ts`·`client.ts`·테스트 2개·`reading/tech/frontend-stack.md` 15절을 먼저 읽고 약점을 확인했다. 약점은 둘: (1) `clearSession`이 `inFlight = null`로 끊어 같은 순간의 두 번째 401이 교환을 또 시작함 (2) 다른 요청이 새 토큰을 받은 뒤 늦게 도착한 401이 `clearSession`으로 새 토큰까지 버림. 고른 안: `clearSession`은 토큰·저장값만 지우고 in-flight는 두며, 401 경로는 새 함수 `invalidateSession(보낸 토큰)`으로 **그 요청이 보낸 토큰과 지금 토큰이 같을 때만** 버린다. `client.ts` `send()`가 토큰을 인자로 받아 어떤 토큰으로 보냈는지 기록한다. 세션을 메모리(`current: StoredSession`)에 만료와 함께 들고 localStorage는 보관용으로 바꿔 저장소가 없어도 재사용된다. 버린 안: 401마다 무조건 재교환(기존) — 서버 세션이 두 개 생기고 토큰이 낭비됨
- **문제와 해결**: 새 client 테스트 2개가 처음 실패(1개 timeout). 원인은 구현이 아니라 테스트 순서 — 저장소 재사용 경로가 토큰을 동기적으로 세워 두 번째 요청이 첫 요청보다 먼저 전송됐고, 붙잡아 둔 응답(`hold(2)`)이 다른 요청에 걸려 교착. 테스트에서 `await ensureSession(deps)`로 앱 시작과 같이 세션을 먼저 받아 순서를 고정해 해결
- **바로잡은 실수**: `tsc -b`가 `SessionOutcome` union에서 `.reused` 접근 3곳을 거부 → `toMatchObject({status:'ready', reused})`로 고침 (vitest는 통과했지만 build가 잡아냈다)
- **확인 못 한 것**: 실제 토스 WebView에서 여러 쿼리가 동시에 401을 받는 상황은 fetch 가짜로만 재현했다. 탈퇴(`clearSession`) 직후 끝나는 교환이 옛 사용자 토큰을 되살릴 수 있는 창(수 ms)은 다음 401 재시도로 복구되므로 MVP에서 수용(추정)
- **인계**: build·test(85→91개)·lint 통과. 리뷰는 `client.test.ts`의 "동시 401"·"늦게 도착한 401" 테스트와 `session.ts` `invalidateSession`을 중점으로. 다음 D-I21(D4 삭제 → 홈 → A1 통합 테스트)은 `clearSession` 의미가 바뀌지 않았으므로 그대로 진행 가능

## 2026-11-27 00:00 · D-I21

- **목표**: 설정(D4) "내 문장 모두 지우기"(탈퇴) → 세션 삭제 → 홈 → 첫 화면(A1) 흐름을 실제로 눌러 확인하는 이동 테스트를 1개 이상 추가하고, 흐름이 실제로 동작하는지 확인한다
- **한 일과 결정**: `session.ts`·`queries.ts`·`client.ts`·`SettingsScreen`·`HomeScreen`·`SessionGate`·기존 테스트 4개·`frontend-stack.md` 13~15절·백로그 품질 기준 7개를 먼저 읽었다. 흐름은 이미 있었고 기존 `BrowseFlow` 테스트가 A1 도착은 보지만 **세션 관문 없이** 라우트만 그려 토큰 삭제·홈 경유·재교환은 확인하지 않았다. 새 파일 `reading/web/src/app/WipeFlow.test.tsx`(2개): `App.tsx` 와 같은 구성(Providers → SessionGate → Router → AppRoutes, 실제 `api/session.ts` + 가짜 교환)으로 (1) 교환 1번 → 모두 지우기 → A1, 토큰이 메모리·localStorage 에서 사라짐, 첫 화면·알림 표시 삭제, 지나간 주소 `/settings → / → /welcome`, A1 CTA → A2, `ensureSession()` 재호출 시 같은 anonKey 로 교환 2번째·`newUser: true` (2) 실패 시 상자 안 안내·세션 유지·취소 → 뒤로 → 홈. 고친 것: 기기 정리(`clearIntro`·`clearNotificationAsked`)를 `mutate` 호출 지점 콜백에서 **`useDeleteMeMutation.onSuccess`(훅 수준)** 로 옮기고 화면은 `mutateAsync` 를 기다려 이동 — 호출 지점 콜백은 컴포넌트가 언마운트되면 건너뛰는데 같은 경로의 `queryClient.clear()` 가 재렌더를 일으킨다(코드 읽기로 찾은 약점, 테스트에서는 재현 안 됨). `frontend-stack.md` 16절에 기록
- **문제와 해결**: 없음 — 새 테스트 2개가 첫 실행에 통과했다(테스트 93개, build·lint·format:check 통과, 컨테이너)
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 실제 서버에서 `DELETE /api/me` 뒤 같은 anonKey 교환이 `newUser: true` 로 오는지는 가짜 규칙과 서버 테스트로만 맞춤(하네스가 서버를 띄우지 않음). 토스 WebView 에서 localStorage 삭제 즉시 반영은 D-I5f 실기기 항목. 시안과 다른 점은 없음
- **인계**: 리뷰는 `WipeFlow.test.tsx` 의 `LocationSpy`(주소 순서 확인)와 `queries.ts useDeleteMeMutation.onSuccess` 로 옮긴 기기 정리를 중점으로. 기존 `BrowseFlow` 의 모두 지우기 테스트는 라우트 전용 구성 회귀 확인용으로 남겼다


## 2026-11-27 02:00 · D-I5f

- **목표**: 대표가 토스 앱 실기기에서 눌러 볼 확인 항목 8가지를 체크리스트 한 장(`reading/tech/device-check.md`)으로 모으고, D-I23(`clearNotificationAsked` 주석 "테스트용" 정리)을 함께 끼운다
- **한 일과 결정**: 백로그 D-I5f·D-I23 행, `frontend-stack.md` 8·10~16절, 화면·세션·알림 코드(`CaptureBookScreen`·`MethodOptions`·`WelcomeTimeScreen`·`SettingsScreen`·`notificationFlow`·`sdk/notification`·`sdk/session`·`api/session`·`api/client`·`lib/intro`·`routes`·`App`·`SessionGate`)와 `backend-design.md` 3절을 먼저 읽었다. 항목마다 "어떻게 눌러 보나 / 정상이면 / 이상하면 알려 달라" 3칸 표 + 근거 절(코드·문서 경로, (확인)/(추정)/(확인 못함) 표기)로 썼다. 4번(재켜기 동의 창)은 "뜸/안 뜸 둘 다 정상, 어느 쪽인지가 답"으로, 7·8번은 backend 실제 `TossUserClient`(mTLS) 전에는 "잠시 후 다시"가 정상이라고 적어 버그로 오보고되지 않게 했다. 3·4번은 가짜 모드 번들로는 볼 수 없음(가짜 동의 창)을 명시. 8가지 밖 짧은 "함께 보면 좋은 것" 6개(다크 모드·time 입력·뒤로가기·스와이프·내비 바)와 대표가 적는 결과 표를 둠. `clearNotificationAsked` 주석은 운영 사용(D4 모두 지우기 → `useDeleteMeMutation.onSuccess`) 중심으로, 테스트 사용은 부가로 고쳤다
- **문제와 해결**: 없음. build(ait 포함, 번들 1,290.72kB)·test 93개·lint 모두 첫 실행에 통과(컨테이너)
- **바로잡은 실수**: 문서 2번 항목에 "오른쇽" 오타를 써서 고쳤다
- **확인 못 한 것**: 8가지 모두 실기기에서 실행하지 못했다(하네스는 토스 앱·서버를 못 띄움). "정상이면" 열은 코드 의도, "이상하면" 열은 코드 읽기에서 나온 가능성이다. TDS `ListRow`·`FixedBottomCTA`의 role·키보드 대응은 node_modules를 안 열어 (추정). 이번 사이클에 공식 문서를 새로 열지는 않았다(기존 확인 날짜 인용)
- **인계**: 대표가 결과를 `device-check.md` 4절 표에 적으면 다음 프론트 조각이 고친다. 7·8번은 backend의 실제 anonKey 교환 구현 뒤에, 3·4번은 콘솔 알림 템플릿 승인 + `VITE_NOTIFICATION_TEMPLATE_CODE` 뒤에 볼 수 있다. `appName`(임시 `sentence-diary`)은 콘솔 등록 이름으로 바꿔야 업로드된다


## 2026-11-27 02:00 · D-I5f (수정)

- **목표**: 리뷰 반려 2건을 문서만 고친다 (`reading/tech/device-check.md`)
- **한 일과 결정**: (1) 8번 "홈이 `/api/home`·`/api/today`를 동시에 부른다"는 **틀렸다** — `HomeScreen`은 `useHomeQuery` 하나뿐이고 today는 `HomeResponse.today`에 들어 있다. 화면별 `use*Query(` 14곳을 다시 훑어 한 순간에 요청 둘을 함께 내는 화면이 없음을 확인(C2는 today 뒤 prompt 순차, B4는 최근 책 뒤 250ms 디바운스 검색, `refetchOnWindowFocus: false`). 8번을 "순차 재발급(C2) + 근접 동시(B4)"로 바꾸고 **진짜 동시 401은 (확인 못함)** 으로 내렸다. (2) 7번 `session.test.ts` 테스트 수 11개 → 15개(테스트 출력 기준, client 6·SessionGate 2도 함께 적음)
- **문제와 해결**: 없음
- **바로잡은 실수**: 위 2건. 홈 쿼리 구성을 코드로 다시 확인하지 않고 기억으로 적었던 것이 원인 — "(확인)" 표기는 그 자리에서 파일을 연 것에만 붙여야 한다
- **확인 못 한 것**: 실기기 미실행은 그대로. 코드 변경이 없어 build·test·lint는 재실행하지 않았다(리뷰 지시)
- **인계**: 동시 401 실기기 항목은 한 화면에서 쿼리를 둘 이상 켜는 조각이 생길 때 다시 올린다


## 2026-11-28 08:00 · D-I32

- **목표**: D-I5c 의 "준비 중" 사진·스크린샷 입력을 `POST /api/captures` 에 잇고, 시안 B2(글자 추출)·B3(문장 고르기)를 만들어 사진 선택 → 후보 고르기 → 책 붙이기 → 저장이 끝까지 눌리게 한다
- **한 일과 결정**: 백로그 D-I32 행·품질 기준 7개, `backend-design.md` 5절·6.4절 구현 메모, 서버 `CaptureResponse.java`·`CaptureController.java`·`FakeOcrClient.java`, 시안 B2·B3, 기존 B1~B5 코드·테스트, SDK 3.11.0 `.d.ts`(앨범 함수)를 먼저 읽었다. 대조 결과 서버 구간(span)은 "표시된 단어 묶음"이라 시안의 문장 단위와 다를 수 있어, `lib/captureSegments.ts` 가 문장 끝·줄바꿈·구간 경계에서 조각을 잘라 구간 안 조각만 처음부터 골라 두는 안을 택했다(버린 안: 서버에 문장 단위 응답 요청 — 서버 변경·대표 결정 필요). 끌어서 범위 정하기·B3 안 글자 고치기는 만들지 않음(저장 뒤 D2 고치기로 가능). 새 파일: `sdk/album.ts`(`Device.getAlbumItems`), `fake/fakeImage.ts`, `lib/imageFlow.ts`, `lib/captureSegments.ts`, `screens/CaptureSelectScreen.tsx`, 테스트 4개. 고친 파일: `CapturePhotoScreen`(준비 중 → 실제 흐름), `client.ts`(멀티파트는 Content-Type 안 넣음, 10초 `AbortSignal.timeout` → `CLIENT_TIMEOUT`), `types.ts`·`errors.ts`·`queries.ts`·`fakeApi.ts`·`routes.ts`·`App.tsx`·`CaptureBookScreen`(뒤로 ‹ 가 B3 로). `frontend-stack.md` 17절에 표로 기록
- **문제와 해결**: (1) 첫 테스트 실행에서 2개 실패 — 홈 줄이 글귀를 다른 글자와 함께 그려 정확 일치 `getByText` 가 못 찾음 → 정규식으로. `WelcomeFlow` 의 "준비 중" 단정은 B3 도착으로 바꿈. (2) `tsc -b`(build)가 `noUncheckedIndexedAccess` 로 배열 인덱스 7곳을 거부 — vitest 는 통과했는데 build 만 실패해 뒤늦게 발견, 상수·`??` 로 고침. (3) Prettier 9개 파일 → `run format`
- **바로잡은 실수**: B2 에 `FixedBottomCTA variant="weak"` 를 썼다가 TDS 가 그 prop 을 받는지 확인하지 못해 B4 와 같은 아래 고정 `Button(weak·dark)` 으로 바꿨다. 시안 B3 안내 뒷문장("손가락으로 끌어서…글자를 고칠 수 있어요")은 미구현 기능 서술이라 그대로 두면 거짓 문구가 되어 상태별 문구로 바꿨다(시안과 다른 점으로 보고)
- **확인 못 한 것**: 토스 앱 실기기 — 앨범 권한 거부가 `PermissionError` 인지 `code: NOT_ALLOWED` 인지(둘 다 처리), `dataUri` 접두사(S16), 실제 OCR 10초 안 응답, 인라인 button 조각의 터치·긴 글 성능, keyframes 애니메이션. `device-check.md` 에는 아직 더하지 않았다. 번들 1,290 → 1,303kB
- **인계**: 검증(컨테이너) build·test 118개·lint·format:check 통과. 리뷰는 `client.ts send()` 의 FormData 분기, `captureSegments.ts` 의 자르는 자리(구간 경계·줄바꿈), `CapturePhotoScreen` 의 `started` ref(카메라 한 번만 열기)와 오류별 "다시 시도" 유무를 중점으로. 디자이너 확인 후보: B3 안내 문구, 권한 창 전 "사진은 저장하지 않아요" 1줄, B2 "사진을 고르고 있어요" 중간 상태

## 2026-11-29 00:00 · D-I33

- **목표**: 디자이너 결정(D-E8·D-E9, `reading/design/decisions.md`)을 미니앱에 반영한다 — B3 "글자 고치기" 약한 버튼(B3m 에 고른 글을 채워 열고 inputType 은 PHOTO/SCREENSHOT 유지), B1 작은 글 "사진은 글자를 읽는 데만 쓰고 저장하지 않아요.", 관련 주석·설계·체크리스트 정리
- **한 일과 결정**: 백로그 D-I33 행, `decisions.md` 전체, 시안 B1·B3·B3m, 기존 B1~B4 화면·`routes.ts`·두 흐름 테스트·`fakeApi.createQuote` 를 먼저 읽었다. 결정대로 새 화면 없이 `CaptureWriteState` 에 `inputType?` 을 더해 B3 → B3m → B4 → (뒤로 ‹) B3m 왕복에서도 사진 쪽 inputType 이 유지되게 했다(버린 안: B3m 이 `select` 를 들고 B4 뒤로를 B3 로 보내기 — 되돌아간 B3 에 고친 글이 없어 더 혼란). B3 아래는 TDS `FixedBottomCTA`(주 버튼 하나)로는 약한 버튼을 못 두어 B2·B4 와 같은 고정 `Button` 두 개로 바꾸고, 세 화면에 중복돼 있던 고정 CSS 를 `screenStyles.fixedBottom` 으로 모았다. "글자 고치기"는 고른 글이 없어도 눌리고(빈 B3m), 2,000자 초과일 때만 비활성(입력칸 `maxLength` 가 조용히 잘라서). B3 빈 상태의 "직접 쓸게요"는 MANUAL 그대로(읽은 글이 없음). `camera.ts` 주석의 옛 문구를 B1 실제 문구로, `frontend-stack.md` 2절 B3 행·4절·폴더 구조·8.3 J3(닫힘)·새 18절, `device-check.md` 2번(사진·앨범 "준비 중" → 실제 카메라·앨범 열림, 가짜 모드에선 권한 창 없음이 정상)·3절 조각 터치 영역 항목(44px 미달 가능·`padding: 5px 2px` 안·두 버튼 확인) 갱신
- **문제와 해결**: 없음. format → test 123개 → build(번들 1,303.75kB) → lint 모두 첫 실행에 통과(컨테이너). inputType 은 화면에 보이지 않아 `vi.spyOn(fakeApi, 'createQuote')` 로 요청 본문을 확인했다
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 실기기 — B3 아래 버튼 두 개와 iOS 홈 인디케이터·키보드 겹침(B4 와 같은 CSS), 약한 버튼의 다크 모드 대비, 조각 버튼 터치 영역(기존). B3 빈 상태 "직접 쓸게요"의 inputType(MANUAL 유지)은 결정 문서에 없어 내가 정했다(추정)
- **인계**: 리뷰는 `CaptureWriteScreen.readState`(허용 값 외 MANUAL), `CaptureBookScreen.goBack` 의 inputType 전달, `CaptureSelectScreen.fix` 의 비활성 조건을 중점으로. 디자이너 D-E11(decisions.md 75행 테스트 파일명·prototype 528행 B3m 메모)은 이 구현과 맞는지 확인하면 된다 — B3m 메모에 "B3 글자 고치기로도 열린다"가 들어가면 좋다

## 2026-11-29 08:00 · D-I34

- **목표**: `reading/web/src/fake/fakeApi.ts`의 413 안내 문구 "5천만 픽셀"을 서버 상한(2,500만 픽셀, D-I30)에 맞추고 그 문구를 고정하는 테스트를 둔다
- **한 일과 결정**: 서버 `CaptureProperties`(max-pixels 25,000,000)와 `CaptureService` 413 문구 두 종류(바이트 "이미지는 10MB까지 올릴 수 있습니다.", 픽셀 "이미지 해상도가 너무 큽니다.")를 먼저 확인했다. 가짜는 코드 하나에 문구 하나라 서버 문구를 그대로 둘로 나누지 않고 숫자만 "10MB 또는 2,500만 픽셀"로 고치고, 그 이유를 주석으로 남겼다(버린 안: 서버 바이트 문구만 쓰기 — 픽셀 상한이 보이지 않아 백로그 완료 조건과 어긋남). `src/api/errors.ts`의 같은 주석도 고쳤다. 문구를 확인하는 테스트가 없어 `src/fake/fakeApi.test.ts`를 새로 만들었다(413 상태·코드·"10MB"·"2,500만 픽셀" 포함·"5천만" 없음, 429 "50장", 빈 파일 400)
- **문제와 해결**: 없음. build·test(16파일 126개, 새 테스트 3개 포함)·lint 모두 통과
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 시안 `prototype.html`에는 크기 상한 문구가 없어 맞출 대상이 없었다(grep으로 확인). 화면(CapturePhotoScreen)은 서버 문구를 보이지 않고 "사진이 너무 커요"로만 안내하므로 이 문구는 사용자에게 노출되지 않는다 — 가짜·주석 정합만 고친 것이다
- **인계**: 서버 상한을 바꾸면 `fakeApi.ts` 문구·`errors.ts` 주석·`fakeApi.test.ts` 기대값 세 곳을 함께 고친다. 리뷰어는 새 테스트 파일과 문구 한 줄만 보면 된다

## 2026-11-29 12:00 · D-I36

- **목표**: B3m 직접 쓰기의 2,000자 처리를 B3와 같게 — `maxLength` 제거, 넘으면 "지금 N자예요" 안내 + "다음" 비활성, 입력은 잘라내지 않는다
- **한 일과 결정**: `b4-check.md` 1.2(추천 가), 시안 B3m·`.small`(`--mute #8b95a1`), B3 `CaptureSelectScreen`의 `tooLong` 처리, 기존 `CaptureFlow.test.tsx` 구조를 먼저 읽었다. `CaptureWriteScreen.tsx`에서 `maxLength`를 떼고 `tooLong = trimmed.length > MAX_QUOTE_LENGTH`, `canNext = 비어 있지 않음 && !tooLong`으로 CTA 비활성·`next()` 가드를 묶었다. 안내는 `b4-check.md`가 제안한 문구 그대로 "한 번에 2,000자까지 저장할 수 있어요. 지금 2,001자예요."를 B3와 같은 `small` 스타일·`role="status"`로, 넘었을 때만 보인다(버린 안: 상시 카운터 — 디자이너가 반대). 글자 수는 저장되는 값과 같게 `trim()` 뒤 길이로 셌다(끝 줄바꿈 때문에 2,001자여도 저장은 되는 경우를 막지 않기 위해). 테스트는 `CaptureFlow.test.tsx`에 2,001자 `user.paste` → 값 2,001자 유지·`maxlength` 속성 없음·안내 문구·다음 비활성 → Backspace 한 번 → 안내 사라짐·다음 활성을 추가했다
- **문제와 해결**: 없음. build·test(16파일 127개, 새 테스트 1개 포함)·lint 모두 첫 실행에 통과(컨테이너)
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 실기기에서 2,000자 넘는 긴 글을 붙여넣었을 때 textarea 스크롤·키보드 위 CTA 동작(`b4-check.md` 1.3과 같은 항목). `small` 색 대비(AA 미달)는 D-E12가 시안 `--mute`를 고친 뒤 구현이 따르는 순서라 이번에 바꾸지 않았다. 글자 수를 trim 뒤로 센 것은 내가 정했다(추정)
- **인계**: `MAX_QUOTE_LENGTH`는 여전히 `CaptureWriteScreen.tsx`에서 export 되어 B3가 함께 쓴다. 리뷰어는 `canNext` 조건과 새 테스트의 paste 동작만 보면 된다. D-E12가 `--mute`를 바꾸면 `screenStyles.small` 색을 따라 고친다

## 2026-12-01 00:00 · D-I38

- **목표**: B4 책 붙이기의 저장 실패 문구 "저장하지 못했어요. 잠시 후 다시 눌러 주세요."를 회색 `small`(#8b95a1, 대비 3.0:1)에서 오류 색으로 바꾸고 대비 4.5:1 이상을 계산으로 확인한다
- **한 일과 결정**: 백로그 D-I38 행·품질 기준 7개, `b4-check.md` 2.6·#3, 시안 `prototype.html`의 `--warn`(밝은 `#d6336c`, 다크 `#ff6b9a`), `screenStyles.ts`, `CaptureBookScreen.tsx`를 먼저 읽었다. 시안 값을 그대로 써서 `screenStyles.errorText`(13px, 밝은 `#d6336c`, `prefers-color-scheme: dark`에서 `#ff6b9a`)를 새로 두고 B4의 실패 `<p role="alert">`에 적용했다. 버린 안: TDS 빨강 `#f04452`(흰 바탕 약 3.7:1로 13px 글에 미달, b4-check 2.6과 같은 결론), TDS `Text color` 토큰(토큰 이름·값을 공식 문서에서 확인 못 함). 대비 계산(WCAG 상대 휘도, sRGB 선형화 후 0.2126R+0.7152G+0.0722B): `#d6336c` L≈0.1775 → 흰 바탕 (1.05)/(0.2275)=**4.62:1** 통과. 다크 `#ff6b9a` L≈0.3411 → `#17171c`(시안 다크 바탕, L≈0.0088) (0.3911)/(0.0588)=**6.65:1**, 고정 버튼 바탕 `#101013`(L≈0.0053) **7.07:1**, 검정 바탕 7.82:1 — 모두 통과. `CaptureFlow.test.tsx`의 저장 실패 테스트에 `toHaveStyle({ color: 'rgb(214, 51, 108)' })` 단언을 더했다(테스트 수는 127개 그대로)
- **문제와 해결**: 없음. test 127개 → build(번들 1,303.92kB) → lint → format:check 모두 첫 실행에 통과(컨테이너)
- **바로잡은 실수**: `small` import가 B4에서 쓰이지 않게 되어 lint에 걸릴 것을 돌리기 전에 발견해 지웠다
- **확인 못 한 것**: 다크 모드 실제 바탕색 — 앱은 body 배경을 정하지 않고 `<meta color-scheme="light dark">`에 맡기므로 WebView 기본 다크 바탕(추정 `#121212`~`#000`)에 따라 달라진다. 위 계산은 시안 바탕·고정 버튼 바탕·검정 세 경우로 대신했다. jsdom은 `@media` 다크 규칙을 평가하지 않아 다크 색은 테스트로 고정하지 못했다. 실기기 확인은 device-check.md 대상(이번에 더하지 않음). 같은 문구를 쓰는 C3 `ReflectScreen`(135행)·A3 `WelcomeTimeScreen`·D4 `NotifyTimeScreen`의 실패 안내는 B4 범위 밖이라 그대로 두었다
- **인계**: 다른 화면의 오류 안내도 `errorText`로 바꾸는 후속(XS)을 PM이 올릴 수 있다. D-I42(밝은 `small`을 `#6b7684`로)는 같은 파일 `screenStyles.small` 한 줄이다. `b4-check.md` 3절 #3 행 상태는 디자이너·PM 문서라 고치지 않았다

## 2026-12-01 13:09 · D-I45

- **목표**: `/` 홈을 시안 home-v3.html ① 홈(글귀 한 장 꽉 채움 + 세로 스냅 + 나/친구/모두 칩)으로 교체한다. 가짜 데이터 기준
- **한 일과 결정**: `reading/README.md` 대표의 말, 제안서 D-P5, 시안 HTML 전체(토큰·카드 6장·메모), 기존 홈·라우트·fakeApi·테스트 7개를 먼저 읽었다. 시안 CSS(토큰 4종 배경·명조·CSS 표지·칩)는 `styles.css`(:root 변수 + prefers-color-scheme 다크)와 `components/feed/cardStyles.ts`에 그대로 옮겼다. 새 파일: `api/feed.ts`(FeedCard 타입·`useFeedQuery`·`filterCards`, 서버 피드 API 가 없어 `resolveFeedApi()` 한 곳이 교체 지점), `fake/fakeFeed.ts`(시안 6장 글자 그대로 + `fakeFeedState.friendCount/fail`), `components/feed/{CssCover,FeedCardView,InviteCard,ScopeChips,FriendSheet}.tsx`, `screens/FeedHomeScreen.tsx`. 라우트에서 옛 홈·`/today/*`·`/welcome/*`를 뺐고(B1~B5·책·설정·문장 일기 주소는 남김), 옛 표는 `app/legacyRoutes.tsx`로 보존해 옛 흐름 테스트 6개 파일이 이 표를 쓴다 — 지운 테스트 없음. ↓는 다음 카드 `scrollIntoView`, 담기는 화면 로컬 토글, ⊕·친구 연결하기는 TDS `BottomSheet` 한 줄. 친구 0명은 `fakeFeedState.friendCount=0` 또는 가짜 모드 `?friends=0`. 버린 안: 옛 라우트를 그대로 두고 홈만 바꾸기(첫 사용자 리다이렉트가 새 홈을 가림), 웹폰트 추가(한글 명조 서브셋 없이는 수 MB — 후속으로)
- **문제와 해결**: 없음. test 136개(새 9개)·build(번들 1,304.42kB)·lint 첫 실행 통과. Prettier 2개 파일만 `run format`
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 실기기 — 토스 WebView 에서 `scroll-snap-type: y mandatory`·`100%` 높이 카드·`env(safe-area-inset-top)` 위치·`backdrop-filter` 칩·다크 토큰·기기 명조 글꼴 유무(시안도 기기 글꼴 의존). TDS `BottomSheet` 의 포털·dimmer 가 WebView 에서 어떻게 보이는지. 시안과 다르게 둔 것: 마지막 카드 안내를 "오늘 글귀는 여기까지"로만(새로고침 미구현이라 "아래로 당기면 새로고침" 뺌), 상태바·홈바(폰 틀 장식) 미렌더, 공유 ↗·카드 탭 상세 미렌더(범위 밖), 빈 상태 카드 1종 추가(시안에 없음, 품질 기준 4)
- **인계**: 리뷰는 `FeedHomeScreen.buildSlots`(친구 0명일 때 "모두"의 초대 카드 자리)와 `filterCards`, `FriendSheet` 의 TDS BottomSheet props(`onDimmerClick`·`cta`)를 중점으로. 다음 조각(상세·친구 시트·책장)은 `FeedCardView` 에 카드 탭·↗ 를 붙이고 `FriendSheet` 를 시안 ③으로 바꾸면 된다. `reading/web/README.md` 폴더 설명(33행)은 아직 옛 홈 기준
