# 독서 앱 프론트엔드 설계 v0.1 — 앱인토스 개발 방식

- 작업: D-E1 · 작성: 프론트엔드 · 상태: 비평가 승인(2026-11-23), 출처 정정 D-E1a 반영(2026-11-24), "확인 못함" 종합 표 D-E1b(2026-11-25, 8절), **구현 첫 조각 D-I5a 반영(2026-11-25, 10절 — 설계와 달라진 점)**
- 입력: [기획 v0.2](../planning/concept.md) 4절, [서버 설계 v0.1](backend-design.md) 6절, [재방문 조사 R6](../research/r6-return-loop.md), [모바일 시안 v0.1](../design/mockups/prototype.html), 루트 README 기술 스택
- 표시: **(확인)** 공식 문서에서 직접 확인 · **(검색 요약만 확인)** 검색 결과 요약으로만 봄 · **(추정)** 문서에 없어 판단한 것 · **확인 못함** 공식 문서에서 찾지 못함
- 모든 URL의 확인 날짜는 **2026-11-23**이다 (D-E1a에서 다시 연 문서는 **2026-11-24**, D-E1b에서 다시 연 문서는 **2026-11-25**로 따로 표시). 공식 개발자센터는 https://developers-apps-in-toss.toss.im , 공식 블로그는 https://toss.im/apps-in-toss/blog

## 0. 한 줄 결론

**WebView(Vite + React + TypeScript) + WebView SDK 3.x(`@apps-in-toss/web-framework`) + TDS Mobile 2.4.1**로 간다. React Native는 SDK 3.x를 지원하지 않아 2027-02-26까지 WebView로 전환해야 하는 쪽이므로(확인, 근거는 2026-11-18 공식 블로그 글 하나. 개발자센터 sdk-3.x 마이그레이션 문서에는 RN 언급이 없다 — 2026-11-24 재확인) 신규 앱이 고를 이유가 없다. 카메라·앨범·알림 동의·공유·배너 광고는 모두 WebView SDK에 함수가 있다(확인). 글자 추출(OCR)은 **서버에서** 한다 — 서버 설계 6절의 밑줄·형광펜 감지가 OpenCV를 쓰고, 프론트는 이미지를 `dataUri`로 받아 그대로 올리기만 한다.

## 1. WebView vs React Native

### 1.1 공식 문서가 말하는 것

| 항목 | WebView SDK | React Native SDK (Granite) | 출처 |
| --- | --- | --- | --- |
| 공식 추천 용도 | "기존 웹 서비스를 토스 앱에서 빠르게 실행할 수 있어요" (확인) | "네이티브 수준의 성능과 토스 앱 통합이 필요할 때 사용해요" (확인) | https://developers-apps-in-toss.toss.im/documentation/integration/getting-started |
| 공통 기반 | 둘 다 Granite를 "공통 런타임 레이어"로 쓴다 (확인) | 같음 | 같은 문서 |
| SDK 3.x | `@apps-in-toss/web-framework` 3.x (확인, sdk-3.x 문서) | **"React Native는 SDK 3.x를 지원하지 않아요. SDK 3.x 기반 WebView 미니앱으로 전환해야 해요."** "React Native 미니앱은 SDK 버전 업데이트만으로는 전환할 수 없어요." (확인, 2026-11-18 블로그만. sdk-3.x 문서에는 RN 문장이 없다 — 2026-11-24 재확인) | WebView: https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x · RN: https://toss.im/apps-in-toss/blog/update-26-11-18 |
| SDK 3.x 미만 신규 등록 | "2026년 10월 5일부터 SDK 3.x 미만 버전을 쓰는 미니앱은 콘솔에서 신규 등록이 제한돼요." 대상은 "WebView와 Unity 프로젝트를 운영하는 모든 파트너" (확인) | 위 문장의 대상에 React Native는 없다. 대신 11월 글이 RN 자체를 WebView로 전환 대상으로 적는다 (확인) | https://toss.im/apps-in-toss/blog/update-26-09-23 |
| SDK 2.x 종료 일정 | 2026-11-04 신규 기능 중단 → 2027-02-26 번들 업로드·기술 지원 종료 → 2027-06-30 서비스 종료 (확인) | 같은 일정이 RN 미니앱에도 적용되고, RN은 "기존 화면과 기능을 웹 환경에 맞게 다시 구현"해야 한다 (확인) | https://toss.im/apps-in-toss/blog/update-26-11-18 |
| 권한 선언 | `defineConfig({ permissions: [...] })`, `@apps-in-toss/web-framework/config` (확인) | `plugins: [appsInToss({ permissions })]`, `@apps-in-toss/framework/plugins` (확인) | https://developers-apps-in-toss.toss.im/documentation/common/permission.md |
| 카메라·앨범 | `openCamera`, `fetchAlbumItems` 모두 web-framework에서 제공. 예제 코드가 JS/React로 있다 (확인) | 같은 함수가 `@apps-in-toss/framework`에 있다. 앨범 예제에 `getPermission()`·`openPermissionDialog()` 호출이 추가로 있다 (확인) | https://developers-apps-in-toss.toss.im/documentation/common/permission/camera , https://developers-apps-in-toss.toss.im/documentation/common/permission/album |
| 네이티브 모듈 | 해당 없음. permission.md 원문은 "WebView 환경에서 일반적인 웹 API 사용은 제한하지 않아요" "대부분의 표준 Web API를 동일하게 사용할 수 있어요"까지다 (확인, 2026-11-24). 이를 "권한 선언 없이 쓸 수 있다"로 읽는 것은 **(추정)** — 문서에 그 표현은 없다. `iframe`은 쓸 수 없다. 단 "YouTube 영상 콘텐츠를 삽입하는 용도는 예외적으로 iframe 사용이 가능해요" (확인, 2026-11-24, getting-started) | "네이티브 모듈이 필요한 라이브러리는 앱인토스가 지원하는 범위 안에서만" (검색 요약만 확인) | permission.md, getting-started, RN 튜토리얼 |
| 로컬 테스트 | `npm run dev` 뒤 "로컬 브라우저에서 미니앱을 확인", "오른쪽 아래 `AIT` 버튼으로 다양한 환경으로 미리 테스트" (확인, 2026-11-24. 튜토리얼에 "AIT Devtools"라는 이름은 없고 `AIT` 버튼으로만 적혀 있다). 콘솔 QR로 토스 앱 테스트 (확인) | TDS는 로컬 브라우저에서 동작하지 않고 샌드박스 앱이 필요 (검색 요약만 확인) | https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/webview |

### 1.2 1인 개발 관점 비교 (추정)

| 기준 | WebView | React Native | 판단 |
| --- | --- | --- | --- |
| 수명 | SDK 3.x 공식 경로 | 2027-02-26 이후 수정 번들 업로드 불가 | WebView |
| 학습 비용 | 대표는 서버 개발자. 웹(React)은 자료가 가장 많고 브라우저에서 바로 디버깅 | RN 빌드 환경과 Granite 전용 네비게이션을 따로 배워야 함 | WebView |
| 글귀 카드 글꼴·종이색 | CSS `@font-face`, 서브셋 웹폰트 그대로 | 폰트 번들링 방식 별도 | WebView |
| B3 "손가락으로 끌어 문장 범위 고르기" | 터치 이벤트 + DOM 범위 선택을 직접 만든다. 성능은 OCR 결과 수백 단어 수준이라 충분 (추정) | 네이티브 제스처가 유리하지만 차이는 작다 | 차이 작음 |
| 카메라·앨범 결과 | `dataUri`(base64) 문자열. 큰 이미지면 메모리 부담 (추정, 3절) | 같은 반환형 | 같음 |
| 사이드 프로젝트 유지 | 저녁에 짧게 작업하기엔 빌드가 빠른 Vite가 유리 | 네이티브 빌드 대기 | WebView |

**추천: WebView.** 대표 결정(2026-11-23)과 같다. 바꿀 이유를 찾지 못했다.

### 1.3 WebView에서 못 하는 것 / 못 확인한 것

