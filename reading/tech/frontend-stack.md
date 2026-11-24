# 독서 앱 프론트엔드 설계 v0.1 — 앱인토스 개발 방식

- 작업: D-E1 · 작성: 프론트엔드 · 상태: 비평가 승인(2026-11-23), 출처 정정 D-E1a 반영(2026-11-24)
- 입력: [기획 v0.2](../planning/concept.md) 4절, [서버 설계 v0.1](backend-design.md) 6절, [재방문 조사 R6](../research/r6-return-loop.md), [모바일 시안 v0.1](../design/mockups/prototype.html), 루트 README 기술 스택
- 표시: **(확인)** 공식 문서에서 직접 확인 · **(검색 요약만 확인)** 검색 결과 요약으로만 봄 · **(추정)** 문서에 없어 판단한 것 · **확인 못함** 공식 문서에서 찾지 못함
- 모든 URL의 확인 날짜는 **2026-11-23**이다 (D-E1a에서 다시 연 문서는 **2026-11-24**로 따로 표시). 공식 개발자센터는 https://developers-apps-in-toss.toss.im , 공식 블로그는 https://toss.im/apps-in-toss/blog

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
- `iframe` 사용 불가. "iframe을 사용하면 앱인토스 기능이 정상 동작하지 않고, 내부 보안 심사에서도 반려돼요." 예외는 YouTube 영상 삽입 용도만 (확인, 2026-11-24, https://developers-apps-in-toss.toss.im/documentation/integration/getting-started ). 우리 앱에는 YouTube가 없으므로 해당 없음. 외부 임베드(책 소개 등)는 `openURL` 같은 SDK 함수를 써야 한다 — 함수 세부는 **확인 못함** (문서 존재만 검색에서 봄: https://developers-apps-in-toss.toss.im/documentation/common/screen/open-url ).
- 토스 앱 최소 버전은 함수마다 다르다. `fetchAlbumItems`는 5.261.0(확인), `TossAds` 5.241.0(확인), `openCamera`·`requestNotificationAgreement`·`appLogin`은 **확인 못함**. 모두 `isSupported()`로 먼저 확인하고 안 되면 대안을 보인다 (2절 표).

## 2. 핵심 흐름 화면별 SDK 기능·권한

화면 이름은 시안 v0.1 기준. 권한은 `apps-in-toss.config.ts`의 `permissions`에 선언한다 (문서 본문은 `granite.config.ts`로 적혀 있으나 SDK 3.x 마이그레이션 문서가 `apps-in-toss.config.ts`로 이름을 바꾸라고 안내한다. 확인: sdk-3.x 문서. 권한 키 이름은 같다고 보되, 3.x 설정 파일에서 `permissions` 키가 그대로인지는 WebView 튜토리얼의 예시(`photos`/`read`, `microphone`/`access`)로 확인했다).

| 화면 | SDK 기능 | 선언 권한 | 사용자에게 묻는 시점 | 안 될 때 대안 | 출처 (2026-11-23) |
| --- | --- | --- | --- | --- | --- |
| 진입(모든 화면) | `User.createAnonymousKeyAuthCode()` → 서버가 anonKey 교환 (서버 설계 3절) | 없음 | 묻지 않음. 로그인·동의 없이 발급 (확인) | 실패하면 "잠시 후 다시" 화면. 로컬 전용 모드는 만들지 않는다 (추정: 데이터가 서버에만 있음) | https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user , https://developers-apps-in-toss.toss.im/api/en/user-key |
| D4 설정 "토스 로그인(준비 중)" | `appLogin()` → `{ authorizationCode, referrer }` → 서버가 `generate-token`(mTLS). 인가 코드 10분·1회, 액세스 토큰 1시간 (확인) | 없음 | 사용자가 누를 때. 첫 로그인 때 콘솔에 등록한 약관 화면 (확인) | **MVP에서는 버튼을 숨긴다.** 사업자 등록이 먼저 필요 (확인, README 창업자 조건). WebView import 경로는 문서에 명시 없음 — 예제가 `@apps-in-toss/web-framework`를 쓰는 것으로 추정 | https://developers-apps-in-toss.toss.im/documentation/common/authentication/toss-login |
| B1 → 카메라 | `openCamera({ base64, maxWidth })` → `Promise<{ id, dataUri }>`. `maxWidth` 기본 1024 (확인). `openCamera.getPermission()` → `allowed`/`denied`/`notDetermined`, `openCamera.openPermissionDialog()` (확인). 거부 시 `OpenCameraPermissionError` (확인) | `{ name: 'camera', access: 'access' }` (확인) | B1에서 "사진" 선택 직후. 그 전에 우리 안내 문구 1줄 ("책 페이지를 찍어 글자를 읽어요. 사진은 저장하지 않아요") | `denied`면 "앨범에서 고르기"와 "직접 쓰기(B3m)"를 보인다. OS 설정 거부(`osPermissionDenied`)는 설정 안내 | https://developers-apps-in-toss.toss.im/documentation/common/permission/camera , https://developers-apps-in-toss.toss.im/documentation/common/permission.md |
| B1 → 앨범(스크린샷) | `fetchAlbumItems({ types: ['PHOTO'], maxCount: 1, maxWidth, base64 })` → `AlbumItemResponse[]` (`id`, `dataUri`, `type`). 취소 시 `[]` (확인). 에러 `NOT_ALLOWED`, `INVALID_REQUEST`, `INVALID_DATA`, `UNSUPPORTED_APP_VERSION`(토스 5.261.0 미만) (확인) | `{ name: 'photos', access: 'read' }` (확인. 문서 표는 `fetchAlbumPhotos` 기준이며 `fetchAlbumItems`도 같은 권한을 쓴다고 추정) | B1에서 "스크린샷" 선택 직후 | `UNSUPPORTED_APP_VERSION`이면 구버전 함수 `fetchAlbumPhotos`로 재시도 (확인: 문서가 두 함수를 모두 제공). 그래도 안 되면 B3m | https://developers-apps-in-toss.toss.im/documentation/common/permission/album |
| B2 글자 추출 | SDK 없음. `POST /api/captures` (서버 설계 5절) | 없음 | — | 실패·시간 초과(10초) → B3m 직접 쓰기 (시안 메모와 같음) | — |
| B3 문장 고르기 | SDK 없음. 터치 드래그 범위 선택은 자체 구현 (TDS에 없음) | 없음 | — | 드래그가 어려운 사용자용으로 문장 단위 탭 선택을 함께 둔다 (추정) | — |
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
  webView: {},                             // iOS 스와이프 뒤로가기 등 (검색 요약만 확인: integration/props)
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
| 없는 것 (직접 만든다) | **Chip**(시안 A4 시각 선택, B4 최근 책) — 목차에 없음 (확인). 글귀 카드(명조·종이색), B3 드래그 범위 선택, C3·D2 타임라인 | 같은 문서 |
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
    components/ QuoteCard(명조·종이색), RangePicker(B3), Timeline(C3·D2), Chip
    fonts/      명조 서브셋 woff2
```

- **화면 이동**: WebView는 "프로젝트에 설정한 웹 라우터(예: React Router) 규칙을 그대로 따른다" (검색 요약만 확인; 원문 페이지 미열람). 따라서 **React Router**를 쓰되, 개발 시작 때 해당 문서를 열어 확정한다. 딥링크 `intoss://{appName}/today?quoteId=…`를 라우트 `/today`에 매핑한다. 뒤로가기는 `backEvent`(2절 표)로 입력 중 화면만 보호한다.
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

## 8. 확인 못한 것 · 대표가 정할 것

| 구분 | 내용 |
| --- | --- |
| 확인 못함 | `openCamera`·`requestNotificationAgreement`·`appLogin`의 최소 토스 앱 버전 |
| 확인 못함 | `maxWidth`가 가로 폭인지 장축인지, 브리지 base64 크기 상한 |
| 확인 못함 | WebView 라우팅 안내 원문 (검색 요약만), `webView` 설정 속성 목록 (`integration/props`) |
| 확인 못함 | TDS 다크 모드 지원, TDS가 `AIT` 버튼 로컬 브라우저에서 보이는지, React 19 호환 |
| 확인 못함 | `showAppsInTossAdMob` 함수 존재 여부, 전면·보상형 광고 SDK (GoogleAdMob 문서에는 `loadAppsInTossAdMob`만 있음, 2026-11-24) |
| 확인 못함 | TossAds 배너를 토스 앱 밖 브라우저에서 호출했을 때의 동작 (GoogleAdMob 문서에만 "에러 발생" 문장이 있음) |
| 추정 | "일반 Web API는 권한 선언 없이 쓸 수 있다" — permission.md는 "제한하지 않아요"까지만 말한다 |
| 추정 | 보상형 광고 제외 — 기획 7절은 전면 동영상 광고만 제외한다. 대표 결정 후보 |
| 확인 못함 | 3.x 설정 파일(`apps-in-toss.config.ts`)에서 `permissions` 키의 정확한 형식 (튜토리얼 예시로만 봄) |
| 대표가 정할 것 | 칩(A4·B4)을 TDS 컴포넌트로 바꿀지 직접 만들지 — 디자이너와 함께 |
| 대표가 정할 것 | 앱 이름(`appName`) — 콘솔 등록 이름과 딥링크 키가 된다. 바꾸기 어렵다 |
| 대표가 정할 것 | 개발 단계를 열 때: Node·npm 설치 확인, 허용 목록에 `npm`, `npx ait` 추가 (inbox 제안 예정) |

## 9. 출처 (2026-11-23 확인. ★ 표시는 D-E1a에서 2026-11-24에 다시 열어 원문 확인)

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
