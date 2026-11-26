# 문장일기 미니앱 (reading/web)

앱인토스 WebView 미니앱. Vite + React 18 + TypeScript(strict) + WebView SDK 3.x + TDS Mobile 2.4.1.
설계는 [`../tech/frontend-stack.md`](../tech/frontend-stack.md), 화면은 [`../design/mockups/prototype.html`](../design/mockups/prototype.html).

## 명령 (Mac 에는 Node 를 설치하지 않는다 — 컨테이너로만)

```
/Users/dong/fold8-worker/appintoss/harness/bin/web-npm.sh install
/Users/dong/fold8-worker/appintoss/harness/bin/web-npm.sh run build      # tsc -b && vite build && ait build
/Users/dong/fold8-worker/appintoss/harness/bin/web-npm.sh run build:web  # ait build 없이 웹 번들만
/Users/dong/fold8-worker/appintoss/harness/bin/web-npm.sh test           # vitest run
/Users/dong/fold8-worker/appintoss/harness/bin/web-npm.sh run lint
```

## 폴더

```
apps-in-toss.config.ts   appName(임시), permissions(camera, photos), webBundleDir
src/
  app/        App(라우터), Providers(TDSMobileAITProvider + QueryClientProvider), routes,
              SessionGate(세션이 준비될 때까지 "여는 중", 실패하면 "잠시 후 다시" + 다시 시도)
  api/        client.ts — 서버를 부르는 유일한 파일. 가짜↔실제 전환 지점은 resolveApi(). 토큰 없으면 먼저 받고, 401 이면 한 번 재발급·재시도
              session.ts — anonKey 교환(POST /api/session)·토큰 보관(localStorage). 가짜↔실제 전환 지점은 defaultSessionDeps()
              config.ts — 환경 변수를 읽는 유일한 곳 (VITE_API_MODE, VITE_API_BASE_URL, VITE_AUTH_CODE_SOURCE)
              types.ts — 서버 응답 모양, queries.ts — TanStack Query 훅, errors.ts — ApiError·오류 코드
  fake/       서버 없이 쓰는 가짜 데이터 (fakeApi.ts). fakeState.reset({...}) 으로 시나리오(DONE/STARTER/NONE/실패) 전환.
              fakeCreateSession — 가짜 POST /api/session. fakeSession.ts — 서버 FakeTossUserClient 규칙(`fake:<anonKey>#…`)의 가짜 인증 코드
              fakeNotification.ts — 가짜 모드에서 쓰는 알림 동의 창 대역(바로 동의)
  sdk/        앱인토스 SDK 어댑터. camera.ts (Device.openCamera, base64 접두사 정리),
              notification.ts (Notification.requestAgreement, TERMS_DISAGREED_MEMBER 설정 경로 문구),
              session.ts (User.createAnonymousKeyAuthCode — 토스 앱 안에서만 된다)
  screens/    HomeScreen(D1), TodayScreen(C1), ReflectScreen(C2), TimelineScreen(C3), DoneScreen(C4),
              CaptureMethodScreen(B1), CapturePhotoScreen(B2 준비 중 안내), CaptureWriteScreen(B3m),
              CaptureBookScreen(B4, 여기서 POST /api/quotes), CaptureDoneScreen(B5),
              QuoteScreen(D2 문장 일기: 고치기·삭제), BooksScreen(D3), BookQuotesScreen(D3 → 책 한 권의 문장),
              SettingsScreen(D4: 알림 켜기/끄기·시각·모두 지우기), NotifyTimeScreen(D4 → 돌아올 시각),
              WelcomeScreen(A1 첫 화면), WelcomeReflectScreen(A2 곱씹기 체험), WelcomeSaveScreen(A3 첫 저장 권하기),
              WelcomeTimeScreen(A4 돌아올 시각 · A5 동의 창은 토스가 띄움). 홈이 "저장한 문장 없음 + 첫 화면 안 끝냄"이면 A1 로 보낸다
  components/ QuoteCard(종이색·명조), QuoteRow, BookCover, ScreenHeader, Timeline, TimeChips, ToggleSwitch, StatusView,
              MethodOptions(B1·A3 의 선택 카드 줄), ThoughtInput, TextInput
              — 모두 TDS 에 없거나 jsdom 에서 깨지거나(TextField) props 를 확인 못한 것(Switch)만
  lib/        dates.ts, notificationAsk.ts(동의 창을 본 적이 있는지), notificationFlow.ts(동의 창 띄우기 공통 절차),
              intro.ts(첫 화면을 끝냈는지 · A3 에서 저장을 시작했는지)
  test/       vitest setup (matchMedia 가짜, __appsInTossConstants 가짜, RTL cleanup)
```

## 환경 변수

`.env.example` 참고. `VITE_API_BASE_URL` 이 비어 있으면 가짜 데이터로 돈다.

Mac 브라우저에서 **로컬 서버에 실제로 붙여** 보려면 `VITE_API_BASE_URL=http://localhost:8080`, `VITE_AUTH_CODE_SOURCE=fake` 로 두고
서버를 `app.toss.user-client=fake`(기본)로 띄운다. 토스 앱 밖에서는 SDK 인증 코드를 받을 수 없어 가짜 코드로 세션을 만든다.
토스 앱 안 빌드에서는 `VITE_AUTH_CODE_SOURCE` 를 비우거나 `sdk` 로 둔다.

번들은 1.29 MB(gzip 411 KB) 한 청크다. 앱 코드는 68 KB 이고 나머지가 TDS·React·SDK 라 화면별 분할은 하지 않았다 (`../tech/frontend-stack.md` 15절).

## 가짜 데이터로 첫 사용자 흐름(A1~A4) 보기

가짜 데이터의 기본 사용자는 문장 4개를 가진 기존 사용자라 홈이 바로 열린다. 첫 화면을 보려면 **설정(D4) → 내 문장 모두 지우기**를 누르면
새 사용자가 되어 A1 부터 시작한다. 주소 `/welcome` 으로 바로 열어도 된다. 가짜 모드에서 A4 "받을게요"는 토스 동의 창 없이 바로 동의한 것으로 처리된다.
