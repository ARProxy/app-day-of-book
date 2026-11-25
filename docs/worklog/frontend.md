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