- 홈 화면 위젯: 없다 (R6 4절).
- 백그라운드 작업: WebView라 앱이 닫히면 끝난다. 알림은 서버 스케줄러가 보낸다 (서버 설계 7.2절).
- `iframe` 사용 불가. "iframe을 사용하면 앱인토스 기능이 정상 동작하지 않고, 내부 보안 심사에서도 반려돼요." 예외는 YouTube 영상 삽입 용도만 (확인, 2026-11-24, https://developers-apps-in-toss.toss.im/documentation/integration/getting-started ). 우리 앱에는 YouTube가 없으므로 해당 없음. 외부 임베드(책 소개 등)는 `openURL(url: string): Promise<any>`로 연다 — `url`은 "열고자 하는 외부 웹 주소 또는 딥링크 경로예요", import는 `@apps-in-toss/web-framework` (확인, 2026-11-25, https://developers-apps-in-toss.toss.im/documentation/common/screen/open-url ). 최소 토스 앱 버전과 `isSupported`는 문서에 없다 → **확인 못함** (8절 S1).
- 토스 앱 최소 버전은 함수마다 다르다. `fetchAlbumItems`는 5.261.0(확인), `TossAds` 5.241.0(확인), `openCamera`·`requestNotificationAgreement`·`appLogin`·`openURL`은 **확인 못함** (2026-11-25에 네 문서를 다시 열었으나 버전 문장이 없다, 8절 S1). 모두 `isSupported()`로 먼저 확인하고 안 되면 대안을 보인다 (2절 표).

## 2. 핵심 흐름 화면별 SDK 기능·권한

화면 이름은 시안 v0.1 기준. 권한은 `apps-in-toss.config.ts`의 `permissions`에 선언한다 (문서 본문은 `granite.config.ts`로 적혀 있으나 SDK 3.x 마이그레이션 문서가 `apps-in-toss.config.ts`로 이름을 바꾸라고 안내한다. 확인: sdk-3.x 문서. 권한 키 이름은 같다고 보되, 3.x 설정 파일에서 `permissions` 키가 그대로인지는 WebView 튜토리얼의 예시(`photos`/`read`, `microphone`/`access`)로 확인했다).

| 화면 | SDK 기능 | 선언 권한 | 사용자에게 묻는 시점 | 안 될 때 대안 | 출처 (2026-11-23) |
| --- | --- | --- | --- | --- | --- |
| 진입(모든 화면) | `User.createAnonymousKeyAuthCode()` → 서버가 anonKey 교환 (서버 설계 3절) | 없음 | 묻지 않음. 로그인·동의 없이 발급 (확인) | 실패하면 "잠시 후 다시" 화면. 로컬 전용 모드는 만들지 않는다 (추정: 데이터가 서버에만 있음) | https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user , https://developers-apps-in-toss.toss.im/api/en/user-key |
| D4 설정 "토스 로그인(준비 중)" | `appLogin()` → `{ authorizationCode, referrer }` → 서버가 `generate-token`(mTLS). 인가 코드 10분·1회, 액세스 토큰 1시간 (확인) | 없음 | 사용자가 누를 때. 첫 로그인 때 콘솔에 등록한 약관 화면 (확인) | **MVP에서는 버튼을 숨긴다.** 사업자 등록이 먼저 필요 (확인, README 창업자 조건). WebView import는 React 예제 원문 `import { appLogin } from '@apps-in-toss/web-framework';` (확인, 2026-11-25) | https://developers-apps-in-toss.toss.im/documentation/common/authentication/toss-login |
| B1 → 카메라 | `openCamera({ base64, maxWidth })` → `Promise<{ id, dataUri }>`. `maxWidth` 기본 1024 (확인). `openCamera.getPermission()` → `allowed`/`denied`/`notDetermined`, `openCamera.openPermissionDialog()` (확인). 거부 시 `OpenCameraPermissionError` (확인) | `{ name: 'camera', access: 'access' }` (확인) | B1에서 "사진" 선택 직후. 그 전에 우리 안내 문구 1줄 ("책 페이지를 찍어 글자를 읽어요. 사진은 저장하지 않아요") | `denied`면 "앨범에서 고르기"와 "직접 쓰기(B3m)"를 보인다. OS 설정 거부(`osPermissionDenied`)는 설정 안내 | https://developers-apps-in-toss.toss.im/documentation/common/permission/camera , https://developers-apps-in-toss.toss.im/documentation/common/permission.md |
| B1 → 앨범(스크린샷) | `fetchAlbumItems({ types: ['PHOTO'], maxCount: 1, maxWidth, base64 })` → `AlbumItemResponse[]` (`id`, `dataUri`, `type`). 취소 시 `[]` (확인). 에러 `NOT_ALLOWED`, `INVALID_REQUEST`, `INVALID_DATA`, `UNSUPPORTED_APP_VERSION`(토스 5.261.0 미만) (확인) | `{ name: 'photos', access: 'read' }` (확인. 문서 표는 `fetchAlbumPhotos` 기준이며 `fetchAlbumItems`도 같은 권한을 쓴다고 추정) | B1에서 "스크린샷" 선택 직후 | `UNSUPPORTED_APP_VERSION`이면 구버전 함수 `fetchAlbumPhotos`로 재시도 (확인: 문서가 두 함수를 모두 제공). 그래도 안 되면 B3m | https://developers-apps-in-toss.toss.im/documentation/common/permission/album |
| B2 글자 추출 | SDK 없음. `POST /api/captures` (서버 설계 5절) | 없음 | — | 실패·시간 초과(10초) → B3m 직접 쓰기 (시안 메모와 같음) | — |
| B3 문장 고르기 | SDK 없음. 글자 추출 결과를 문장 끝·줄바꿈·표시 구간 경계로 조각내 **조각 누르기**로 고른다(`lib/captureSegments.ts`, 자체 구현 — TDS에 없음). 끌어서 범위 정하기는 만들지 않는다 (디자이너 결정 `reading/design/decisions.md` D-E8, 2026-11-28) | 없음 | — | 표시 구간을 못 찾으면 모두 안 골라진 채 직접 고른다. OCR 오타는 "글자 고치기"(약한 버튼)로 B3m에 고른 글을 채워 바로 고친다(inputType은 PHOTO/SCREENSHOT 유지) | — |
| B4 책 붙이기 | SDK 없음. `GET /api/books?query=` | 없음 | — | 검색 실패 → 책 없이 저장 (시안 메모) | — |
| A4·A5 알림 동의 | `requestNotificationAgreement({ options: { templateCode }, onEvent, onError })` → cleanup 함수 반환, 결과 `newAgreement`/`alreadyAgreed`/`agreementRejected` (확인). `Notification.requestAgreement.isSupported()`로 먼저 확인 (확인). 템플릿 코드는 `{appName}-`로 시작 (확인) | 없음 (권한이 아니라 콘솔 템플릿·동의문) | A4에서 "받을게요"를 누른 직후. 그 전에 동의문 요지("정한 시각에 내 글귀 1개")를 우리 화면에 먼저 보인다 | `agreementRejected`·`TERMS_DISAGREED_MEMBER`("사용자가 동의를 거부한 경우") → D1 홈의 찜하기 안내 (R6 7절). `UNSUPPORTED_APP_VERSION`("실행 중인 토스앱 버전이 이 기능을 지원하지 않으면 호출 즉시 발생") → `error.message`를 그대로 보여 주고 알림 없이 진행. `NOTIFICATION_AGREEMENT_FAILED`("기능성 푸시 템플릿 코드가 잘못된 경우 발생", "템플릿 코드는 `{appName}-` 으로 시작해야 해요") → 개발 오류이므로 사용자에게는 "잠시 후 다시"만 보이고 로그로 남긴다 (에러 코드 3개 모두 확인, 2026-11-24). "문구 검수 승인을 받아야 해요. 승인 전에는 테스트 메시지도 발송할 수 없어요" (확인, 2026-11-24) → 개발 초기에 콘솔 신청 | https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message |
| C1 오늘의 문장 (알림 딥링크) | 푸시 "이동할 화면 주소"에 커스텀 파라미터 (확인, 콘솔 가이드). 딥링크 스킴 `intoss://{appName}/경로?쿼리` (확인) | 없음 | — | 파라미터가 없거나 문장이 없으면 D1 홈 | https://developers-apps-in-toss.toss.im/guide/marketing/smart-message , https://developers-apps-in-toss.toss.im/documentation/common/growth/share/miniapp-share-link |
| 공유 (MVP 밖, 나중) | `getTossShareLink(url, ogImageUrl?)` → `share({ message })` (확인, R6 4절) | 없음 | 사용자가 공유를 누를 때 | 토스 미설치 수신자는 스토어로 이동 (확인) | 위 공유 링크 문서 |
| C4 오늘 끝 — 배너 광고 | `TossAds.initialize({ onInitialized, onInitializationFailed })` 1회 → `TossAds.attachBanner(adGroupId, target, { theme: 'auto', variant, callbacks })` → `banner.destroy()` (확인). 토스 5.241.0 이상 (확인). `TossAds.initialize.isSupported()` (확인) | 없음. 광고 그룹 ID는 콘솔에서 발급 (확인). 사업자 등록 없이 광고 ID 발급 가능, 누적 예상 수익 5천 원 도달 시 5영업일 안 등록 (확인, README) | — | `onNoFill`("표시할 광고가 없을 때")·`onAdFailedToRender`("광고 렌더링에 실패했을 때") → 광고 영역을 접는다(빈 칸을 남기지 않음) (확인, 2026-11-24). **전면 동영상 광고는 넣지 않는다** (사실: 기획 7절 "전면 동영상 광고는 넣지 않는다"). **보상형 광고도 넣지 않는다**는 기획에 없는 프론트의 **(추정)** 판단 — 곱씹기 흐름을 끊지 않으려는 이유이며 대표가 바꿀 수 있다. GoogleAdMob 문서에 있는 함수는 `GoogleAdMob.loadAppsInTossAdMob`와 그 `isSupported`뿐이고, `showAppsInTossAdMob`·전면·보상형이라는 말은 없다 → **확인 못함** (2026-11-24) | https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/tossads , https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/googleadmob.loadappsintossadmob |
| 모든 화면 — 뒤로가기 | `graniteEvent.addEventListener('backEvent', { onEvent, onError })` → 구독 해제 함수 (확인). 등록하면 기본 뒤로가기가 막히므로 B3·C2처럼 입력 중인 화면에서만 켠다 | 없음 | — | 리스너 해제를 잊으면 뒤로가기가 먹통이 된다 → `useEffect` cleanup 필수 | https://developers-apps-in-toss.toss.im/documentation/common/screen/event |

### 2.1 권한 설정 파일 (설계)

```ts
// apps-in-toss.config.ts  (실제 키 이름은 개발 시작 때 `npx ait init` 결과로 다시 확인)
import { defineConfig } from '@apps-in-toss/web-framework/config';

export default defineConfig({
  appName: '<콘솔에 등록한 이름>',   // 딥링크 intoss://{appName} 의 키 (확인)
  permissions: [
    { name: 'camera', access: 'access' },  // B1 사진
    { name: 'photos', access: 'read' },    // B1 스크린샷
  ],
  webView: {},                             // 속성 6개 (확인, 2026-11-25, integration/props → 8절 S6). iOS 스와이프 뒤로가기는 allowsBackForwardNavigationGestures(기본 true)
  webBundleDir: 'dist',
});
```

- `permissions`는 "앱을 검토할 때 쓰여요" (확인) → 쓰지 않는 권한(`contacts`, `geolocation`, `clipboard`)은 넣지 않는다.
- `brand` 블록은 3.x에서 삭제 대상 (확인, sdk-3.x). 앱 이름·아이콘은 콘솔에서 관리한다고 추정.

## 3. 글자 추출을 어디서 하나 — 프론트 제약

서버 설계 6절은 OCR + OpenCV 표시 감지(형광펜 색 영역, 밑줄 가로선)를 서버에서 한다. 프론트 관점에서 검토한 결과도 **서버**다.

| 기준 | 기기(WebView 안 JS) | 서버 | 판단 |
| --- | --- | --- | --- |
| 한국어 OCR 품질 | 브라우저용 OCR(Tesseract.js 등, 비공식·미검증)은 한국어 세로·혼합 조판과 종이책 사진에서 품질 보장이 없다 (추정) | CLOVA·Google Vision은 단어 좌표를 준다 (서버 설계 6.3절) | 서버 |
| 밑줄·형광펜 감지 | OpenCV를 WASM으로 올리면 수 MB 다운로드. 미니앱 첫 진입이 느려진다 (추정) | 서버 안 OpenCV (서버 설계 6.4절) | 서버 |
| 입력 이미지 | SDK가 주는 것은 `dataUri`(base64) 문자열 하나다. 파일 경로가 아니라 **메모리 안 문자열**이다 (확인) | 프론트는 base64를 디코드해 `multipart/form-data`로 올린다. 크기는 `maxWidth`로 조절 | 공통 |
| 네트워크 | 오프라인에서도 가능 | 오프라인이면 B3m 직접 쓰기 | 서버 (MVP는 온라인 전제) |
| 비용 | 0원 | 장당 $0.0015(Google 기준, 서버 설계) | 서버라도 작다 |
| 원본 보존 | 기기에만 있음 | **서버는 저장하지 않는다** (서버 설계 2절). 프론트도 업로드 후 메모리에서 버린다 | 공통 |

**프론트가 지켜야 할 제약**

1. `openCamera`·`fetchAlbumItems`의 `maxWidth`를 **2000**으로 준다. 서버 전처리가 장축 2,000px로 맞추므로(서버 설계 6.1절) 그 이상은 전송량만 늘린다. `maxWidth`가 "최대 가로"만 제한하는지 장축인지는 문서에 없다 → **확인 못함**, 개발 때 실측.
2. base64 → `Blob` 변환은 `fetch(dataUri).then(r => r.blob())` 한 줄로 한다 (표준 Web API, 추정). 2,000px JPEG는 보통 1MB 안쪽이라 서버 상한 10MB 안에 든다 (추정).
3. 브리지로 넘어오는 base64 문자열의 크기 상한은 **확인 못함**. 큰 이미지에서 실패하면 `maxWidth`를 1600으로 낮춰 재시도한다.
4. B2는 동기 호출 1회(제한 10초). 진행 표시는 TDS `Loader`/`Skeleton`을 쓴다. 10초를 넘기면 "직접 쓰기"를 바로 보인다.
5. 이미지와 OCR 전체 글은 **React 상태에만 두고** `localStorage`·IndexedDB에 쓰지 않는다 (저작권·개인정보, 서버 설계 9절과 같은 원칙).
6. 2단계 대안(비전 LLM, 서버 설계 6.2절)이 들어가도 프론트 계약(`POST /api/captures` 응답: 전체 글 + 구간 후보)은 바뀌지 않게 서버와 맞춘다.

## 4. TDS Mobile 사용 가능 여부

| 질문 | 답 | 출처 |
| --- | --- | --- |
| WebView 미니앱에서 쓸 수 있나 | **있다.** 공식 WebView 튜토리얼이 `npm install @toss/tds-mobile @toss/tds-mobile-ait @emotion/react@^11 react@^18 react-dom@^18`을 안내한다 (확인) | https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/webview |
| 버전 | SDK 3.x 문서: "TDS를 사용하는 경우" `@toss/tds-mobile@2.4.1 @toss/tds-mobile-ait@2.4.1`로 고정 (확인) | https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x |
| 초기 설정 | 루트를 `TDSMobileAITProvider`(`@toss/tds-mobile-ait`)로 감싼다. 컴포넌트는 `@toss/tds-mobile`에서 import (확인) | https://tossmini-docs.toss.im/tds-mobile/start/ |
| React 버전 | 튜토리얼·TDS 시작 페이지 모두 `react@^18`. React 19 호환은 **확인 못함** → 18로 간다 | 위 두 문서 |
| 있는 컴포넌트 (우리 화면에 쓸 것) | Button, BottomCTA(Single/Double/Fixed), TextField/TextArea, Switch, BottomSheet, Dialog(Alert/Confirm), Toast, ListRow, Loader, Skeleton, Result, Top, Agreement, Badge, Tab (확인, 문서 목차) | https://tossmini-docs.toss.im/tds-mobile/ |
| 없는 것 (직접 만든다) | **Chip**(시안 A4 시각 선택, B4 최근 책) — 목차에 없음 (확인). 글귀 카드(명조·종이색), B3 조각 누르기(드래그 범위 선택은 만들지 않음 — 8.3 J3 닫힘), C3·D2 타임라인 | 같은 문서 |
| 다크 모드 | 시안은 `prefers-color-scheme`로 다크를 지원한다. TDS의 다크 모드 지원 방식은 **확인 못함** | — |
| 라이선스·사용 범위 | 앱인토스 밖에서 써도 되는지, 글꼴 포함 여부는 **확인 못함**. 우리는 앱인토스 안에서만 쓰므로 영향 없음 | — |
| 로컬 브라우저 동작 | WebView용 TDS가 `AIT` 버튼이 있는 로컬 브라우저 환경에서 그대로 보이는지 **확인 못함** (RN용 TDS는 샌드박스 앱 필요라는 안내만 봄, 검색 요약만 확인) | — |

**디자이너 시안과 어긋나는 곳**

- 시안의 칩(A4 시각 선택, B4 최근 책 목록)은 TDS에 없다. TDS `Button` 변형이나 `SegmentedControl`로 바꾸거나 칩을 직접 만든다 → 디자이너와 정한다.
- 시안의 버튼 높이 54px·모서리 14px 등 숫자는 TDS 기본값을 따르고 시안을 TDS에 맞춘다 (코드 규칙: TDS에 있는 것은 직접 만들지 않는다).
- 글귀 카드의 명조 글꼴(시안: Gowun Batang)은 TDS 밖이므로 서브셋 웹폰트로 직접 넣는다. 라이선스 확인은 디자이너 문서가 담당.

## 5. 프로젝트 구조 (설계)

```
reading-app/
  apps-in-toss.config.ts        # appName, permissions, webView, webBundleDir
  src/
    app/        Providers(TDSMobileAITProvider, QueryClientProvider), Router
    sdk/        web-framework 함수를 감싼 어댑터 (isSupported 확인 + 에러 → 사용자 문구 변환)
                camera.ts, album.ts, notification.ts, session.ts, ads.ts, backEvent.ts
    api/        TanStack Query 훅. 서버 설계 5절의 경로와 1:1
    screens/    A1~A5, B1~B5(B3m), C1~C4, D1~D4
    components/ QuoteCard(명조·종이색), Timeline(C3·D2), Chip  (B3 조각 누르기는 screens/CaptureSelectScreen + lib/captureSegments)
    fonts/      명조 서브셋 woff2
```

- **화면 이동**: 공식 운영 가이드 원문은 "라우터 경로를 피처 주소와 매핑해요" · 예시 `<Route path="/search" element={<SearchPage />} />` · "피처 주소를 `intoss://{appName}/search`로 입력하면 해당 페이지로 이동할 수 있어요"까지다 (확인, 2026-11-25, https://developers-apps-in-toss.toss.im/guide/operation/function ). **React Router라는 이름은 문서에 없다** — 예시 문법이 React Router v6 형식이라는 판단으로 **React Router**를 쓴다 (추정, 8절 S5). D-I5에서 딥링크가 라우트로 들어오는지 토스 앱에서 확인한다. 딥링크 `intoss://{appName}/today?quoteId=…`를 라우트 `/today`에 매핑한다. 뒤로가기는 `backEvent`(2절 표)로 입력 중 화면만 보호한다.
- **서버 상태**: TanStack Query. `GET /api/home`, `/api/today`는 열 때마다 새로 받는다 (돌아온 문장은 하루 단위로 바뀜).
- **환경 변수**: `VITE_API_BASE_URL`, `VITE_AD_GROUP_ID`, `VITE_NOTIFICATION_TEMPLATE_CODE`. 코드에 값을 넣지 않는다.
- **빌드·배포**: `npx ait init` → `npm run dev`(브라우저 오른쪽 아래 `AIT` 버튼으로 환경 테스트) → `npm run build`(`vite build && ait build`) → 콘솔 업로드 → 토스 앱 테스트 → 출시 신청 (확인, WebView 튜토리얼·sdk-3.x). 콘솔 조작은 대표가 한다.
- **SDK 어댑터 원칙**: 모든 SDK 호출은 `src/sdk/`를 통해서만 한다. 각 함수는 (1) `isSupported()` 확인 (2) 호출 (3) 에러 코드를 사용자 문구와 대안 행동으로 바꾼다. 화면 코드는 SDK 패키지를 직접 import하지 않는다 → 앱인토스 밖(브라우저 테스트)에서는 가짜 구현으로 바꿔 끼운다.

## 6. 테스트

- 단위: Vitest + React Testing Library. `src/sdk/`는 가짜 구현으로 바꿔 화면 로직을 검사한다.
- 기기: 콘솔 QR → 토스 앱 (`intoss-private://{appName}`, 확인). 카메라·앨범·알림 동의·광고는 토스 앱 안에서만 동작하므로 기기 테스트 목록을 따로 둔다. "토스앱 웹뷰 환경이 아닌 곳에서 호출하면 호출 시점에 에러가 발생해요"는 **GoogleAdMob 문서**(loadAppsInTossAdMob)의 문장이다 (확인, 2026-11-24). 우리가 쓰는 **TossAds 배너 문서에는 같은 문장이 없다** — TossAds는 `onInitializationFailed`·`onAdFailedToRender` 콜백으로 에러를 전달한다고만 적혀 있다 (확인, 2026-11-24). 브라우저에서 TossAds가 어떻게 실패하는지는 **확인 못함**, 개발 때 실측.
- SDK 3.x는 2.x로 롤백 불가 (확인) — 신규 앱이라 해당 없음.

## 7. 나중 (MVP 밖)

- 공유 카드: `getTossShareLink` + `share` (2절 표). 저작권 범위는 D-R4.
- 토스 로그인: 사업자 등록 뒤. `appLogin` → 서버 `generate-token`. 기존 anonKey 사용자와 합치는 흐름은 서버 설계 3절.
- 전면 동영상 광고: 넣지 않는다 (기획 7절). 보상형 광고: 프론트의 (추정) 판단으로 제외. 대표가 넣기로 하면 SDK 함수부터 다시 확인해야 한다 (`showAppsInTossAdMob`은 확인 못함, 2절 표).
- 기기 안 OCR: 오프라인 요구가 생기면 재검토.

## 8. 확인 못함 · 추정 · 대표 결정 후보 (종합 표, D-E1b 2026-11-25)

이 문서 본문의 **확인 못함**·**(추정)**·**(검색 요약만 확인)** 항목을 빠짐없이 모았다. "재확인" 열은 D-E1b(2026-11-25)에서 공식 문서를 다시 열어 본 결과다. 열지 않은 것은 "재확인 안 함"으로 적었다. **구현(D-I5)에서 실측할 것은 `src/sdk/` 어댑터의 가짜 구현을 바꿔 끼우는 자리에서 확인한다.**

상태 표기: **해소** 원문으로 확인해 본문을 고쳤다 · **유지** 여전히 확인 못함 또는 추정 · **대표 결정 후보** 대표가 정할 일이지만 inbox에는 올리지 않는다(구현 전까지 기본값으로 진행) · **해당 없음** 결정에 영향 없음

### 8.1 앱인토스 SDK

| # | 항목 | 본문 위치 | 재확인 결과 (2026-11-25) | 상태 | 확인 방법 |
| --- | --- | --- | --- | --- | --- |
| S1 | `openCamera`·`requestNotificationAgreement`·`appLogin`·`openURL`의 최소 토스 앱 버전 | 1.3, 2절 | 네 문서 모두 "5.xxx.0 이상" 문장이 없다. smart-message는 `UNSUPPORTED_APP_VERSION` 에러만 설명하고 `Notification.requestAgreement.isSupported()`를 권한다 ( https://developers-apps-in-toss.toss.im/documentation/common/permission/camera , https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message , https://developers-apps-in-toss.toss.im/documentation/common/authentication/toss-login , https://developers-apps-in-toss.toss.im/documentation/common/screen/open-url ) | 유지 | 구현 때 `isSupported()`로 분기하고 토스 앱 구버전 기기에서 실측. 버전 수치가 필요하면 개발자센터 문의 |
| S2 | `openURL` 함수 세부 | 1.3 | `function openURL(url: string): Promise<any>` · `url`은 "열고자 하는 외부 웹 주소 또는 딥링크 경로예요" · import `'@apps-in-toss/web-framework'` · 최소 버전·`isSupported` 언급 없음 ( https://developers-apps-in-toss.toss.im/documentation/common/screen/open-url ) | 해소 (최소 버전은 S1) | — |
| S3 | `maxWidth`가 가로 폭인지 장축인지 | 3절 제약 1 | camera: "이미지의 최대 너비를 나타내는 숫자 값이에요. 기본값은 `1024`예요" · album(`fetchAlbumItems`): "이미지의 최대 폭이에요. 단위는 픽셀이에요". 세로 사진에서 어느 축인지 언급 없음 ( 위 camera URL, https://developers-apps-in-toss.toss.im/documentation/common/permission/album ) | 유지 | 토스 앱에서 세로 사진으로 실측(결과 이미지 크기 로그). 장축이 아니면 세로 사진의 세로가 2,000px를 넘을 수 있어 서버 전처리(장축 2,000px)와 맞춰 `maxWidth`를 낮춘다 |
| S4 | 브리지로 넘어오는 base64 문자열 크기 상한, 큰 이미지 메모리 부담 | 1.2, 3절 제약 3 | 재확인 안 함 (문서에 상한 수치가 없다는 것은 2026-11-23 확인) | 유지 | 토스 앱에서 `maxWidth` 2000·1600·1024로 실측. 실패하면 1600으로 재시도(3절 3) |
| S5 | WebView 라우팅 안내 원문 (검색 요약만 봤던 것) | 5절 | 원문 열람: "라우터 경로를 피처 주소와 매핑해요" · 예시 `<Route path="/search" element={<SearchPage />} />` · "피처 주소를 `intoss://{appName}/search`로 입력하면 해당 페이지로 이동할 수 있어요". **React Router라는 이름은 없다**. "웹 라우터 규칙을 그대로 따른다"는 문장도 없다 ( https://developers-apps-in-toss.toss.im/guide/operation/function ) | 해소 (원문) · React Router 채택은 **(추정)** — 예시 문법이 React Router v6 형식이라는 판단 | D-I5 시작 때 React Router를 넣고 `intoss://{appName}/today?quoteId=`가 `/today` 라우트로 들어오는지 토스 앱 QR 테스트로 확인 |
| S6 | `webView` 설정 속성 목록 (`integration/props`) | 2.1 | 원문 열람: 속성 6개 — `allowsInlineMediaPlayback`(iOS, 기본 false), `bounces`(iOS, 기본 true), `pullToRefreshEnabled`(iOS, 기본 false, SDK 3.0.4부터), `overScrollMode`(Android, 기본 'always'), `mediaPlaybackRequiresUserAction`(iOS·Android, 기본 true), `allowsBackForwardNavigationGestures`(iOS, 기본 true, "좌우 스와이프 제스처로 뒤로 가기 또는 앞으로 가기 탐색을 허용할지 설정해요"). 2.x `webViewProps` → 3.x `webView`로 이름만 바뀌고 하위 옵션은 같다. 확대·축소 금지는 viewport meta로 ( https://developers-apps-in-toss.toss.im/documentation/integration/props ) | 해소 | — . 입력 중 화면(B3·C2)에서 iOS 스와이프 뒤로가기를 막으려면 `allowsBackForwardNavigationGestures: false`가 후보. 전체 앱에 걸리는 설정이므로 D-I5에서 `backEvent`와 함께 정한다 |
| S7 | 3.x 설정 파일(`apps-in-toss.config.ts`)의 `permissions` 형식 | 2.1 | **해소 (D-I5a, 2026-11-25)**: `@apps-in-toss/web-framework@3.11.0`의 `dist/config.d.ts`에서 `permissions`는 객체 배열이고 허용 값은 `clipboard`(read/write)·`geolocation`(access)·`contacts`(read/write)·`photos`(read/write)·`camera`(access)·`microphone`(access)로 타입이 고정돼 있다. `webBundleDir?`, `webView?`(속성 6개, S6과 같음), `navigationBar?`(withBackButton·withHomeButton·withTitle·transparentBackground·theme·initialAccessoryButton)도 있다. `brand`는 `@deprecated` | **해소** | — |
| S8 | `fetchAlbumItems`의 권한이 `photos`/`read`인지 | 2절 표 | album 문서: "`fetchAlbumItems`를 사용하기 전에 앨범 권한을 설정해야 해요" — 권한 이름은 적지 않음. permission.md 표는 `photos`·`read`를 `fetchAlbumPhotos` 기준으로 적는다. 같은 권한이라는 판단은 **(추정)** 유지 ( 위 album·permission.md URL ) | 유지 (추정) | 설정 파일에 `photos`/`read`만 선언하고 토스 앱에서 `fetchAlbumItems`가 `NOT_ALLOWED` 없이 동작하는지 실측 |
| S9 | `appLogin`의 WebView import 경로 | 2절 표 | React 예제 원문: `import { appLogin } from '@apps-in-toss/web-framework';` ( https://developers-apps-in-toss.toss.im/documentation/common/authentication/toss-login ) | 해소 | — (MVP에서는 버튼을 숨기므로 구현 없음) |
| S10 | `brand` 삭제 뒤 앱 이름·아이콘을 어디서 관리하나 | 2.1 | sdk-3.x 문서는 "`brand` 설정 블록을 삭제해 주세요"만 있고 관리 위치 문장은 없다 ( https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x ) | 유지 (추정: 콘솔) | 콘솔 미니앱 정보 화면에서 대표가 확인 |
| S11 | `showAppsInTossAdMob` 존재 여부, 전면·보상형 광고 SDK | 2절 표, 7절 | 재확인 안 함 (2026-11-24에 GoogleAdMob 문서에 `loadAppsInTossAdMob`만 있음을 확인) | 유지 | 개발자센터 SDK 목차의 ads 하위 문서 전부 열람( https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/tossads 형제 페이지), 설치 뒤 `@apps-in-toss/web-framework` 타입 정의에서 함수 이름 검색. 전면·보상형은 MVP 밖이므로 대표가 넣기로 할 때만 |
| S12 | TossAds 배너를 토스 앱 밖 브라우저에서 호출했을 때의 동작 | 6절 | 재확인 안 함 (2026-11-24 확인: TossAds 문서에는 "웹뷰 환경이 아닌 곳" 문장이 없고 콜백으로만 에러 전달) | 유지 | `web-npm.sh run dev` 뒤 Mac 브라우저에서 `TossAds.initialize` 호출 결과 실측. `src/sdk/ads.ts`는 브라우저에서 가짜 구현으로 바꿔 끼우므로 결과와 무관하게 동작해야 한다 |
| S13 | RN "네이티브 모듈은 지원 범위 안에서만", RN용 TDS는 샌드박스 앱 필요 (검색 요약만) | 1.1 표 | 재확인 안 함 | 해당 없음 (WebView로 결정, RN은 쓰지 않음) | 필요해지면 RN 튜토리얼 https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/react-native |
| S14 | "RN은 SDK 3.x를 지원하지 않는다"의 근거가 블로그 글 1건 | 0절, 1.1 표 | 재확인 안 함 (2026-11-24 확인: sdk-3.x 문서에 RN 문장 없음) | 유지 (단일 출처) | 개발자센터 RN 문서·후속 블로그에 같은 문장이 실리는지 확인( https://toss.im/apps-in-toss/blog ). WebView 결정 자체는 이 근거 없이도 바뀌지 않는다 |
| S15 | "일반 Web API는 권한 선언 없이 쓸 수 있다" | 1.1 표 | 원문 재확인: "WebView 환경에서 일반적인 웹 API 사용은 제한하지 않아요", "브라우저에서 사용할 수 있는 대부분의 표준 Web API를 동일하게 사용할 수 있어요". "권한 선언 없이"라는 표현은 없다 ( https://developers-apps-in-toss.toss.im/documentation/common/permission.md ) | 유지 (추정) | 우리가 쓰는 Web API는 `fetch`·`Blob`·`prefers-color-scheme`·터치 이벤트뿐. 토스 앱에서 B2 업로드가 되면 해소 |
| S16 | `openCamera`의 `base64: true` 반환이 `data:` 접두사 없는 순수 base64일 수 있다 (D-E1b 비평 인계) | 1.2, 3절 | 문서만으로 접두사 유무를 단정하지 못함 (추정: 순수 base64일 수 있음). **D-I5a**: `reading/web/src/sdk/camera.ts`의 `normalizeImageData`가 접두사 유무를 둘 다 처리하고 테스트 7건(접두사 있음·없음·Blob 동일성·maxWidth 기본값·denied·unavailable·failed)이 통과했다. SDK 타입 정의의 `ImageResponse.dataUri`는 `string`일 뿐 형식 설명이 없다 | 유지 (추정, 어댑터로 흡수) | 토스 앱 실측으로 확정 |
| S17 | **최상위 `openCamera`·`fetchAlbumPhotos` 등이 3.11.0에서 `@deprecated`** (D-I5a에서 발견) | 2절 표 | `dist/index.d.ts`: "`@deprecated` 이 함수는 더 이상 사용되지 않아요. `Device.openCamera`를 사용해주세요". 같은 식으로 `Device.getPhotos`, `Device.getAlbumItems`(`@since Toss 5.261.0`, `isSupported()` 있음), `Device.getLocation`, `Environment.*` 네임스페이스로 옮겨 가는 중. 공식 문서(permission/camera)는 아직 최상위 `openCamera` 예시다 | 유지 (타입 정의와 문서가 어긋남) | 어댑터는 `Device.openCamera`를 쓴다. 문서가 갱신되는지 D-I5b 때 다시 본다. `Device.openCamera`에 `isSupported`가 있는지는 타입에 없어 런타임에 `typeof fn.isSupported === 'function'`으로 확인 |

### 8.2 TDS Mobile

| # | 항목 | 본문 위치 | 재확인 결과 (2026-11-25) | 상태 | 확인 방법 |
| --- | --- | --- | --- | --- | --- |
| T1 | **칩(Chip) 컴포넌트 제공 여부** — 시안 A4 시각 선택, B4 최근 책 | 4절 | 컴포넌트 목차에 **Chip·Tag 없음**. 대신 **Segmented Control**, **Badge**, **Button**, **Text Button**이 있다 ( https://tossmini-docs.toss.im/tds-mobile/ ) | **대표 결정 후보** | 선택지: (가) 칩을 직접 만든다(`components/Chip`, 코드 규칙 "TDS에 없는 것만 만든다"에 부합) (나) A4 시각 선택은 Segmented Control, B4 최근 책은 ListRow로 바꾼다. 프론트 추천은 (가) — 시안 v0.1을 그대로 살린다. 디자이너와 함께 정하고 D-I5 구현 전까지는 (가)로 진행. inbox에는 올리지 않는다 |
| T2 | 다크 모드 지원 방식 | 4절 | 시작 페이지·컴포넌트 목차·Colors 페이지 모두 다크 모드·테마·`colorPreference` 문장이 없다 ( https://tossmini-docs.toss.im/tds-mobile/start/ , https://tossmini-docs.toss.im/tds-mobile/foundation/colors/ ). **D-I5a 타입 정의 확인**: `TDSMobileProvider`의 `userAgent: UserAgentVariables`에 `colorPreference?: 'light' \| 'dark'`가 있고, `TDSMobileAITProvider`는 `userAgent?: string`(토스 앱 UA)에서 이 값을 끌어낸다(추정). 즉 TDS 다크 모드는 CSS가 아니라 **토스 앱 UA**로 정해진다 | 일부 해소 (경로 확인) · 실측 유지 | 토스 앱 다크 모드에서 실측. 글귀 카드(`components/QuoteCard`)는 `prefers-color-scheme`로 따르는데, 토스 앱 WebView가 이 미디어 쿼리를 UA의 colorPreference와 같게 주는지 **확인 못함** |
| T3 | `AIT` 버튼 로컬 브라우저에서 TDS가 보이는지 | 4절 | 시작 페이지에 로컬 브라우저·샌드박스 문장 없음 ( https://tossmini-docs.toss.im/tds-mobile/start/ ). **D-I5a**: jsdom(Vitest)에서는 `TDSMobileAITProvider`가 렌더된다. 단 `window.matchMedia`가 없으면 마운트 중 TDS가 예외를 내므로 `src/test/setup.ts`에 가짜를 넣었고, SDK의 `getSafeAreaInsets`가 토스 앱 밖이라 "SafeAreaInsets를 가져오는 중 에러" 로그를 남기지만 화면은 그려진다 | 일부 해소 (jsdom) · 브라우저는 유지 | `web-npm.sh run dev`는 컨테이너 포트를 Mac에 열어야 해서 하네스에서 못 했다. 대표가 로컬에서 확인 |
| T4 | React 19 호환 | 4절 | **해소 (D-I5a)**: `@toss/tds-mobile@2.4.1`·`@toss/tds-mobile-ait@2.4.1` peerDependencies는 `react: ^16.8.3 \|\| ^17 \|\| ^18`, `@emotion/react: ^11`. **React 19는 범위 밖** → React 18.3으로 고정. 이 때문에 React Router도 v8(React ≥19.2.7 요구)이 아니라 **v7**(`react >=18`)을 쓴다 | 해소 → React 18 | — |
| T5 | 라이선스·앱인토스 밖 사용 범위, 글꼴 포함 여부 | 4절 | 시작 페이지에 라이선스 문장 없음 ( 같은 URL ) | 해당 없음 (앱인토스 안에서만 쓴다) | `web-npm.sh view @toss/tds-mobile@2.4.1 license` 와 설치된 패키지의 LICENSE 파일 |
| T6 | **TDS `TextArea`·`TextField`가 jsdom(Vitest)에서 렌더되지 않음** (D-I5b 2026-11-25 발견) | 4절, 11절 | `<TextArea />`·`<TextField />`를 Providers 안에 단독 렌더해도 "Element type is invalid … got: undefined"가 TDS 번들 안(`EmotionCssPropInternal`)에서 난다. Button·ListRow·Badge·FixedBottomCTA·TextButton·Loader·Text는 정상 | 유지 (TDS 내부 문제로 추정) | C2 입력칸은 시안 textarea 모양의 `components/ThoughtInput`으로 대체. Mac 브라우저(`run dev`)·토스 앱에서 TDS TextArea가 그려지는지 실측 후, 되면 ThoughtInput을 TDS로 되돌리고 테스트만 가짜로 바꾼다 |

### 8.3 프론트의 설계 판단 (추정)

공식 문서로 확인할 성질이 아니라 구현·실측 또는 디자이너·대표와 정할 것이다.

| # | 항목 | 본문 위치 | 상태 | 확인 방법 |
| --- | --- | --- | --- | --- |
| J1 | 보상형 광고 제외 — 기획 7절은 전면 동영상 광고만 제외한다 | 2절 표, 7절 | **대표 결정 후보** (기본값: 넣지 않음) | 대표가 넣기로 하면 S11부터 다시 확인 |
| J2 | anonKey 발급 실패 시 로컬 전용 모드를 만들지 않는다 | 2절 표 | 유지 (데이터가 서버에만 있음) | 서버 설계 3절과 일치. 바꾸려면 서버 개발자와 함께 |
| J3 | B3 드래그 범위 선택에 문장 단위 탭 선택을 함께 둔다 | 2절 표 | **닫힘 (2026-11-29, D-I33)** — 드래그는 만들지 않고 조각 누르기만 둔다. 디자이너가 시안 B3를 조각 누르기에 맞게 고쳤다(`reading/design/decisions.md` D-E8) | 조각 버튼 터치 영역(세로 34px, 44px 미달 가능)은 `device-check.md` 3절 항목으로 실기기 확인 |
| J4 | 기기 OCR(Tesseract.js 등) 한국어 품질 부족, OpenCV WASM 수 MB | 3절 표 | 해당 없음 (서버 OCR로 결정, 서버 설계 6절) | 오프라인 요구가 생길 때 재검토 |
| J5 | base64→`Blob`은 `fetch(dataUri).then(r => r.blob())`, 2,000px JPEG는 1MB 안쪽 | 3절 제약 2 | 유지 | D-I5에서 토스 앱 실측(업로드 크기 로그). 서버 상한 10MB |
| J6 | 1.2절 "1인 개발 관점 비교" 표 전체 | 1.2 | 유지 (판단) | 재확인 대상 아님. 대표 결정(WebView)과 같다 |

### 8.4 대표 결정 후보 (inbox에 올리지 않음)

| # | 항목 | 재확인 결과 (2026-11-25) | 기본값 (결정 전 진행) |
| --- | --- | --- | --- |
| D1 | **칩(A4·B4)을 직접 만들지, TDS Segmented Control·ListRow로 바꿀지** (= T1) | TDS 목차에 Chip 없음 | 직접 만든다 (`components/Chip`). 디자이너와 함께 |
| D2 | **앱 이름 `appName`** — 콘솔 등록 이름이자 딥링크 `intoss://{appName}` 키, 알림 템플릿 코드 접두어 `{appName}-` | sdk-3.x 예시는 `appName: 'my-app'`일 뿐 이름 변경 가능 여부 설명이 없다 ( https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x ). 바꾸기 어렵다고 보는 것은 **(추정)** | 환경 변수가 아니라 설정 파일 값이므로 D-I5에서는 임시 이름을 쓰고, 콘솔 등록 때 대표가 정한 이름으로 바꾼다. 콘솔에서 변경 가능 여부는 대표가 콘솔에서 확인 |
| D3 | 보상형 광고 (= J1) | — | 넣지 않는다 |
| D4 | (해소) 개발 단계 Node·npm 설치, 허용 목록 | 2026-11-23 대표 결정: Mac에 설치하지 않고 컨테이너(`harness/bin/web-npm.sh`)로 돈다 | — |

## 10. 구현 첫 조각(D-I5a, 2026-11-25)에서 설계와 달라진 점

코드는 `reading/web/`. 검증: `web-npm.sh run build`(tsc -b → vite build → ait build) 통과, `web-npm.sh test` 13개 통과, `run lint`·`format:check` 통과.

| 항목 | 설계(본문) | 구현 | 이유 |
| --- | --- | --- | --- |
| 카메라 SDK 함수 | `openCamera` (2절 표) | `Device.openCamera` | 3.11.0 타입 정의가 최상위 함수를 `@deprecated`로 표시 (8절 S17). 공식 문서는 아직 갱신 전 |
| React 버전 | 18 (T4 확인 전) | **18.3 고정** | TDS 2.4.1 peer가 `^18`까지 (T4 해소) |
| 라우터 | React Router (추정) | **react-router v7** (`^7.18.7`) | v8은 React ≥19.2.7 요구 → React 18과 맞지 않음 |
| 스캐폴드 | `create vite@<버전> . -- --template react-ts` | create-vite 9.3.4로 만든 뒤 **TypeScript 7.0(Go 포트)·oxlint를 걷어내고 TypeScript 5.9.3 + ESLint 9 + Prettier**로 바꿈 | 설계는 ESLint+Prettier. typescript-eslint 8.74는 TS `<6.1`만 지원해 TS 7과 맞지 않음. 스캐폴드의 React 19도 TDS와 맞지 않아 18로 내림 |
| 빌드 | `vite build && ait build` | `tsc -b && vite build && ait build` | 타입 검사를 빌드에 포함. `ait build`는 컨테이너에서 동작하고 프로젝트 루트에 `<appName>.ait`(약 400KB)를 만든다 → `.gitignore`에 `*.ait` |
| 번들 크기 | 언급 없음 | 1.2MB (gzip 391KB), Vite 경고 | TDS Mobile 전체가 한 청크에 들어간다. 코드 분할은 D-I5b 이후 과제 |
| 서버 호출 위치 | `api/` TanStack Query 훅 | **`src/api/client.ts` 한 파일만 fetch**. `resolveApi()`가 `VITE_API_BASE_URL` 유무·`VITE_API_MODE`로 가짜(`src/fake/fakeApi.ts`)↔실제를 고른다. 훅은 `src/api/queries.ts`, 응답 타입은 `src/api/types.ts`(서버 record와 1:1) | 완료 조건 "바꾸는 지점이 한 곳에 보이게" |
| 세션(anonKey 교환) | 진입 시 `User.createAnonymousKeyAuthCode()` → `POST /api/session` | **미구현**. `client.ts`의 `setSessionToken()` 자리만 있고 토큰이 없으면 Authorization 헤더를 보내지 않는다 | 첫 조각 범위 밖. D-I5b에서 `src/sdk/session.ts`로 넣는다 |
| 홈 상단 제목 | TDS `Top`(4절 표) | TDS `Text`(t5·bold) 한 줄 | 시안 D1의 nav 제목이 중앙 정렬 한 줄이고, `Top`은 큰 제목·부제 레이아웃이어서 맞지 않았다 (추정). 토스 앱 자체 내비게이션 바(`navigationBar` 설정)와 겹치면 D-I5b에서 뺀다 |
| 최근 문장 목록 | ListRow (4절 표) | `ListRow` + `ListRow.Texts type="2RowTypeA"` + `withArrow` | 그대로. 상위 `ul`을 직접 두고 `as="li"` |
| 글귀 카드 글꼴 | 서브셋 woff2 | **글꼴 파일 없음**. 기기 명조 스택(`Gowun Batang, AppleMyungjo, Nanum Myeongjo, Noto Serif KR, serif`)만 | 라이선스는 디자이너 문서가 확정해야 넣는다. 지금은 기기에 명조가 없으면 기본 serif로 보인다 |
| 테스트 환경 | Vitest + RTL | 같음 + `src/test/setup.ts`에 `window.matchMedia` 가짜 | TDS가 마운트 중 `matchMedia`를 불러 jsdom에서 예외 (T3) |
| 새 의존성 | — | `@apps-in-toss/devtools`(sdk-3.x 문서의 로컬 `AIT` 버튼 플러그인, dev), `@testing-library/jest-dom`(DOM 단언), `globals`·`@eslint/js`·`eslint-config-prettier`·`eslint-plugin-react-hooks`·`typescript-eslint`(ESLint flat config 구성), `jsdom`(Vitest DOM 환경) | 모두 npm 공식 레지스트리. 설계의 "ESLint + Prettier, Vitest + RTL"을 실제로 돌리기 위한 것 |

**이번 조각에서 확인 못한 것**: `web-npm.sh run dev`를 Mac 브라우저에서 열어 TDS가 보이는지(T3, 컨테이너 포트를 열어야 함), 토스 앱에서 `Device.openCamera` 결과의 접두사(S16)·`maxWidth` 축(S3)·딥링크→라우트(S5)·다크 모드(T2). `appName`은 임시로 `sentence-diary` (8.4 D2).

## 11. 두 번째 조각(D-I5b, 2026-11-25) C1~C4에서 설계·시안과 달라진 점

검증: `run build` 통과, `test` 40개 통과(홈 10, 흐름 8, 카메라 9, 알림 6, 날짜 7), `run lint` 통과. 흐름 테스트(`src/app/App.test.tsx`)는 홈→C1→C2(입력)→C3→C4→홈을 실제로 누른다.

| 항목 | 시안·설계 | 구현 | 이유 |
| --- | --- | --- | --- |
| C4 배너 광고 자리 | 시안에 "배너 광고 자리 (전면 광고 없음)" 점선 상자 | **그리지 않음** | 광고 그룹 ID(콘솔 발급, `VITE_AD_GROUP_ID`)와 TossAds 어댑터가 아직 없다. 설계(2절 C4 행)대로 광고가 없으면 영역을 접어 빈 칸·개발 문구를 남기지 않는다. 광고 어댑터는 뒤 조각 |
| C2 입력칸 | TDS `TextArea`(4절) | `components/ThoughtInput`(시안 textarea 모양) | TDS TextArea·TextField가 jsdom에서 렌더 실패 (8.2 T6). 토스 앱에서 되는지 미확인 |
| C3 뒤로 ‹ | 시안은 C2로 | **C1로** (C1은 "오늘의 곱씹기를 마친 문장" 상태) | 생각은 C2에서 이미 저장됐으므로 C2로 돌아가면 두 번 저장(409 QUOTE_NOT_DUE)이 된다. C2→C3 이동은 `replace`라 기기 뒤로가기도 C1로 간다 |
| C3 "N주 전의 나는" | 시안 "3주 전" | 저장일로부터 7일 미만은 "N일 전", 그 밖은 주 단위 내림 | 시안은 3주 예시만 있어 일반화 |
| C3 첫 번째로 돌아온 문장 | 시안 메모 "두 번째로 돌아온 문장부터 보인다" | 예전 생각이 0개면 C3를 건너뛰고 C4로 | 비교할 생각이 없는 화면을 보이지 않는다 |
| C1 시안에 없는 상태 | 시안은 QUOTE만 | DONE("오늘의 곱씹기를 마친 문장" + 홈으로), STARTER("처음 만나는 문장" + 곱씹기), NONE(빈 상태 + 홈으로), 오류(다시 시도 + 홈으로) | 알림 딥링크가 C1로 바로 들어오므로 어떤 상태든 막다른 곳이 없어야 한다 |
| C2 시작 문장(STARTER) | 시안 없음 | 질문·입력칸은 같고 "이 문장은 예시라 생각이 저장되지 않아요" 안내, 남기기·건너뛰기 모두 C4("내 문장을 저장하면 내일부터 그 문장이 돌아와요") | 시작 묶음은 내 글귀가 아니라 서버에 저장 API가 없다 (서버 설계 5절). 첫 사용 흐름(A2 체험)은 14절 |
| C2 남기기 | 시안은 항상 활성 | 입력이 비어 있으면 비활성, 건너뛰기만 활성 | 빈 "남기기"는 서버에서 건너뛰기와 같아 버튼 둘의 뜻이 겹친다 |
| C2 질문 불러오기 실패 | 시안 없음 | 기본 질문 "이 문장을 다시 읽으니 어떤 생각이 드나요?" + "질문 다시 불러오기" | 질문이 없어도 생각은 남길 수 있게 |
| 홈 찜하기 안내 조건 | `!notifyAgreed` | `!notifyAgreed && 동의 창을 본 적 있음`(`lib/notificationAsk.ts`, 기기 localStorage) | 서버 `GET /api/home`의 notification은 "묻지 않음"과 "거절"을 가르지 못한다(D-I5a 리뷰 권고 d). 거절은 동의 창을 띄운 미니앱이 아는 사실. A4·D4(D-I5d)가 결과를 받은 직후 `markNotificationAsked()`를 부른다. 서버에 `notifyRevokedAt`을 홈 응답에 넣는 안은 backend 판단 후보 |
| 알림 동의 어댑터 | 2절 A4·A5 행 | `src/sdk/notification.ts`: `Notification.requestAgreement`(최상위 함수는 3.11.0에서 @deprecated), 결과를 `agreed(reagreed)`/`rejected`/`termsRequired`/`unavailable`/`failed`로 | **TERMS_DISAGREED_MEMBER 문구**는 공식 문서 문장 그대로: "설정 > 약관 및 개인정보 처리 동의 > 사용자 최적화 제품 동의". 알림 끄고 켜기 경로 "토스 앱 → 전체 탭 → 설정 → 알림 → 서비스별 알림"도 문서 문장. 디자이너와는 정하지 못했다(같은 사이클에 없음) |
| 알림 재켜기 때 동의 창 | 서버 설계 3.1절 "다시 켤 때 동의 창을 다시 띄운다" | 어댑터는 켤 때마다 **항상** `requestAgreement`를 부른다. 토스가 `alreadyAgreed`("추가 동의 없이 결과가 반환")를 주면 창이 뜨지 않은 것이고 `reagreed: false`로 돌려준다 | 실제로 창이 다시 뜨는지는 **토스 앱 실측으로만** 확인 가능 (확인 못함). 뜨지 않아도 서버 `PUT /api/settings/notification enabled=true`는 `notify_agreed_at`을 새로 적으므로 발송은 된다 |
| 카메라 `normalizeImageData` | S16 | `;base64`가 없는 `data:image/png,%89PNG` 형식은 퍼센트 인코딩을 풀어 base64로 바꾼다 (전에는 접두사째 순수 base64로 오인) | D-I5a 리뷰 권고 c |
| 테스트 환경 | setup에 matchMedia 가짜 | + `window.__appsInTossConstants.safeAreaInsets`(SDK `getConstant`가 읽는 전역) 가짜, RTL `cleanup` afterEach | `vi.mock`은 node_modules 안의 tds-mobile-ait→web-framework 참조에 안 걸려 전역을 직접 넣었다. 홈 테스트 "SafeAreaInsets 에러" stderr 사라짐 (권고 b). cleanup이 없어 테스트가 늘자 DOM이 겹쳐 실패했던 것을 고침 |
| 새 의존성 | — | `@testing-library/user-event@14.6.13`(dev) | 흐름 테스트에서 버튼을 실제로 누르고 글을 입력하기 위해. npm 공식 레지스트리 |
| 서버 호출 위치 | `client.ts` 한 파일 | 같음. `getToday`·`getPrompt`·`postReflection`·`getQuote` 추가. `ApiError`는 `api/errors.ts`로 분리 | fakeApi가 ApiError를 값으로 import하자 client↔fake 순환 import로 `api`가 TDZ에 걸려 모든 화면이 비었다 → 분리 |
| 세션(anonKey) | D-I5a에서 "D-I5b에서" | **아직 미구현** | 화면 네 개와 리뷰 권고 4건이 우선이었다. D-I5c 또는 별도 S 조각으로 |

## 12. 세 번째 조각(D-I5c, 2026-11-25 16:00 → 11-26 00:00) 글귀 저장 흐름 B1~B5에서 설계·시안과 달라진 점

검증(11-26 00:00): `run build` 통과(번들 1.25MB, gzip 400KB — TDS 한 청크, D-I5e에서 분할 검토), `test` 48개 통과(저장 흐름 8, 곱씹기 흐름 8, 홈 9, 카메라 9, 알림 6, 날짜 8), `run lint`·`format:check` 통과. 저장 흐름 테스트(`src/app/CaptureFlow.test.tsx`)는 홈 "+ 문장 저장"→B1→B3m(입력)→B4(최근 책 누름)→B5(첫 생각 입력)→"완료"→홈 목록 맨 앞을 실제로 누른다. 11-25 16:00 사이클은 코드를 거의 다 쓴 뒤 rate_limited로 끊겨 디버그용 `throw`가 테스트에 남아 있었고 3개가 실패했다 → 이번에 정리.

| 항목 | 시안·설계 | 구현 | 이유 |
| --- | --- | --- | --- |
| B1 사진·앨범 | 카메라·앨범 권한을 B1에서 묻고(2절) B2 글자 추출 → B3 문장 고르기 | **B2 자리에 "사진으로 넣기는 준비 중이에요" / "스크린샷으로 넣기는 준비 중이에요" 안내만**. 권한은 아직 묻지 않는다. "직접 쓸게요"(시안 B2의 보조 버튼)로 B3m, 뒤로 ‹로 B1 | 백로그 D-I5c: OCR(D-I7·D-I8) 전까지 화면만 두고 "준비 중". 쓰지 않을 권한을 미리 묻지 않는다. `permissions`(camera·photos) 선언은 그대로 둔다 |
| B3 문장 고르기 | 시안 B3 | **없음** (라우트도 없음) | OCR 결과가 없어 고를 문장이 없다. D-I8에서 B2·B3를 함께 만든다 |
| B3m 다음 버튼 | 시안은 항상 활성 | 공백만이면 비활성. 2,000자(서버 `MAX_TEXT_LENGTH`)에 닿으면 안내 한 줄 | 빈 문장은 서버가 400 |
| B4 뒤로 ‹ | 시안은 B3(문장 고르기)로 | **B3m으로, 적던 문장을 유지**(`CaptureWriteState`) | B3가 없고, 뒤로 갔다가 문장이 지워지면 막다른 곳과 같다 |
| B4 검색 결과 | 시안은 "최근 책" 목록만 (검색칸은 있으나 결과 화면 없음) | 검색어를 적으면 "최근 책" 대신 **"검색 결과"** 목록(250ms 디바운스, 가짜 8권) + **"찾는 책이 없으면 직접 적기"** → 제목·지은이(선택) 입력 + "이 책으로 저장" | 백로그 D-I5c "검색 결과는 가짜, **직접 입력 책 포함**". 서버 `POST /api/quotes`의 `book: {title, author}`(ManualBook)에 대응. 시안에 없는 화면 조각이라 **디자이너 확인 후보** |
| B4 저장 시점 | 시안은 책을 누르면 B5 | 같음. 책 줄을 누르거나 "책 없이 저장할게요"를 누르면 그 자리에서 `POST /api/quotes` → 성공 시 B5로 `replace` 이동 | B5에서 기기 뒤로가기를 하면 B4(두 번 저장)가 아니라 그 전 화면으로 간다 |
| B4 빈·오류 상태 | 시안 없음 | 최근 책 없음 "아직 붙인 책이 없어요…", 최근 책 실패 "…불러오지 못했어요" + 다시 시도, 검색 결과 없음 "'…'로 찾은 책이 없어요" + 직접 적기, 검색 실패 + 다시 시도 + 직접 적기, 저장 실패 "저장하지 못했어요. 잠시 후 다시 눌러 주세요."(B4에 남아 다시 누를 수 있음) | 출시 품질 기준 4 |
| B5 첫 생각 | 시안은 B5 입력칸 → "완료". 서버 `POST /api/quotes`는 `firstReflection`을 저장과 **함께** 받는다 | 글귀는 B4에서 이미 저장됐으므로 "완료" 때 **`POST /api/quotes/{id}/reflections`**로 보낸다(`addFirstReflection`). 실패하면 "생각은 저장하지 못했어요. 문장은 저장됐으니…" 안내 뒤 "완료"가 홈으로만 간다 | 시안 순서(저장 → 첫 생각)를 지키려면 저장 뒤 생각을 따로 보내야 한다. **서버 변경 필요(backend 후보)**: 현재 서버는 돌아온 날이 아니면 409 QUOTE_NOT_DUE → 저장 당일(review_stage 0) 첫 생각을 허용해야 한다. 가짜 API는 허용한다 |
| B5 "내일 다시 돌아와요" | 시안 고정 문구 | `quote.nextReviewAt`이 내일이면 시안 문구, 아니면 "M월 D일에 다시 돌아와요" | 시간대 경계 등 예외에서 거짓말을 하지 않기 위해 |
| B4 입력칸 | TDS `TextField`(4절) | `components/TextInput`(시안 input 모양) | TDS TextField가 jsdom에서 렌더 실패 (8.2 T6, ThoughtInput과 같은 이유). 토스 앱에서 되는지 미확인 |
| B4 아래 "책 없이 저장할게요" | 시안 `.btn.ghost` | TDS `Button variant="weak" color="dark"`를 아래 고정 | `FixedBottomCTA`는 파란 주 버튼이라 시안의 보조 버튼 모양과 다르다 |
| 홈·목록 반영 | 완료 조건 "저장한 글귀가 가짜 데이터의 홈·목록에 보인다" | `fakeApi`가 상태(`savedQuotes`, `manualBooks`)를 가져 홈 "최근 저장한 문장" 맨 앞·B4 "최근 책" 맨 앞에 보인다. `useCreateQuoteMutation`이 홈·최근 책 캐시를 비운다 | — |
| C4 배너 광고 자리 | 백로그 메모 "빈 자리가 남지 않는지 확인" | 11절대로 **그리지 않음**을 다시 확인(`DoneScreen.tsx`): ✓ → 제목 → 문구 → CTA만 | 광고 어댑터·광고 그룹 ID 없음 |
| 세션(anonKey) | 백로그 메모 "이 조각 또는 D-I5e" | **이번에도 넣지 않음**. `client.ts`의 `setSessionToken()` 자리 유지 | 백로그에 D-I5e(세션 + 번들 분할)가 따로 있고, 이 조각은 rate_limited 뒤 이어받은 상태라 범위를 늘리지 않았다 |
| 테스트 | — | TDS Button은 마운트 직후 잠깐 글자를 `display:none`으로 숨겨 이름(`getByRole('button', {name})`)으로 바로 찾으면 실패할 수 있다(16:00 사이클의 간헐 실패 원인, 3건). `findByRole`로 자리 잡기를 기다린 뒤 입력하고 `waitFor`로 활성 확인 | jsdom에서만 확인. 토스 앱에서는 사용자 입력이 마운트 뒤이므로 영향 없음(추정) |

**이번 조각에서 확인 못한 것**: 토스 앱·Mac 브라우저에서 TDS `ListRow onClick`(B1 선택지, B4 책 줄)의 터치 반응과 TextInput/ThoughtInput 모양, 숫자 입력칸(`type="number"`)의 모바일 키패드, 아래 고정 버튼과 iOS 키보드의 겹침. **D2~D4 자리(`PlaceholderScreen`)에 "다음 조각에서 만들어요" 문구가 남아 있다** — 홈의 "책별로 보기"·"설정"·문장 줄을 누르면 보인다. D-I5d에서 채우기 전까지는 출시 품질 기준 3("준비 중"은 사진 입력에만)에 어긋난다.

## 13. 네 번째 조각(D-I5d1, 2026-11-26 02:00) 둘러보기·설정 D2~D4에서 설계·시안과 달라진 점

검증(11-26): `run build`(tsc + vite + ait build) 통과(번들 1.28MB, gzip 408KB — D-I5e 분할 과제 그대로), `test` 61개 통과(둘러보기·설정 11, 저장 흐름 8, 곱씹기 8, 홈 9, 카메라 9, 알림 6, 날짜 10), `run lint`·`format:check` 통과. 둘러보기 테스트(`src/app/BrowseFlow.test.tsx`)는 홈 → 문장 줄(D2) → 뒤로 → 책별로 보기(D3) → 책 → 문장(D2) → 뒤로 ×3 → 홈 → 설정(D4) → 뒤로 → 홈을 실제로 누른다. `PlaceholderScreen`과 "다음 조각에서 만들어요" 문구는 코드에서 지웠다(사용처 0, `client.ts` 주석의 "다음 조각"도 D-I5e로 바꿈). `TimelineScreen`의 `eslint-disable react-hooks/exhaustive-deps`는 의존성을 원시값(`pastCount`, `nextReviewAt`, `navigate`)으로 바꿔 없앴다.

| 항목 | 시안·설계 | 구현 | 이유 |
| --- | --- | --- | --- |
| D2 뒤로 ‹ | 시안은 D1 | 들어온 곳(`location.state.from`: 홈 또는 책의 문장 목록)으로, 없으면 홈 | D2는 D3 경로로도 열리므로 왔던 곳으로 돌아간다 |
| D2 타임라인 날짜 | "11월 2일" 날짜만 | 같음 (C3와 달리 "처음 저장한 날" 설명 없음) | 시안 그대로 |
| D2 "다음에 돌아오는 날: 12월 14일 (21일 간격)" | 고정 문구 | `nextReviewAt`이 오늘이면 "오늘", 간격은 마지막으로 돌아온 날(없으면 저장한 날)부터 다음 날까지 일수. 0 이하면 간격을 생략 | 서버 응답에 간격 필드가 없어 계산한다 (추정) |
| D2 "문장 고치기" | 링크만 있고 화면 없음 | 같은 화면에서 입력칸(`ThoughtInput`) + "취소"·"저장". `PATCH /api/quotes/{id}`에 폼 전체(`text`, 기존 `bookId`, `page`)를 보낸다. 책·쪽수 고치기는 없음 | 서버 PATCH가 폼 전체를 받는다(backend-design.md 5절). 책 고치기 화면은 시안에 없어 **문장만** 고친다 — 디자이너 확인 후보 |
| D2 "삭제" | 링크만 | 한 번 더 묻는 상자("이 문장과 남긴 생각이 모두 지워져요." + 취소·지우기) → `DELETE /api/quotes/{id}` → 들어온 곳으로. TDS Dialog 대신 화면 안 상자 | TDS Dialog·Alert의 jsdom 동작을 확인하지 못해(TextField와 같은 위험) 상자로 두었다. 되돌릴 수 없는 동작이라 확인은 꼭 둔다 |
| D3 책을 누르면 | 시안은 D2로 바로 | **책 한 권의 문장 목록**(`/books/:bookId`, 홈 목록과 같은 줄, 책 이름 생략) → D2. 책 없는 글귀는 "책 없는 문장" 줄(`/books/none`) | 한 책에 문장이 여럿이라 하나로 갈 수 없다. **서버 API가 없다** — `GET /api/quotes?bookId={id|none}` → `{book, quotes[]}`로 **제안**(backend 후보, backend-design.md 5.1절 "나중"이 D-I5에서 추가로 미뤄 둔 것). 가짜 데이터만 응답한다 |
| D3 "예시 데이터예요" | 시안 아래 작은 글 | 넣지 않음 | 시안 설명용 문구 (D1에서도 같은 이유로 뺐다) |
| D3 빈·오류 상태 | 없음 | "아직 저장한 문장이 없어요" + 홈으로 / 실패 + 다시 시도 + 홈으로 | 출시 품질 기준 4 |
| D4 알림 켜기/끄기 | `.switch` 그림만 | `components/ToggleSwitch`(role="switch"). 켜기 → 동의 창(`lib/notificationFlow.ts` → `sdk/notification.ts`) → agreed면 `PUT /api/settings/notification {enabled:true, notifyTime: 기존 시각 ?? 07:30}`; rejected·termsRequired·unavailable·failed는 꺼진 채 문구만. 끄기 → `{enabled:false}` | 다시 켤 때도 동의 창을 띄운다(서버가 동의 시각을 새로 적음, 2절·notification.ts). **TDS Switch를 쓰지 않았다**: node_modules가 컨테이너에만 있어 TDS Switch의 존재·props를 확인하지 못했고 빌드 왕복 비용을 아끼기 위해 직접 만들었다 — 코드 규칙("TDS에 있는 것은 직접 만들지 않는다") 위반 가능. 확인되면 `ToggleSwitch.tsx` 한 파일만 바꾼다 |
| D4 "돌아올 시각 바꾸기 ›" | A4로 | `/settings/time`(`NotifyTimeScreen`): A4의 제목·설명·칩(`components/TimeChips`: 출근길 7:30 / 점심 12:30 / 자기 전 22:30 / 직접 고르기 → `type="time"`)·동의문 요지만. 알림이 켜져 있으면 "저장", 꺼져 있으면 "저장하고 알림 받기"(동의 창 → 켜기) | A4 전체는 D-I5d2(첫 사용 흐름). 서버는 `enabled:false`로 받은 시각을 저장하지 않으므로(`UserSettingsService`) 꺼진 채 시각만 바꿀 수 없다. D-I5d2의 A4가 `TimeChips`를 재사용하면 된다 |
| D4 "토스로 로그인해서 문장 지키기 · 준비 중이에요" | 흐린 줄 | **넣지 않음** | 2절 표 "MVP에서는 버튼을 숨긴다"(사업자 등록 뒤), 출시 품질 기준 3("준비 중"은 사진 입력에만). 시안과 다름 — 디자이너·대표 확인 후보 |
| D4 "내 문장 모두 지우기" | 빨간 글 줄 | 누르면 상자("저장한 문장과 생각이 모두 지워져요. 되돌릴 수 없어요." + 취소·모두 지우기) → `DELETE /api/me` → 캐시 전부 비움 → 홈(빈 상태) | 탈퇴와 같다(backend-design.md 3절). 실제 서버에서는 토큰이 함께 지워져 다음 요청이 401 — **D-I5e 세션 조각에서 재발급 흐름을 붙여야 한다** (지금은 가짜만) |
| D4 "처음 사용자 화면 보기 (시안용)" | 시안 전용 버튼 | 넣지 않음 | 시안 탐색용 |
| D4 안내 "지금은 로그인 없이 이 기기에만 저장돼요…" | 있음 | 같음 | — |
| 가짜 데이터 | 글귀 3개 | 『날개』 글귀 1개 추가(id 104, D3가 시안처럼 4권), 생각이 각각 1·2·1개. 고치기·삭제·알림·탈퇴 상태를 기억 | D3 시안의 4권 모양을 맞추고 D2를 글귀마다 열어 볼 수 있게 |
| 테스트 | — | RTL DOM 덤프 상한을 1,500자로(`test/setup.ts`). TDS AIT Provider의 DevTools 패널이 수천 줄이라 기본값에서는 오류 문장이 잘렸다 | 디버깅 비용 |

**이번 조각에서 확인 못한 것**: 토스 앱 안에서 `Notification.requestAgreement` 창이 D4 토글·시각 저장에서 실제로 뜨는지와 다시 켤 때 다시 뜨는지(가짜 모드는 바로 동의로 답한다), `type="time"` 입력칸이 토스 WebView에서 기기 시각 선택기를 띄우는지, `ListRow`의 `right` 슬롯에 둔 스위치의 터치 영역, D2 삭제·D4 모두 지우기 상자의 모양(TDS Dialog 미사용). 시안과 다르게 한 곳 4개(D3 중간 목록, D2 문장만 고치기, D4 로그인 줄 숨김, D4 시각 화면)는 디자이너·대표 확인 후보.

## 14. 다섯 번째 조각(D-I5d2, 2026-11-26 04:00) 첫 사용자 흐름 A1~A5에서 설계·시안과 달라진 점

검증(11-26): `run build`(tsc + vite + ait build) 통과(번들 1.29MB, gzip 410KB — D-I5e 분할 과제 그대로), `test` 68개 통과(첫 사용자 흐름 7 추가, 둘러보기·설정 11, 저장 흐름 8, 곱씹기 8, 홈 9, 카메라 9, 알림 6, 날짜 10), `run lint`·`format:check` 통과. 첫 사용자 흐름 테스트(`src/app/WelcomeFlow.test.tsx`)는 새 사용자의 홈 → A1 → A2(입력·뒤로·건너뛰기) → A3(뒤로) → A4(뒤로·칩 선택) → 받을게요(가짜 동의) → 홈 → 설정에서 시각 확인을 실제로 누르고, A3 → B1 → B3m → B4 → B5 → A4 → 홈도 누른다. "다음 조각에서 만들어요"·`PlaceholderScreen`은 코드에 없다(grep 0건).

| 항목 | 시안·설계 | 구현 | 이유 |
| --- | --- | --- | --- |
| A1 진입 | 흐름도 "처음(토스 검색·전체탭·추천) → A1" | 홈(`HomeScreen`)이 **저장한 문장이 없고**(`recentQuotes.length === 0`) **첫 화면을 끝낸 표시가 없으면**(`lib/intro.ts`, localStorage) `/welcome`으로 보낸다. 표시는 A4의 "받을게요"(동의 뒤)·"괜찮아요"에서 남긴다. D4 "내 문장 모두 지우기"(탈퇴 = 새 사용자)에서 지워 다시 A1부터 | 서버에는 "첫 저장"(`onboarded`)만 있고 "첫 화면을 봤는가"가 없다(backend-design.md 5절). 진입 주소를 따로 둘 수 없어(토스가 피처 주소를 연다) 홈에서 가른다 (추정). 문장이 있는 사용자는 표시가 없어도 A1을 보지 않는다 |
| A1 예시 문장 | 윤동주 「서시」 "죽는 날까지 하늘을 우러러…" | `GET /api/starter`의 문장. 가짜는 윤동주 「별 헤는 밤」("별 하나에 추억과…") | 「서시」는 서버 시작 묶음 선정 기준 2(죽음 묘사 제외, `V3__starter_quotes.sql` 머리말·backend-design.md 9.1절)로 **묶음에서 빠져 있다**. 실제 서버에서는 20개 중 사용자·날짜로 정해진 1개가 나온다 |
| A1 출처 표기 | "윤동주, 「서시」" + 오른쪽 "예시 문장" | 같음 (`formatWork` → 「 」). 홈·C1의 시작 문장도 『 』에서 「 」로 바꿈 | 시(詩)는 「 」 — 시안 A1을 따라 세 화면을 맞췄다 |
| A1 오류·빈 상태 | 없음 | 불러오기 실패: "잠시 후 다시 열어 주세요" + 다시 시도 + **"내 문장부터 저장하기"(A3)**. 시작 묶음이 비면(`starter: null`): 체험 없이 "내 문장 저장해 보기"(A3) | 출시 품질 기준 2·4. "홈으로"는 다시 A1로 돌아오므로 두지 않았다 |
| A2 안내 문구 | "이 생각은 다음에 이 문장이 돌아올 때 다시 보여 드려요." | **"이 문장은 예시라 생각이 저장되지 않아요. 내 문장을 저장하면 그 문장에 생각이 쌓여요."** (C2 시작 문장과 같은 문구). 남기기·건너뛰기 모두 A3로, 입력은 어디에도 보내지 않는다 | 시작 묶음 문장은 내 글귀가 아니라 **서버에 생각을 저장할 API가 없다**(backend-design.md 5절, 11절 C2 STARTER 행). 지킬 수 없는 약속을 화면에 쓰지 않았다 — **디자이너·대표 확인 후보**: 체험 생각을 저장하려면 서버에 starter 생각 저장(또는 첫 저장 때 starter를 내 문장으로 담는 `inputType: STARTER`) 결정이 필요 |
| A2 뒤로 ‹ | A1 | 같음. 적던 글은 유지하지 않는다 | 체험 입력이라 보존 가치가 낮다 (추정) |
| A3 "사진으로 찍기" | B2 | B2(`/capture/photo`, 준비 중 안내 → 직접 쓸게요 → B3m) | 사진 입력은 D-I7·D-I8 뒤 |
| A3 "다른 방법으로" | B1 | B1. **B1의 뒤로 ‹가 A3로** 돌아간다(`location.state.from`, 없으면 홈) | A3에서 왔는데 홈으로 가면 홈이 다시 A1로 보내 처음부터 돌게 된다 |
| B5 "완료" | "D1 (처음이면 A4)" (흐름도) | A3에서 저장 방법을 고르면 sessionStorage에 "첫 저장 중"을 남기고(`lib/intro.ts`), B5 완료가 그것을 보고 **A4로**. 홈에 들어오거나 A4를 끝내면 지운다 | "처음"을 서버로 가를 수 없다(첫 저장 뒤에는 `onboarded`가 이미 true). 홈 "+ 문장 저장"으로 저장하는 기존 사용자는 그대로 홈으로 |
| A4 기본 시각 | 첫 칩 "출근길 · 7:30" 선택 (흐름도는 "기본값 비움") | 시안대로 7:30 선택 (`DEFAULT_NOTIFY_TIME`) | 시안(대표 승인)이 흐름도보다 뒤 |
| A4 "받을게요" | A5 토스 동의 창 → 동의하면 홈 | `askNotificationAgreement()` → agreed면 `PUT /api/settings/notification {enabled:true, notifyTime}` → 끝냄 표시 → 홈. rejected·termsRequired·unavailable·failed는 **A4에 남아** 문구만(시안 A5 "닫기" → A4). 저장 실패도 A4에 남아 다시 누를 수 있다 | 시안 A5 흐름 그대로. 거절한 사람도 "괜찮아요"로 나갈 수 있어 막다른 곳이 없다 |
| A4 "괜찮아요" | "D1 + 찜하기 안내" | 끝냄 표시 + **"물어봤음"도 남겨**(`markNotificationAsked`) 홈 찜하기 안내가 보이게 함 → 홈 | 시안 A4 메모. 토스 창을 띄우지 않았지만 우리 화면에서 알림을 제안하고 거절받은 것으로 본다 (추정) |
| A5 | 토스가 띄우는 동의 창 (모양은 예시) | **화면을 만들지 않았다.** 가짜 모드(`fakeNotification.ts`)는 창 없이 바로 동의로 답한다 | 토스 SDK가 그린다. 브라우저 시연에서는 볼 수 없다 — 토스 앱 실측 과제 |
| 알림 설정 뒤 홈 캐시 | — | `useUpdateNotificationMutation`이 홈·내 상태 캐시를 **비활성이어도 다시 받는다**(`refetchType: 'all'`) | A4에서는 홈이 화면에 없어 기본값이면 stale 표시만 남고, 홈 첫 렌더에 옛 값(찜하기 안내)이 잠깐 보였다(테스트가 잡음) |
| B1 선택 카드 줄 | — | `components/MethodOptions`로 빼서 B1·A3가 함께 쓴다 | 중복 제거 |
| 가짜 데이터로 A1 보기 | 시안 D4 "처음 사용자 화면 보기 (시안용)" | 없음(13절). **D4 내 문장 모두 지우기**를 누르면 새 사용자가 되어 A1부터 시작한다. `/welcome` 주소로도 열린다 | 시안 전용 버튼을 제품에 넣지 않는다 |

**이번 조각에서 확인 못한 것**: 토스 앱에서 A4 "받을게요"가 실제 동의 창(A5)을 띄우는지와 그 모양, 토스가 미니앱을 열 때 피처 주소가 항상 `/`인지(홈에서 A1로 가르는 전제), 첫 사용자 흐름의 localStorage·sessionStorage가 토스 WebView에서 유지되는지(유지되지 않으면 매번 A1을 본다), B2에서 "직접 쓸게요"로 간 경우 B1 뒤로 상태(`from`)가 사라져 홈 → A1로 돌아가는 것(막다른 곳은 아님). 시안과 다르게 한 곳 3개(A1 예시 문장 「별 헤는 밤」, A2 안내 문구, A4 괜찮아요의 "물어봤음" 처리)는 디자이너·대표 확인 후보.

## 15. 여섯 번째 조각(D-I5e, 2026-11-26 12:00) 세션(anonKey 교환)과 번들 점검

**세션 구조** (서버 설계 3절, `src/api/session.ts`·`src/sdk/session.ts`·`src/app/SessionGate.tsx`):

| 항목 | 설계 | 구현 | 메모 |
| --- | --- | --- | --- |
| 진입 | `User.createAnonymousKeyAuthCode()` → `POST /api/session` → 토큰 | `App` 이 `SessionGate` 로 라우터를 감싼다. 준비 전 "문장일기를 여는 중", 실패 "잠시 후 다시 열어 주세요" + 다시 시도(홈 버튼 없음 — 세션 없이는 어느 화면도 서버를 못 부른다, J2 로컬 전용 모드 없음) | SDK 어댑터는 `sdk/session.ts` 하나. 타입 정의에 `isSupported` 가 없어 지원 여부를 미리 못 보고 예외로만 안다 (확인 못함) |
| 토큰 보관 | 명시 없음 | **localStorage** `sentence-diary.session` `{token, expiresAt}`. 만료 1분 전까지 재사용, 지나면 버리고 새로 교환 | sessionStorage 면 열 때마다 교환(인증 코드 발급은 무료·동의 없음)해도 되지만 `newUser` 분기와 요청 수를 생각해 localStorage 로 했다 (추정: 토스 WebView 가 localStorage 를 유지하는지는 14절과 같은 실측 과제). 토큰은 서버 DB 에 해시만 있고 30일 뒤 만료된다 |
| 요청 | `Authorization: Bearer` | `client.ts` `request()`: 토큰이 없으면 먼저 받고 → 보내고 → **401 이면 그 요청이 보낸 토큰만 버리고(`invalidateSession(보낸 토큰)`) 다시 받아 한 번만 재시도**. 두 번째 401 은 ApiError 로 화면 오류 상태 | 동시 요청이 함께 401 이 나도 교환은 한 번: 뒤의 401 은 진행 중인 교환(in-flight)을 함께 기다리고, 교환이 끝난 뒤 늦게 온 401 은 보낸 토큰 ≠ 지금 토큰이라 새 토큰을 건드리지 않는다 (D-I20, `client.test.ts` 동시 401·늦은 401 테스트) |
| 탈퇴(D4) | 세션도 지워져 다음 요청 401, 같은 anonKey → 새 사용자 | `useDeleteMeMutation.onSuccess` 가 `clearSession()` → 다음 요청이 새 세션을 받는다 (`newUser: true`). `clearSession` 은 토큰·저장값만 지우고 **진행 중인 교환은 끊지 않는다** | 13절의 "D-I5e 에서 재발급 흐름" 해결. D-I5e 구현은 `clearSession` 이 in-flight 를 `null` 로 끊어 같은 순간의 두 번째 401 이 교환을 또 시작했다 — D-I20 에서 고침 |
| 가짜 ↔ 실제 전환점 | `client.ts resolveApi()` 한 곳 | **두 곳으로 늘었다**: API 는 그대로 `resolveApi()`, 세션은 `session.ts defaultSessionDeps()`. 환경 변수는 `src/api/config.ts` 한 파일에서만 읽는다 | 새 변수 `VITE_AUTH_CODE_SOURCE`(`sdk`/`fake`/빈값). 빈값이면 가짜 데이터 모드는 `fake`, 서버 모드는 `sdk`. **`fake` + 서버 주소**면 Mac 브라우저에서 로컬 서버(`app.toss.user-client=fake`)에 실제로 붙는다 — 가짜 인증 코드가 서버 `FakeTossUserClient` 규칙 `fake:<anonKey>#<무작위>` 와 같고 anonKey 는 기기에 저장해 새로 고쳐도 같은 사용자다 (`src/fake/fakeSession.ts`) |
| 가짜 교환 | — | `fakeApi.ts` `fakeCreateSession()`: 규칙 검사(틀리면 401), `failAll` 이면 실패. `ReadingApi` 인터페이스 밖에 둔다(인증 불필요·session.ts 가 client.ts 를 거치지 않음) | |

**번들**: 전 1,286.63 kB(gzip 409.54 kB, 청크 1개) → 후 1,290.55 kB(gzip 411.07 kB) + `session` 청크 0.47 kB(SDK 어댑터 lazy). **화면별 lazy import 는 하지 않았다.** 이유: 라이브러리만 분리해 재 본 결과 앱 코드는 **68 kB(gzip 19.5 kB)** 이고 나머지 **1,217 kB(gzip 390 kB)** 가 TDS Mobile·React·SDK·Query·Router 다. 홈(첫 화면)도 TDS 전체를 쓰므로 화면을 나눠도 첫 로드가 줄지 않고, 흐름 사이에 청크 로딩 깜빡임만 생긴다. 줄이려면 TDS 쪽(부분 import 가 되는지, `@toss/tds-mobile-ait` 가 SDK 를 정적으로 끌어오는 문제)을 봐야 하는데 이는 D-I5e 범위 밖 — 후보 과제. `.ait` 번들을 토스 앱이 통째로 내려받는지 화면별로 받는지는 **확인 못함**(문서에서 못 찾음). Vite 500 kB 경고는 그대로 남는다.

**이번 조각에서 확인 못한 것**: 토스 앱에서 `User.createAnonymousKeyAuthCode()` 가 실제로 코드를 주는지와 `expiresIn`(초) 값, 실제 anonKey 길이(서버 3절 ⚠️), 토스 WebView 의 localStorage 유지(세션·첫 화면 표시 둘 다 기댄다), 서버 모드 끝까지 연결(`VITE_API_BASE_URL` + 로컬 서버) — 하네스는 서버를 띄우지 않아 **테스트는 fetch 가짜로만** 했다. 보안 메모(대표 확인 후보): 토큰이 localStorage 에 있어 같은 WebView 안의 스크립트가 읽을 수 있다. 미니앱은 우리 코드만 돌고 iframe 금지라 MVP 에서는 수용(추정).

## 16. 일곱 번째 조각(D-I21, 2026-11-27 00:00) 탈퇴(D4) → 세션 삭제 → 홈 → A1 통합 테스트

흐름 자체는 D-I5d1·D-I5d2·D-I5e 에서 이미 있었고(설정 "내 문장 모두 지우기" → `DELETE /api/me` → `clearSession()` → 홈 → 홈이 "저장한 문장 없음 + 첫 화면 안 봄"을 보고 A1), 이 조각은 그것을 **세션 관문까지 포함해** 실제로 눌러 확인하는 테스트를 더하고 약한 곳 하나를 고쳤다.

| 항목 | 전 | 후 | 이유 |
| --- | --- | --- | --- |
| 탈퇴 뒤 기기 정리 위치 | `SettingsScreen` 이 `mutate(…, { onSuccess })` 호출 지점 콜백에서 `clearIntro()`·`clearNotificationAsked()` 뒤 홈 이동 | **`useDeleteMeMutation.onSuccess`(훅 수준)** 가 `clearSession()`·`clearIntro()`·`clearNotificationAsked()`·`queryClient.clear()` 를 한 곳에서 한다. 화면은 `mutateAsync()` 를 기다린 뒤 홈으로만 이동 | TanStack Query 는 `mutate` 호출 지점 콜백을 **컴포넌트가 그 사이 언마운트되면 건너뛴다**. 같은 성공 경로의 `queryClient.clear()` 가 재렌더를 일으키므로, 기기 정리가 빠져 홈이 A1 대신 빈 홈을 보여 줄 수 있었다(테스트에서는 재현되지 않았고 코드 읽기로 찾은 약점). 훅 수준 `onSuccess` 는 항상 실행된다 |
| 테스트 | `BrowseFlow.test.tsx` 1개: 라우트만 그려(세션 관문 없음) A1 도착·`hasFinishedIntro() === false` 확인 | **`src/app/WipeFlow.test.tsx` 2개 추가** (`App.tsx` 와 같은 구성 Providers → `SessionGate` → Router → `AppRoutes`, 세션은 실제 `api/session.ts` + 가짜 교환). (1) 설정 진입 때 교환 1번·토큰이 메모리와 localStorage 에 있음 → 모두 지우기 → **A1 도착, 토큰이 메모리·localStorage 모두에서 사라짐, 첫 화면·알림 표시 삭제, 지나간 주소가 정확히 `/settings → / → /welcome`**, A1 CTA 가 A2 로 감(막다른 곳 없음), `ensureSession()` 을 다시 부르면 **같은 anonKey 로 교환 2번째·`newUser: true`**. (2) 지우기 실패: 상자 안에 "지우지 못했어요", 토큰·표시 그대로, 취소 → 뒤로 ‹ → 홈 | 품질 기준 6(이동을 실제로 누른다)·2(막다른 곳 없음). 기존 BrowseFlow 테스트는 그대로 두었다(라우트 전용 구성의 회귀 확인) |

**시안과 다른 점**: 없음 (D4 상자·문구는 13절 그대로). **확인 못한 것**: 실제 서버에서 `DELETE /api/me` 뒤 같은 anonKey 교환이 `newUser: true` 로 오는지는 서버 테스트(backend)와 가짜 규칙으로만 맞췄다(하네스가 서버를 띄우지 않음). 토스 WebView 에서 localStorage 삭제가 즉시 반영되는지는 D-I5f 실기기 항목과 같다.

## 17. 여덟 번째 조각(D-I32, 2026-11-28 08:00) 사진·스크린샷 입력 → `POST /api/captures` → B3 문장 고르기

검증(컨테이너): `run build` 통과(번들 1,290.72 → **1,303.42kB**, gzip 415kB), `test` **118개** 통과(새 테스트: 사진 흐름 11, 조각 나누기 6, 앨범 어댑터 6, 클라이언트 멀티파트 3), `run lint`·`format:check` 통과. 12절의 "준비 중" 화면(D-I5c)이 사라져 **출시 품질 기준 3의 "준비 중" 예외가 코드에서 0곳**이다.

**착수 전 대조 — `CaptureResponse`(서버 `capture/CaptureResponse.java`, backend-design.md 5절) vs 시안 B3**: 서버는 `{captureId, text, spans[]: {text, start, end, firstWordIndex, lastWordIndex, marks[]}}`, 시안 B3 는 "문장(`.sent`) 단위로 눌러 고르고 고른 것이 파랗게(`.picked`)". **어긋남 1**: 서버 구간은 "표시된 단어 묶음"이라 문장 경계와 다를 수 있다(문장 중간에서 시작·끝날 수 있고, 줄을 넘어 `\n`을 포함). **어긋남 2**: 시안 메모의 "손가락으로 끌어서 범위 정하기"·"고른 뒤 글자 고치기"는 서버 응답에 좌표가 없고(단어 좌표는 저장·반환 안 함) B3 에 입력칸도 없다. inbox 에 올리지 않고 아래처럼 처리했다(되돌리기 쉬운 쪽, 보고에 적음).

| 항목 | 시안·설계 | 구현 | 이유 |
| --- | --- | --- | --- |
| B2 진입 | B1 에서 사진·스크린샷을 누르면 B2 "글자를 읽고 있어요" + 사진 자리 + "몇 초면 끝나요." + "다 읽었어요 (시안용)" + "직접 쓸게요" | B2(`CapturePhotoScreen`)에 들어오면 **바로 카메라(`sdk/camera.ts`) 또는 앨범(`sdk/album.ts`, 새 파일)을 연다** → 받은 사진을 `Blob` 으로 `POST /api/captures` → 응답을 `location.state` 로 B3 에 넘기며 `replace` 이동. 고르는 동안은 "사진을 고르고 있어요 / 사진을 고르면 글자를 읽어 와요.", 올리는 동안은 시안 문구 "글자를 읽고 있어요 / 몇 초면 끝나요."와 움직이는 읽기 선. **"다 읽었어요 (시안용)" 버튼은 없다**(시안 전용, 읽기가 끝나면 저절로 B3) | 시안 B2 메모 "시안에서는 버튼으로 다음 화면에 간다". 사진 자체는 화면에 그리지 않는다(저장·표시 안 함, 3절 제약 5) |
| B2 안 될 때 | 시안 메모 "실패하면 직접 쓰기로" | 그 자리에서 제목 + 이유(`role="alert"`) + 버튼: 권한 거부·실패·413·400·502·10초 초과 → **"다시 시도" + "직접 쓸게요"**, 토스 앱 밖·구버전·하루 50장 초과(429) → **"직접 쓸게요"만**(다시 시도해도 같은 결과). 앨범에서 고르지 않고 닫으면(SDK 빈 배열) **B1 로 돌아감**. 뒤로 ‹ 는 항상 B1 | 품질 기준 2·4. 오류 코드는 `apiErrorCodes` 로만 분기해 화면에 영어 코드가 안 보인다. 10초 제한은 `AbortSignal.timeout(CAPTURE_TIMEOUT_MS)` → `ApiError(code: CLIENT_TIMEOUT)`(클라이언트 전용 코드) |
| B3 조각 단위 | 시안은 문장(`.sent`) 단위 | **`lib/captureSegments.ts`**: 자르는 자리 = 문장 끝 부호(`. ? ! 。 ！ ？ …` + 닫는 따옴표) 뒤 ∪ 줄바꿈 ∪ **구간(span)의 시작·끝**. 구간 안에 들어 있는 조각은 처음부터 골라져 있다(`marked`). 조각을 누르면 토글(`aria-pressed`), 고른 조각은 시안 `.picked` 색 | 어긋남 1 흡수: 구간이 문장 중간에서 시작해도 그 경계에서 조각이 갈려 "표시된 부분만" 골라진 채 시작하고, 사용자는 앞뒤 조각을 눌러 문장 끝까지 넓힌다(서버 설계 6.4절 "문장 끝까지 넓히는 것은 사용자 몫") |
| B3 안내 문구 | "파랗게 칠해진 문장이 고른 문장이에요. 실제 앱은 손가락으로 끌어서 범위를 정하고, 고른 뒤 글자를 고칠 수 있어요." | 앞 문장은 그대로, 뒷부분은 상태에 따라 "밑줄이나 형광펜 부분을 먼저 골라 두었어요." / "표시된 부분을 찾지 못해 직접 골라 주세요." / 2,000자 초과 시 "…조각을 조금 줄여 주세요." | 시안 뒷문장은 시안 설명문(미구현 기능 서술)이라 그대로 두면 거짓 문구가 된다. **끌어서 범위 정하기와 B3 안 글자 고치기는 만들지 않았다** — 고친 글자는 저장 뒤 D2 "문장 고치기"(13절)로 할 수 있다. 디자이너·대표 확인 후보(8.4절에 더하지 않고 여기만 적음) |
| B3 빈 상태 | 시안 없음 | 글자를 하나도 못 읽으면(`text` 비어 있음) "글자를 읽지 못했어요 / 글자가 또렷하게 나오게 다시 찍거나, 직접 쓸 수 있어요." + "다시 찍기"(B1) + "직접 쓸게요"(B3m). 구간이 없으면(`spans: []`) 모두 안 골라진 채 "다음" 비활성 | 품질 기준 4 |
| B3 → B4, B4 뒤로 ‹ | 시안: B3 "다음" → B4, B4 뒤로 ‹ 는 B3 | 같음. `CaptureDraft.select`(글자 추출 결과 + 고른 조각 번호)를 B4 로 넘기고, B4 뒤로 ‹ 는 그것으로 **고른 상태를 유지한 B3** 로 `replace`. 직접 쓰기에서 왔으면 12절대로 B3m. `inputType` 은 카메라 `PHOTO`, 앨범 `SCREENSHOT` | 12절 "B4 뒤로는 B3m" 은 B3 가 없던 때의 임시 조치였다 → 시안대로 되돌림 |
| B3 뒤로 ‹ | 시안: B1 | 같음(B1, `replace`). B2 로 돌아가면 카메라가 다시 열리므로 B2 는 이력에서 `replace` 로 지운다 | 품질 기준 2 |
| 가짜 모드(브라우저 시연·테스트) | — | **`fake/fakeImage.ts`**: 토스 앱 밖에서는 SDK 가 없어 카메라·앨범을 못 열므로 1×1 JPEG 를 바로 돌려주는 가짜 카메라·앨범(`fakeImagePick.outcome` 으로 취소·거부·미지원·실패 흉내). **`fakeApi.createCapture`**: 서버 `FakeOcrClient` 와 같은 윤동주 「새로운 길」 네 줄, 둘째 줄이 형광펜 구간(`FakeScenario.capture`: `marked`/`unmarked`/`empty`/오류 코드). 전환점은 `lib/imageFlow.ts`(`resolveApiMode()==='fake'` 이면 가짜 deps) — `lib/notificationFlow.ts` 와 같은 방식 | 백로그 D-I32 "가짜 서버·MSW 없이 `src/api/` 어댑터 + 테스트용 가짜". 가짜 모드에서 B1→B2→B3→B4→B5→홈이 끝까지 눌린다 |
| 서버 호출 | 설계 3절 제약 2: `fetch(dataUri).then(r => r.blob())` | `imageToBlob()`(D-I5a, `atob`) → `FormData.append('image', blob, 'capture')`. `client.ts send()` 가 **FormData 일 때는 `Content-Type` 을 넣지 않는다**(브라우저가 boundary 를 붙여야 함 — 넣으면 415) | 테스트 `client.test.ts` 가 Content-Type 없음·`image` 파트·`AbortSignal` 을 확인 |
| 권한 묻는 시점 | 2절 표: B1 에서 누른 직후, 그 전에 안내 1줄 | B1 아래 "카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요."(시안 B1 문구, D-I5c 부터 있음)가 그 안내다. 설계의 "사진은 저장하지 않아요" 1줄은 **넣지 않았다**(시안 B1 에 없는 문구, 품질 기준 1) | 디자이너 확인 후보: 권한 창 전에 "사진은 저장하지 않아요"를 시안에 넣을지 |

**앨범 어댑터(`sdk/album.ts`)의 근거**: SDK 3.11.0 타입 정의(2026-11-28 node_modules 확인)에서 최상위 `fetchAlbumItems` 는 `@deprecated`, `Device.getAlbumItems({types, maxCount, maxWidth, base64})` → `AlbumItemResponse[]`, "취소하면 빈 배열", `isSupported()`, `@since Toss 5.261.0`. 공식 album 문서(2026-11-23 확인)의 에러 `NOT_ALLOWED`·`UNSUPPORTED_APP_VERSION` 을 코드로 받고, `PermissionError` 인스턴스도 권한 거부로 본다 — **어느 쪽으로 오는지는 확인 못함**(둘 다 처리). `maxWidth` 2000(3절 제약 1·S3 유지).

**확인 못한 것(실기기)**: (1) 토스 앱에서 `Device.openCamera`·`Device.getAlbumItems` 의 `dataUri` 접두사 유무(S16, 어댑터가 둘 다 처리) (2) 앨범 권한 거부가 `PermissionError` 인지 `code: NOT_ALLOWED` 인지 (3) 실제 서버에 2,000px 사진을 올렸을 때 10초 안에 응답이 오는지(서버 OCR 은 아직 가짜) (4) B2 의 움직이는 읽기 선(`@emotion/react keyframes`)이 토스 WebView 에서 그려지는지 (5) B3 조각 버튼(`display: inline` button)의 터치 반응과 긴 글(수백 조각)의 성능 — jsdom 에서만 확인. `reading/tech/device-check.md` 3절에 조각 터치 영역 항목을 더했다(D-I32 리뷰 뒤).

## 18. 아홉 번째 조각(D-I33, 2026-11-29 00:00) 사진 입력 시안 반영 — B3 "글자 고치기", B1 "저장하지 않아요"

검증(컨테이너): `run build` 통과(번들 1,303.42 → **1,303.75kB**, gzip 415kB), `test` **123개** 통과(저장 흐름 파일에 5개 추가: B1 문구 1, 글자 고치기 4), `run lint`·`format` 통과. 테스트는 모두 첫 실행에 통과했다.

디자이너 결정(`reading/design/decisions.md` D-E8·D-E9, 2026-11-28)을 그대로 구현했다. 17절 표의 "B3 안내 문구"·"권한 묻는 시점" 행에 적은 디자이너 확인 후보 두 개가 이 조각으로 닫혔다.

| 항목 | 시안·결정 | 구현 | 메모 |
| --- | --- | --- | --- |
| B3 아래 버튼 | "다음"(주 버튼) + "글자 고치기"(약한 버튼, `.btn.ghost`) | `CaptureSelectScreen`: TDS `FixedBottomCTA`(주 버튼 하나뿐) 대신 B2·B4 와 같은 아래 고정 자리에 `Button`(primary) + `Button`(weak·dark) 두 개. 세 화면이 각자 갖고 있던 고정 CSS 를 `screenStyles.fixedBottom` 하나로 모았다. B3 본문 아래 여백은 버튼 둘 높이만큼 200px | "다음"은 고른 글이 없거나 2,000자 초과면 비활성(그대로). "글자 고치기"는 고른 글이 없어도 눌린다(빈 B3m 이 열림, 막다른 곳 없음) — 2,000자 초과일 때만 비활성(B3m 입력칸 `maxLength` 가 글을 조용히 잘라 버리기 때문. 조각을 줄이라는 안내가 보이는 중) |
| 글자 고치기 → B3m | 고른 글이 채워진 B3m, 저장 시 inputType 은 PHOTO/SCREENSHOT 유지 | `CaptureWriteState` 에 `inputType?: InputType` 추가. B3 가 `{ text: 고른 글, inputType }` 을 넘기고, `CaptureWriteScreen` 은 들어올 때 한 번 읽어(`useState` 초기값) "다음"에서 `CaptureDraft.inputType` 으로 그대로 보낸다. 값이 없거나 이상하면 MANUAL. B4 뒤로 ‹ 도 `inputType` 을 함께 돌려줘 왕복해도 바뀌지 않는다 | 새 화면 없음(결정대로). B3m 뒤로 ‹ 는 그대로 B1(고친 글은 사라진다 — 결정 "B3 로 되돌리면 고친 글이 사라져 혼란"과 같은 선택) |
| B3m 에서 온 B4 의 뒤로 ‹ | — | B3m 으로(글·inputType 유지). B3 로 돌아가지 않는다(`CaptureDraft.select` 를 넘기지 않음) | 되돌아간 B3 에는 고친 글이 없어 더 혼란(추정) |
| B3 빈 상태 "직접 쓸게요" | 결정에 언급 없음 | 그대로 **MANUAL** (state 없이 B3m). 읽은 글자가 하나도 없어 사진에서 온 글이 아니다 | 디자이너·대표가 다르게 보면 한 줄 수정 |
| B1 작은 글 | "카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요." | 같음(`CaptureMethodScreen`, 한 `<p>`) | 2절 B1→카메라 행의 옛 문구("책 페이지를 찍어…")는 설계 이력으로 두고 구현 문구는 이 표를 따른다. `sdk/camera.ts` 의 `takePhoto` 주석도 "B1 작은 글이 안내를 맡는다"로 고쳤다 |

**테스트(`src/app/CaptureFlow.test.tsx`)**: (1) 사진 → B3 → 글자 고치기 → B3m 입력칸에 형광펜 줄이 들어 있음 → 글자 덧붙여 → 책 없이 저장 → `fakeApi.createQuote` 가 받은 요청이 `{ text: 고친 글, inputType: 'PHOTO' }` (2) 앨범 → 글자 고치기 → B4 뒤로 ‹ → B3m 에 고친 글 유지 → 저장 요청이 `SCREENSHOT`, 이어서 B3m 뒤로 ‹ 가 B1 (3) B1 직접 쓰기로 온 B3m 은 MANUAL (4) 표시 구간이 없어도 글자 고치기가 눌려 빈 B3m 이 열림 (5) B1 작은 글이 한 단락이고 옛 설계 문구가 없음. 요청 본문 확인은 `vi.spyOn(fakeApi, 'createQuote')` — 화면에는 inputType 이 보이지 않아서.

**확인 못한 것(실기기)**: B3 아래 버튼 두 개가 iOS 홈 인디케이터·키보드와 겹치지 않는지(B4 와 같은 CSS, `device-check.md` 1번과 같은 사정), 약한 버튼의 색이 토스 다크 모드에서 바탕과 구분되는지. 17절의 (1)~(5)는 그대로다.

## 9. 출처 (2026-11-23 확인. ★ 표시는 D-E1a에서 2026-11-24에, ☆ 표시는 D-E1b에서 2026-11-25에 다시 열어 원문 확인)

- ☆ 외부 URL 열기 https://developers-apps-in-toss.toss.im/documentation/common/screen/open-url (`openURL(url: string): Promise<any>`, web-framework import. 최소 버전 없음)
- ☆ WebView 속성 https://developers-apps-in-toss.toss.im/documentation/integration/props (`webView` 하위 속성 6개, 2.x `webViewProps`와 같음)
- ☆ 운영 가이드 — 피처 주소 https://developers-apps-in-toss.toss.im/guide/operation/function ("라우터 경로를 피처 주소와 매핑해요", `<Route>` 예시. React Router 이름 없음)
- ☆ TDS Colors https://tossmini-docs.toss.im/tds-mobile/foundation/colors/ (다크 모드 문장 없음)
- ☆ 2026-11-25에 다시 연 기존 문서: camera(최소 버전·`maxWidth` 축 없음), album(`fetchAlbumItems` 권한 이름 없음, `maxWidth` "최대 폭"), smart-message(최소 버전 없음), toss-login(import 원문), permission.md(권한 표·Web API 문장), sdk-3.x(`permissions: []`, `brand` 삭제, 롤백 불가), TDS 시작·목차(Chip 없음, `react@^18`)

- ★ 개발자센터 getting-started https://developers-apps-in-toss.toss.im/documentation/integration/getting-started (iframe 금지·YouTube 예외, WebView/RN 추천 용도)
- ★ SDK 3.x 마이그레이션 https://developers-apps-in-toss.toss.im/documentation/integration/sdk-3.x (TDS 2.4.1 고정, `apps-in-toss.config.ts`, `brand` 삭제. **RN 언급 없음**)
- ★ WebView 튜토리얼 https://developers-apps-in-toss.toss.im/ai-vibe-coding/tutorials/webview (`AIT` 버튼, TDS 설치 명령, permissions 예시)
- ★ 권한 https://developers-apps-in-toss.toss.im/documentation/common/permission.md ("일반적인 웹 API 사용은 제한하지 않아요")
- 카메라 https://developers-apps-in-toss.toss.im/documentation/common/permission/camera
- 앨범 https://developers-apps-in-toss.toss.im/documentation/common/permission/album
- 화면 이벤트(backEvent) https://developers-apps-in-toss.toss.im/documentation/common/screen/event
- ★ 스마트 발송·알림 동의 https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message (에러 코드 `UNSUPPORTED_APP_VERSION`·`NOTIFICATION_AGREEMENT_FAILED`·`TERMS_DISAGREED_MEMBER`, 승인 전 테스트 발송 불가) , 콘솔 가이드 https://developers-apps-in-toss.toss.im/guide/marketing/smart-message
- 공유 링크 https://developers-apps-in-toss.toss.im/documentation/common/growth/share/miniapp-share-link (R6에서 확인)
- ★ 광고 TossAds https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/tossads (5.241.0, 콜백 에러 전달. "웹뷰 환경이 아닌 곳" 문장 없음) , ★ GoogleAdMob https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/ads/googleadmob.loadappsintossadmob (`loadAppsInTossAdMob`만. "토스앱 웹뷰 환경이 아닌 곳에서 호출하면 호출 시점에 에러" 문장은 여기)
- 토스 로그인 https://developers-apps-in-toss.toss.im/documentation/common/authentication/toss-login
- 사용자 식별 https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user , https://developers-apps-in-toss.toss.im/api/en/user-key
- TDS Mobile https://tossmini-docs.toss.im/tds-mobile/ , https://tossmini-docs.toss.im/tds-mobile/start/
- 블로그: SDK 3.x 신규 등록 제한 https://toss.im/apps-in-toss/blog/update-26-09-23 , 기한 연장 https://toss.im/apps-in-toss/blog/update-26-09-10 , ★ SDK 2.x 종료·RN 전환 https://toss.im/apps-in-toss/blog/update-26-11-18 (2026-11-18 게시. **RN이 SDK 3.x를 지원하지 않는다는 유일한 근거**) , 사업자 등록 https://toss.im/apps-in-toss/blog/business-registration-deferral-guide
- 내부: [기획 v0.2](../planning/concept.md), [서버 설계 v0.1](backend-design.md), [R6](../research/r6-return-loop.md), [시안 v0.1](../design/mockups/prototype.html)
