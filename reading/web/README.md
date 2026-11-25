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
  app/        App(라우터), Providers(TDSMobileAITProvider + QueryClientProvider), routes
  api/        client.ts — 서버를 부르는 유일한 파일. 가짜↔실제 전환 지점은 resolveApi()
              types.ts — 서버 응답 모양, queries.ts — TanStack Query 훅, errors.ts — ApiError·오류 코드
  fake/       서버 없이 쓰는 가짜 데이터 (fakeApi.ts). fakeState.reset({...}) 으로 시나리오(DONE/STARTER/NONE/실패) 전환
  sdk/        앱인토스 SDK 어댑터. camera.ts (Device.openCamera, base64 접두사 정리),
              notification.ts (Notification.requestAgreement, TERMS_DISAGREED_MEMBER 설정 경로 문구)
  screens/    HomeScreen(D1), TodayScreen(C1), ReflectScreen(C2), TimelineScreen(C3), DoneScreen(C4),
              CaptureMethodScreen(B1), CapturePhotoScreen(B2 준비 중 안내), CaptureWriteScreen(B3m),
              CaptureBookScreen(B4, 여기서 POST /api/quotes), CaptureDoneScreen(B5),
              PlaceholderScreen(D2~D4 자리, D-I5d)
  components/ QuoteCard(종이색·명조), ScreenHeader, Timeline, StatusView, ThoughtInput, TextInput — 모두 TDS 에 없거나 jsdom 에서 깨지는 것만
  lib/        dates.ts, notificationAsk.ts(동의 창을 본 적이 있는지)
  test/       vitest setup (matchMedia 가짜, __appsInTossConstants 가짜, RTL cleanup)
```

## 환경 변수

`.env.example` 참고. `VITE_API_BASE_URL` 이 비어 있으면 가짜 데이터로 돈다.
