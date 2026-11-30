# 문장일기 미니앱 — 대표 실기기 확인 체크리스트 v0.1

- 작업: D-I5f (+D-I23) · 작성: 프론트엔드 · 날짜: 2026-11-27
- 목적: 하네스는 토스 앱 안에서 미니앱을 실행할 수 없다. 코드·테스트(jsdom)로는 확인했지만 **실기기(토스 앱 WebView)에서만 알 수 있는 것** 8가지를 대표가 눌러 보고 결과를 알려 주면, 프론트가 다음 조각에서 고친다.
- 준비: 콘솔에 번들 업로드(`reading/web/sentence-diary.ait`, `web-npm.sh run build`가 만든다) → 콘솔 QR → 토스 앱. 콘솔 조작은 대표가 한다. 번들 환경 변수는 서버 모드(`VITE_API_BASE_URL`에 서버 주소, `VITE_AUTH_CODE_SOURCE` 비움 또는 `sdk`, `VITE_NOTIFICATION_TEMPLATE_CODE`에 콘솔 승인 템플릿 코드)여야 7·8번을 볼 수 있다. 서버가 아직 없으면 가짜 모드(`VITE_API_BASE_URL` 비움)로 1~6번만 본다.
- 표기: **(확인)** 코드·테스트·공식 문서로 확인한 사실 · **(추정)** 코드만 보고 짐작한 것, 실기기에서 다르게 나올 수 있음
- 결과 보고는 `docs/inbox.md`가 아니라 `reading/evidence/` 또는 이 파일 아래 "결과" 절에 한 줄씩 적어 주면 된다. 가능하면 **기기(iPhone/Android 기종)·토스 앱 버전·스크린샷**을 함께.

## 1. 확인 항목 8가지

| # | 무엇을 어떻게 눌러 보나 | 정상이면 무엇이 보이나 | 이상하면 무엇을 알려 달라 |
| --- | --- | --- | --- |
| 1 | **B3m·B4 하단 고정 버튼과 iOS 키보드.** 홈 "+ 문장 저장" → 직접 쓰기(B3m)에서 **먼저 입력칸을 눌러 키보드를 띄운 채** 아래 "다음" 버튼(TDS `FixedBottomCTA`)이 어디에 있는지 본다 → 문장 적고 다음 → B4(어느 책의 문장이에요?)에서 **검색칸**, 아래 **쪽수 (선택)** 칸을 차례로 눌러 키보드를 띄운다. iPhone에서 특히 (B3m 단계는 2026-11-30 D-E12 디자이너 추가 — `reading/design/b4-check.md` 1.3) | B3m: 키보드가 올라와도 적는 칸이 보이고 "다음"이 키보드 위에 붙어 있거나 키보드 뒤로 깔끔히 숨는다(둘 중 어느 쪽인지가 답). B4: 키보드가 올라와도 적는 칸이 보이고, 맨 아래 "책 없이 저장할게요" 버튼이 **키보드 위로 겹쳐 입력칸을 가리지 않는다**. 키보드를 내리면 버튼이 다시 맨 아래에 붙어 있고 홈 인디케이터와 겹치지 않는다 | (가) 버튼이 키보드 바로 위에 떠서 입력칸·목록을 가린다 (나) 버튼이 키보드 뒤로 숨거나 화면 밖으로 밀린다 (다) 키보드를 내린 뒤 버튼 위치가 어긋난다 — B3m인지 B4인지, 어느 칸을 눌렀을 때인지와 스크린샷 |
| 2 | **B1 ListRow 포커스·터치.** 홈 "+ 문장 저장" → B1(어떻게 넣을까요?)에서 카드 줄 3개(사진으로 찍기·앨범에서 고르기·직접 쓰기)를 하나씩 **가볍게 탭**한다. 줄의 **왼쪽 아이콘·오른쪽 화살표 끝**도 눌러 본다. Android에서는 TalkBack, iOS에서는 VoiceOver를 켜고 줄을 한 번 더 지나가 본다 | 줄 어디를 눌러도 다음 화면으로 간다(사진으로 찍기는 **토스 카메라**가, 앨범에서 고르기는 **토스 앨범 선택 창**이 바로 열린다 — 처음이면 그 전에 권한 창. 직접 쓰기는 입력칸). 사진·앨범을 고르면 "글자를 읽고 있어요"를 잠깐 거쳐 B3(남길 문장을 눌러 주세요)로 간다. 가짜 모드 번들에서는 카메라·앨범이 열리지 않고 바로 B3(윤동주 「새로운 길」 네 줄, 둘째 줄 파랗게)로 간다. 누를 때 줄이 눌린 색으로 잠깐 바뀐다. 보조 기술이 줄을 "버튼"으로 읽고 두 번 탭하면 이동한다 | (가) 끝부분을 눌렀는데 반응이 없다 (나) 눌린 표시가 없거나 두 번 눌러야 간다 (다) 보조 기술이 줄을 읽지 못하거나 두 번 탭해도 이동하지 않는다 (라) 스크롤하려다 줄이 눌린다 |
| 3 | **A5 알림 동의 창.** 처음 사용자 흐름으로 들어간다: 설정(D4) → "내 문장 모두 지우기" → 모두 지우기 → A1 → "곱씹어 보기" → A2 → A3 → 저장 방법 아무거나(직접 쓰기 권장) → 문장 저장 → B5 완료 → A4(문장이 언제 돌아오면 좋을까요?) → **"받을게요"** | 토스 앱이 띄우는 **알림 동의 창**(미니앱 화면이 아닌 토스 모양)이 아래에서 올라온다. 동의하면 홈으로 가고 설정(D4)에 "매일 오전 7:30"으로 켜져 있다. 창에서 거절하면 A4에 남고 "알림 없이도 쓸 수 있어요…" 한 줄이 보인다. 그 뒤 "괜찮아요"로 홈에 가면 홈 아래에 찜하기 안내가 보인다 | (가) 창이 뜨지 않고 바로 홈으로 간다 또는 바로 문구만 보인다 — 어떤 문구인지 그대로 (나) "이 토스 앱 버전에서는 알림을 켤 수 없어요" (다) "토스 앱의 알림 동의가 꺼져 있어요…" (라) "알림 설정을 잠시 처리할 수 없어요" (= 템플릿 코드 문제일 가능성) (마) 창은 떴는데 동의 뒤 설정이 꺼져 있음 |
| 4 | **알림 재켜기 시 동의 창 재노출.** 3번에서 동의한 뒤 설정(D4) → 알림 스위치를 **꺼서** "꺼져 있어요"가 되면 → 스위치를 다시 **켠다**. 그 다음 "돌아올 시각 바꾸기 ›"에서 시각을 바꿔 "저장"도 눌러 본다 | 다시 켤 때 **동의 창이 다시 뜨거나**(토스가 `newAgreement`로 답) **창 없이 바로 켜진다**(토스가 `alreadyAgreed`로 답) — **둘 중 어느 쪽이 나오는지가 이 항목의 답**이다. 둘 다 정상 범위다. 어느 쪽이든 끝나면 "매일 오전 7:30"으로 켜지고, 시각 바꾸기 저장 뒤에는 바꾼 시각이 보인다 | (가) 어느 쪽이었는지 (창 다시 뜸 / 바로 켜짐) (나) 켜지지 않고 문구가 보인다 — 문구 그대로 (다) 스위치가 켜졌다가 되돌아간다 (라) 토스 앱 "전체 → 설정 → 알림 → 서비스별 알림"에서 문장일기가 꺼져 있을 때 켜면 어떻게 되는지 |
| 5 | **첫 화면 진입 주소.** 토스 앱에서 미니앱을 **처음** 연다(콘솔 QR 또는 검색). 그 다음 미니앱을 완전히 닫고 다시 연다. 가능하면 콘솔에서 피처 주소를 `/today`로 하나 등록해 `intoss://sentence-diary/today`(appName은 콘솔 등록 이름)로도 열어 본다 | 아무 문장도 없는 새 사용자는 **A1 첫 화면**(예시 문장 + "곱씹어 보기")이 바로 보인다. 문장이 있는 사용자는 **홈(D1)**. `/today`로 열면 **C1 오늘의 문장**(돌아온 문장이 없으면 "오늘 돌아온 문장이 없어요" + 홈으로) | (가) 흰 화면·"문장일기를 여는 중"에서 멈춤 (나) 홈이 아니라 다른 화면이 먼저 뜬다 (다) `/today`로 열었는데 홈이 뜬다(딥링크가 라우트로 안 들어옴) (라) 주소창 같은 것이 보이거나 뒤로가기가 미니앱을 통째로 닫는다 |
| 6 | **WebView localStorage 유지.** 3번처럼 A4까지 가서 "괜찮아요"로 홈에 도착(문장 1개 있음). 그 다음 (ㄱ) 미니앱을 닫고 다시 열기 (ㄴ) 토스 앱을 완전히 종료(앱 스위처에서 밀어 끄기) 후 다시 열기 (ㄷ) 하루 뒤 다시 열기. 서버 모드면 **문장을 모두 지운 새 사용자**로도 같은 3번을 반복 | (ㄱ)(ㄴ)(ㄷ) 모두 **홈이 바로 열리고** A1로 돌아가지 않는다. 서버 모드에서는 "여는 중"이 아주 짧고(저장된 세션 재사용) 설정의 알림 상태가 그대로다. 문장을 모두 지운 직후에는 A1로 간다 | (가) 다시 열 때마다 A1이 뜬다(= 첫 화면 끝낸 표시가 안 남음) (나) 서버 모드에서 다시 열 때마다 "여는 중"이 길다 또는 문장이 비어 있다(= 세션이 매번 새로 발급되고 새 사용자가 됨) (다) (ㄱ)은 되는데 (ㄴ)이 안 됨 — 어느 단계에서 깨졌는지 |
| 7 | **`createAnonymousKeyAuthCode` 동작** (서버 모드만). 서버를 띄우고 번들을 서버 모드로 만들어 미니앱을 처음 연다. 서버 로그에서 `POST /api/session`을 함께 본다 | "문장일기를 여는 중"이 잠깐 보인 뒤 A1 또는 홈이 열린다. 서버 로그에 `POST /api/session` 201과 anonKey 길이(서버가 길이만 남긴다), 토스 앱을 지우고 다시 설치해도 **같은 사용자**(문장이 그대로)인지 | (가) "잠시 후 다시 열어 주세요 / 문장일기에 연결하지 못했어요"가 뜬다 — 다시 시도를 눌러도 같은지, 서버 로그에 요청이 왔는지(안 왔으면 인증 코드 발급 실패, 왔으면 교환 실패) (나) 서버 로그의 anonKey 길이(255 넘으면 서버가 502로 거절) (다) 재설치 뒤 새 사용자가 됨(= anonKey가 바뀜) |
| 8 | **실제 WebView 401 재발급(순차·근접 동시)** (서버 모드만). 미니앱을 연 채 서버 DB의 `sessions`를 비우고(또는 서버 재시작으로 세션을 날리고) 미니앱으로 돌아와 (ㄱ) **홈 → 오늘의 문장(C1) → 곱씹기(C2)** 로 간다 — C2는 `GET /api/today` 응답 뒤 `GET /api/quotes/{id}/prompt`를 **이어서** 부른다 (ㄴ) 다시 세션을 비운 뒤 **홈 → + 문장 저장 → 직접 쓰기 → 다음(B4)** 으로 가서 **바로 검색칸에 글자를 친다** — B4는 열릴 때 `GET /api/books/recent`, 글자를 친 뒤 250ms에 `GET /api/books?query=`를 부르므로 가장 가까운 "거의 동시" 요청이다. 지금 코드에는 **한 순간에 요청 두 개를 함께 내는 화면이 없다** | 화면이 **오류 없이** 그대로 열린다(첫 401 → 새 세션 → 재시도, 뒤 요청은 새 토큰으로 200). 서버 로그에 `POST /api/session`이 (ㄱ)(ㄴ) 각각 **한 번만** 찍힌다. 사용자는 아무것도 느끼지 못한다 | (가) "잠시 후 다시 열어 주세요"가 뜬다 (나) 서버 로그에 `POST /api/session`이 짧은 시간에 2번 이상 (다) B4의 최근 책·검색 결과 중 하나만 "다시 시도"가 보인다 (라) 홈으로 돌아갔을 때 A1로 간다(세션은 새로 받았는데 사용자가 바뀜) |

## 2. 항목별 근거 — 코드·문서에서 확인한 사실과 추정

### 1. B4 하단 고정 버튼과 iOS 키보드

- **(확인)** 버튼은 TDS `FixedBottomCTA`가 아니라 자체 CSS `position: fixed; bottom: 0; padding-bottom: calc(22px + env(safe-area-inset-bottom))`이다. 시안 `.btn.ghost` 모양을 맞추려고 TDS 대신 `Button(weak·dark)`을 고정했다 — `reading/web/src/screens/CaptureBookScreen.tsx` `bottom` 스타일, 설계 `reading/tech/frontend-stack.md` 12절 "B4 아래 '책 없이 저장할게요'" 행.
- **(확인)** 입력칸은 TDS `TextField`가 아니라 자체 `components/TextInput`(jsdom에서 TDS TextField가 깨짐, frontend-stack.md 8.2 T6). 쪽수 칸은 `type="number" inputMode="numeric"`.
- **(추정)** iOS Safari/WKWebView는 키보드가 올라오면 `position: fixed` 요소를 **보이는 영역(visual viewport) 기준으로** 다시 놓아 키보드 바로 위에 띄우는 경우가 많다 → 버튼이 입력칸을 가릴 수 있다. 토스 앱 WebView의 키보드 처리(화면 크기를 줄이는지, 덮는지)는 공식 문서에서 찾지 못했다(확인 못함). 같은 화면의 TDS `FixedBottomCTA`(A4 "받을게요")는 TDS가 키보드를 고려할 수 있으나 그 동작도 확인 못함.
- **(확인)** jsdom 테스트(`src/app/CaptureFlow.test.tsx`)는 레이아웃을 재지 않으므로 이 문제는 테스트로 잡을 수 없다.
- 이상이면 고칠 방향(추정): 키보드가 떴을 때(`visualViewport` 높이 변화 또는 입력칸 `focus`) 고정 버튼을 숨기거나 `position: sticky`로 바꾸고, 쪽수 칸 아래에 여백을 둔다. 시안 `reading/design/mockups/prototype.html` B4(`data-s="B4"`, 330행 근처)는 키보드 상태를 그리지 않았다.

### 2. B1 ListRow 포커스·터치

- **(확인)** B1 카드 줄은 `components/MethodOptions.tsx`에서 TDS `ListRow as="div" onClick={m.go} withArrow`로 만들고, 바깥 `li`에 회색 둥근 카드 CSS를 입혔다(`ScreenHeader`·`heading`는 `CaptureMethodScreen.tsx`). A3(첫 저장 권하기)도 같은 컴포넌트를 쓴다.
- **(확인)** 테스트(`CaptureFlow.test.tsx`, `WelcomeFlow.test.tsx`)는 `userEvent.click`으로 줄을 눌러 이동을 확인한다 — 마우스 클릭 이벤트만 검증했고, 터치·키보드 포커스·`role`은 검증하지 않았다.
- **(추정)** TDS `ListRow`에 `onClick`을 주면 TDS가 내부에서 `role="button"`·`tabIndex`·눌림 색을 넣어 줄 것으로 보고 직접 넣지 않았다. **그렇지 않으면** 보조 기술이 줄을 버튼으로 읽지 못하고, 외부 키보드·스위치 접근에서 포커스가 가지 않는다. 컨테이너 밖에서는 TDS 타입·구현을 못 봐서 확인 못함(frontend-stack.md 13절 "TDS Switch" 행과 같은 사정).
- **(추정)** `li` 카드가 `overflow: hidden`이라 TDS의 눌림 효과(배경색 변화)가 카드 안에서만 보여야 정상. 눌림 효과가 카드 모서리 밖으로 나오거나 아예 없으면 알려 달라.
- 참고: 홈 최근 문장 줄·D3 책 줄·D4 설정 줄도 같은 `ListRow onClick` 패턴이라 B1 결과가 그대로 적용된다.
- **(확인, 2026-11-29 갱신)** 사진·앨범 줄은 D-I32(2026-11-28)부터 "준비 중" 안내가 아니라 실제로 B2(`CapturePhotoScreen`)에서 `Device.openCamera`/`Device.getAlbumItems`를 바로 부른다(`lib/imageFlow.ts` → `sdk/camera.ts`·`sdk/album.ts`). 서버 모드면 사진을 `POST /api/captures`로 올리고 결과로 B3가 열린다. 가짜 모드(`VITE_API_BASE_URL` 비움)면 `fake/fakeImage.ts`가 1×1 JPEG를 바로 돌려주고 `fakeApi.createCapture`가 고정된 네 줄을 준다 — 즉 가짜 모드에서는 **권한 창이 뜨지 않는 것이 정상**이다. (추정) 서버 모드에서 권한 창이 B1이 아니라 B2에 들어간 직후에 뜨는 것도 정상(B1 작은 글이 그 전 안내).
- **(확인)** B1 작은 글은 "카메라와 앨범 권한은 처음 쓸 때 한 번만 물어봐요. 사진은 글자를 읽는 데만 쓰고 저장하지 않아요."(D-I33). 이 두 문장이 한 단락으로, 세 줄 카드 아래에 보여야 한다.

### 3. A5 알림 동의 창

- **(확인)** A4 "받을게요" → `lib/notificationFlow.askNotificationAgreement()` → `sdk/notification.ts requestNotificationAgreement()` → SDK `Notification.requestAgreement({ options: { templateCode }, onEvent, onError })`. 결과 `newAgreement`/`alreadyAgreed` → `agreed`, `agreementRejected` → `rejected`(문구 "알림 없이도 쓸 수 있어요…"), 에러 `TERMS_DISAGREED_MEMBER` → "토스 앱의 알림 동의가 꺼져 있어요…", `UNSUPPORTED_APP_VERSION` → "이 토스 앱 버전에서는…", 그 밖(템플릿 코드 오류 `NOTIFICATION_AGREEMENT_FAILED` 포함) → "알림 설정을 잠시 처리할 수 없어요" — `reading/web/src/sdk/notification.ts`, 화면 `screens/WelcomeTimeScreen.tsx`. 근거 문서 https://developers-apps-in-toss.toss.im/documentation/common/growth/smart-message (2026-11-25 확인).
- **(확인)** 동의하면 `PUT /api/settings/notification {enabled:true, notifyTime}` 뒤 첫 화면 끝낸 표시를 남기고 홈으로. 거절·오류는 A4에 남는다. "괜찮아요"는 창 없이 "물어봤음"만 남겨 홈 찜하기 안내가 보인다(`lib/notificationAsk.ts`, `screens/HomeScreen.tsx`).
- **(확인)** 가짜 모드(`VITE_API_BASE_URL` 비움)에서는 `fake/fakeNotification.ts`가 **창 없이 바로 동의**로 답하므로 **가짜 모드 번들로는 이 항목을 볼 수 없다**. 서버 모드에서만 실제 SDK를 부른다(`notificationFlow.ts`의 `resolveApiMode() === 'fake'` 분기).
- **(확인)** 템플릿 코드는 환경 변수 `VITE_NOTIFICATION_TEMPLATE_CODE`. 비어 있으면 SDK를 부르지 않고 바로 `failed`("알림 설정을 잠시 처리할 수 없어요"). 공식 문서: 템플릿 코드는 `{appName}-`로 시작하고 **문구 검수 승인 전에는 테스트 발송도 안 된다** → 콘솔에서 템플릿을 먼저 신청해야 한다(frontend-stack.md 2절 A4·A5 행).
- **(추정)** 창의 모양·위치(바텀시트인지 전체 화면인지)는 토스가 그린다. 시안 A5(`prototype.html` `data-s="A5"`, 469행 근처)는 "모양은 예시"다.
- **(확인)** SDK `Notification.requestAgreement.isSupported()`가 없거나 false면 `unavailable`. 타입 정의에 `isSupported`가 있는지는 런타임 `typeof`로만 본다.

### 4. 알림 재켜기 시 동의 창 재노출

- **(확인)** D4 스위치를 켤 때와 "돌아올 시각 바꾸기"에서 꺼진 상태로 저장할 때 **항상** `askNotificationAgreement()`를 다시 부른다 — `screens/SettingsScreen.tsx` `toggle()`, `screens/NotifyTimeScreen.tsx`. 서버가 `notify_agreed_at`을 새로 적어야 하기 때문(`reading/tech/backend-design.md` 3.1절).
- **(확인)** 토스가 `alreadyAgreed`("이미 동의된 상태로, 추가 동의 없이 결과가 반환된 경우")를 주면 어댑터는 `agreed(reagreed:false)`로 처리하고 창 없이 켠다. `newAgreement`면 `reagreed:true`. 두 경우 모두 서버에는 `enabled:true`를 보낸다.
- **(확인 못함)** 한 번 동의한 사용자에게 토스가 창을 **다시 띄우는지**(`newAgreement`)·**바로 답하는지**(`alreadyAgreed`)는 공식 문서에 없다. `sdk/notification.ts` 머리말과 frontend-stack.md 11절 "알림 재켜기 때 동의 창" 행에 "토스 앱 실측으로만 확인 가능"으로 적혀 있다. **이 항목은 어느 쪽이든 동작하지만, 어느 쪽인지 알아야 설정 문구("다시 켜면 동의 창이 뜰 수 있어요")를 쓸지 정할 수 있다.**
- **(추정)** 사용자가 토스 앱 설정에서 서비스별 알림을 끈 뒤 D4에서 켜면, 토스는 `alreadyAgreed`를 줄 수도 있고(우리 쪽은 켜졌는데 실제 알림은 안 옴) `TERMS_DISAGREED_MEMBER`를 줄 수도 있다. 이 경우 우리 문구 `notificationMessages.systemOff`("토스 앱 → 전체 탭 → 설정 → 알림 → 서비스별 알림…")를 보여 줄 자리가 아직 없다 — 결과를 보고 넣는다.

### 5. 첫 화면 진입 주소

- **(확인)** 라우트 표는 `src/app/App.tsx`·`routes.ts`. 홈 `/`, C1 `/today`, 모르는 주소는 홈으로 `Navigate replace`. 홈(`HomeScreen.tsx`)은 `GET /api/home`의 `recentQuotes`가 비어 있고 첫 화면 끝낸 표시(`lib/intro.ts`, localStorage)가 없으면 `/welcome`(A1)으로 보낸다.
- **(확인)** 설계는 "토스가 미니앱을 열 때 피처 주소가 `/`"임을 **전제**로 홈에서 A1을 가른다(frontend-stack.md 14절 A1 진입 행, "확인 못한 것"). 공식 운영 가이드는 "라우터 경로를 피처 주소와 매핑해요", 예시 `<Route path="/search">`, `intoss://{appName}/search`까지만 말한다(https://developers-apps-in-toss.toss.im/guide/operation/function , 2026-11-25 확인; frontend-stack.md 8.1 S5). React Router(v7, `BrowserRouter`)로 받는 것은 **(추정)**.
- **(추정)** 토스가 미니앱을 처음 열 때 `/`가 아닌 `/index.html` 같은 주소로 열면 `*` 라우트가 홈으로 보내므로 막다른 곳은 아니지만, 그 뒤 **기기 뒤로가기가 한 번 더 필요**해질 수 있다. 딥링크 `intoss://sentence-diary/today?quoteId=`가 `BrowserRouter`의 `location.pathname`으로 `/today`로 들어오는지는 **확인 못함**(S5).
- **(확인)** 세션 관문(`src/app/SessionGate.tsx`)이 라우터 밖에 있어 어느 주소로 들어와도 세션이 먼저 준비된다. "문장일기를 여는 중"에서 멈추면 7번 문제다.
- **(확인)** `apps-in-toss.config.ts`의 `appName`은 임시 `sentence-diary`. 콘솔 등록 이름과 다르면 업로드가 안 된다(frontend-stack.md 8.4 D2) — 대표가 이름을 정하면 이 파일 한 줄만 바꾼다.

### 6. WebView localStorage 유지

- **(확인)** 기기에 남기는 값 4개: 세션 토큰 `sentence-diary.session`(`src/api/session.ts`, localStorage), 첫 화면 끝냄 `sentence-diary.intro-finished`(`lib/intro.ts`, localStorage), 알림 물어봤음 `sentence-diary.notification-asked`(`lib/notificationAsk.ts`, localStorage), 첫 저장 중 `sentence-diary.intro-saving`(`lib/intro.ts`, **sessionStorage** — A3에서 저장을 시작해 B5 완료가 A4로 가는 데만 쓰고 홈에 들어오면 지운다).
- **(확인)** 저장소가 막혀 있어도(예외) 각 모듈은 `null`로 받아 동작한다: 세션은 메모리에만 들고(`current`) 다시 열 때마다 새로 교환, 첫 화면 표시는 안 남아 **문장이 없는 사용자는 열 때마다 A1**을 본다.
- **(확인)** 탈퇴(D4 모두 지우기)는 `useDeleteMeMutation.onSuccess`(`src/api/queries.ts`)에서 세 localStorage 값을 모두 지운다(D-I21, `src/app/WipeFlow.test.tsx`에서 jsdom으로 확인).
- **(확인 못함)** 토스 앱 WebView가 미니앱별 localStorage를 **앱 재시작·며칠 뒤에도 유지**하는지, 토스 앱 업데이트·캐시 삭제 때 지우는지 공식 문서에 없다(frontend-stack.md 14절·15절 "확인 못한 것"). 유지되지 않으면 (가) 매번 A1 (나) 매번 새 세션 교환(사용자는 anonKey로 같으니 데이터는 남는다 — 서버 모드에서 "새 사용자가 됨"은 7번 anonKey 문제).
- **(추정)** iOS WKWebView는 `WKWebsiteDataStore` 설정에 따라 비영속일 수 있어 (ㄴ) 토스 앱 완전 종료 뒤 결과가 (ㄱ)과 다를 수 있다. 그래서 (ㄱ)(ㄴ)(ㄷ) 셋을 나눠 묻는다.
- 참고(대표 확인 후보, frontend-stack.md 15절): 토큰이 localStorage에 있어 같은 WebView 안 스크립트가 읽을 수 있다. 미니앱은 우리 코드만 돌고 iframe 금지라 MVP에서 수용(추정).

### 7. `createAnonymousKeyAuthCode` 동작

- **(확인)** 서버 모드에서 `src/api/session.ts defaultSessionDeps()`가 `src/sdk/session.ts createAuthCodeWithSdk()`를 lazy import → SDK `User.createAnonymousKeyAuthCode()` → `{ code, expiresIn }` → `POST /api/session {authCode}` → `{token, expiresAt, newUser}`를 localStorage에 저장. 실패하면 `SessionGate`가 "잠시 후 다시 열어 주세요 / 문장일기에 연결하지 못했어요" + 다시 시도(홈 버튼 없음, 로컬 전용 모드 없음 — frontend-stack.md 8.3 J2).
- **(확인)** SDK 3.11.0 타입 정의 주석: "익명 사용자 키를 받기 위한 일회용 인증 코드를 발급해요… 코드는 일회용이며 `expiresIn`(초) 안에 써야 해요"(`sdk/session.ts` 머리말, 2026-11-26 확인). 공식 문서 https://developers-apps-in-toss.toss.im/documentation/sdk/domains-api/user (frontend-stack.md 2절 "진입" 행). 토스 앱 밖에서는 import 또는 호출이 예외로 실패해 `failed`가 된다(가짜 모드는 `fake/fakeSession.ts`가 대신한다).
- **(확인 못함)** (가) 타입 정의에 `isSupported`가 없어 구버전 토스 앱에서 어떻게 실패하는지 (나) 실제 **anonKey 길이**(서버 `users.anon_key VARCHAR(255)`, 넘으면 서버가 길이만 로그에 남기고 502 — `backend-design.md` 3절 ⚠️) (다) **토스 재설치·기기 변경 뒤 anonKey가 같은지**(`backend-design.md` 3절 ⚠️ "폰을 바꾸거나 토스를 재설치해도 anonKey가 같은지 문서에 없다") — 같다면 D4 안내 "기기를 바꾸면 문장이 옮겨지지 않아요"를 고친다 (라) `expiresIn` 실제 값.
- **(확인)** 서버 쪽 교환은 `TossUserClient`의 실제 구현(`RealTossUserClient`, D-I24)이 준비됐지만 기본은 `fake`다 — **실제 교환은 mTLS 인증서를 받아 `app.toss.user-client=real` + SSL 번들로 켜야**([toss-connect.md](toss-connect.md) 2절) 끝까지 된다. 그 전에는 서버 모드로 토스 앱에서 열어도 `POST /api/session`이 가짜 규칙(`fake:<anonKey>#…`)과 맞지 않는 실제 코드를 받아 **401이 나고 "잠시 후 다시"가 보이는 것이 정상**이다. 따라서 7·8번은 backend의 실제 클라이언트가 붙은 뒤에 보는 것이 맞다. 그 전이라도 서버 로그에 요청이 **도착했다는 것** 자체(= SDK가 코드를 줬다는 뜻)는 확인할 수 있다.
- 테스트는 fetch 가짜로만 했다(`src/api/session.test.ts` 15개, `client.test.ts` 6개, `SessionGate.test.tsx` 2개 — 2026-11-27 `web-npm.sh test` 출력 기준; frontend-stack.md 15절).

### 8. 실제 WebView 401 재발급 (동시 401은 확인 못함)

- **(확인)** `src/api/client.ts request()`: 401이면 그 요청이 보낸 토큰만 `invalidateSession(보낸 토큰)`으로 버리고 `ensureSession()`을 기다려 **한 번만** 재시도. 동시에 여러 요청이 401이면 `ensureSession`의 `inFlight`를 함께 기다려 교환은 한 번. 늦게 온 401은 보낸 토큰 ≠ 지금 토큰이라 새 토큰을 안 건드린다(D-I20, `src/api/session.ts invalidateSession`).
- **(확인)** 테스트 `src/api/client.test.ts` "동시 401"·"늦게 도착한 401", `session.test.ts` "교환 진행 중 clearSession·invalidateSession" — **모두 가짜 fetch로 순서를 통제한 재현**이다(frontend-stack.md 15절 표 "요청" 행, 백로그 D-I20 "수용한 한계").
- **(확인, 2026-11-27 리뷰 반려 뒤 다시 찾음)** 홈(`screens/HomeScreen.tsx`)은 `useHomeQuery` **하나만** 쓴다 — 오늘의 문장은 `HomeResponse.today`(`src/api/types.ts`)에 들어 있다. `useTodayQuery`는 `TodayScreen`(C1)·`ReflectScreen`(C2)만 쓴다. 화면별 쿼리를 모두 훑은 결과(`screens/*` 의 `use*Query(` 14곳) **한 순간에 요청 두 개를 함께 내는 화면은 없다**: C2는 `today` 응답이 온 뒤 `QuoteReflect`가 마운트되어 `usePromptQuery`를 부르는 **순차**, B4(`CaptureBookScreen`)는 최근 책이 마운트 때·검색이 입력 250ms 디바운스 뒤라 **근접**일 뿐이다. `Providers.tsx`의 QueryClient 기본값이 `refetchOnWindowFocus: false`라 앱 복귀 때 여러 쿼리가 한꺼번에 다시 받는 경로도 없다.
- **(확인 못함)** 따라서 **진짜 동시 401은 실기기에서도 지금 코드로는 재현할 수 없다**. 1절 8번은 (ㄱ) 순차 재발급(C2: 첫 401 → 교환 → 재시도 → 그 다음 prompt 요청이 새 토큰을 쓰는지)과 (ㄴ) 근접 동시(B4: 최근 책 응답이 250ms보다 늦으면 두 401이 겹칠 수 있음)로 바꿨다. 동시 401 코드 경로(`inFlight` 공유)는 `client.test.ts`의 가짜 fetch 테스트로만 확인됐다 — 이후 한 화면에서 쿼리를 둘 이상 켜는 조각이 생기면 그때 실기기 항목으로 올린다.
- **(추정)** WebView의 fetch 동시성·서버 응답 순서는 jsdom과 다를 수 있다. 판정은 서버 로그의 `POST /api/session` 횟수로 한다. TanStack Query의 `retry: 1`(`Providers.tsx`)은 `client.ts`의 재시도와 별개로 실패한 쿼리를 한 번 더 부르므로, 두 번째 401이 나도 화면 오류 전에 쿼리 수준 재시도가 한 번 더 있다.
- **(확인)** 두 번째도 401이면 `ApiError`로 화면 오류 상태("잠시 후 다시 열어 주세요" + 다시 시도)가 된다. 탈퇴 직후 수 ms 안에 끝나는 교환이 옛 토큰을 되살릴 수 있는 창은 MVP 수용(백로그 D-I20).
- 서버 세션을 날리는 방법은 backend와 맞춘다(DB `sessions` 테이블 비우기, 또는 만료 시각을 과거로). 토큰 만료 30일을 기다리는 것은 비현실적이다.

## 3. 함께 보면 좋은 것 (8가지 밖, 짧게)

지금 조각의 범위는 아니지만 같은 자리에서 1~2분이면 볼 수 있다. 결과가 있으면 함께 적어 달라.

| 항목 | 눌러 볼 것 | 근거 |
| --- | --- | --- |
| 다크 모드 | 토스 앱(또는 기기) 다크 모드에서 홈 글귀 카드(종이색)와 TDS 버튼이 함께 어두워지는지 | 카드는 `prefers-color-scheme`, TDS는 토스 UA의 `colorPreference`(추정) — frontend-stack.md 8.2 T2 |
| TDS TextField | 없음 — 지금은 자체 입력칸(`TextInput`·`ThoughtInput`)이라 토스 앱에서 모양이 어색하면 알려 달라 | frontend-stack.md 8.2 T6 |
| 시각 직접 고르기 | A4·D4 시각 칩의 "직접 고르기"(`type="time"`)가 기기 시각 선택기를 띄우는지 | `components/TimeChips.tsx`, frontend-stack.md 13절 "확인 못한 것" |
| 기기 뒤로가기 | B3m에서 문장을 적다가 기기 뒤로가기 → 적던 글이 사라져도 B1으로 가는지(막다른 곳 없음). C2에서 생각을 적다가 뒤로가기 | `backEvent` 리스너는 아직 안 붙였다(frontend-stack.md 2절 "뒤로가기" 행 — 입력 중 화면에서만 붙일 계획) |
| iOS 스와이프 뒤로가기 | 왼쪽 가장자리 스와이프가 미니앱 화면을 뒤로 보내는지, 미니앱을 닫는지 | `webView.allowsBackForwardNavigationGestures` 기본 true (frontend-stack.md 8.1 S6) |
| 사진 글귀 후보 조각 터치 영역 (D-I32·D-I33) | 홈 "+ 문장 저장" → 사진·앨범 → B3(남길 문장을 눌러 주세요)에서 조각(문장 덩어리) 버튼을 손가락으로 하나씩 눌러 선택·해제한다. 조각이 작거나 붙어 있어도 옆 조각이 눌리지 않는지, 한 손 엄지로 누를 수 있는지, 길게 눌렀을 때 OS 글자 선택(복사 메뉴)이 뜨는지. 선택한 조각이 파랗게 눈에 띄게 바뀌는지. 아래 "다음"·"글자 고치기" 두 버튼이 홈 인디케이터와 겹치지 않는지, "글자 고치기"를 누르면 고른 글이 채워진 입력칸이 열리는지 | 조각은 `display: inline` 버튼이고 줄 간격 2(17px × 2 = 34px)라 **세로 터치 영역이 44px에 못 미칠 수 있다**(추정, `screens/CaptureSelectScreen.tsx` `sentence` 스타일; 디자이너 결정 `reading/design/decisions.md` D-E8 "확인 못 한 것"). 옆 조각이 자꾸 눌리면 `padding: 5px 2px`로 늘리는 안을 적용한다(줄 간격은 그대로). jsdom 테스트는 크기·간격을 재지 않는다 |
| 상단 내비게이션 바 | 토스 앱 자체 바(뒤로·닫기)와 우리 `ScreenHeader`의 ‹ 제목이 두 겹으로 보이는지 | `apps-in-toss.config.ts`에 `navigationBar` 설정 없음(기본값) — frontend-stack.md 10절 "홈 상단 제목" 행 |

## 4. 결과 (대표가 적는 자리)

| # | 날짜 | 기기·토스 앱 버전 | 결과 (정상 / 이상 — 내용) |
| --- | --- | --- | --- |
| 1 | | | |
| 2 | | | |
| 3 | | | |
| 4 | | | |
| 5 | | | |
| 6 | | | |
| 7 | | | |
| 8 | | | |

## 5. 이 문서가 확인하지 못한 것 (정직하게)

- 위 8가지 모두 **실기기에서 한 번도 실행하지 못했다.** 하네스는 토스 앱을 열 수 없고(`web-npm.sh run dev`도 컨테이너 포트를 Mac에 열어야 해서 하네스에서는 못 한다, frontend-stack.md 8.2 T3), 서버도 띄우지 않는다. "정상이면" 열은 코드가 의도한 동작이고, "이상하면" 열은 코드를 읽으며 떠오른 가능성이다.
- 7·8번은 backend의 실제 `TossUserClient`(mTLS)가 붙기 전에는 끝까지 볼 수 없다(2절 7번). 그 전에 서버 모드로 열면 "잠시 후 다시"가 보이는 것이 정상이다 — 이것을 버그로 보고하지 않도록 적어 둔다.
- 3·4번은 콘솔에서 알림 템플릿을 신청·승인받고 `VITE_NOTIFICATION_TEMPLATE_CODE`에 넣어 빌드해야 한다. 승인 전에는 `NOTIFICATION_AGREEMENT_FAILED`("알림 설정을 잠시 처리할 수 없어요")가 정상 반응일 수 있다.
- TDS `ListRow`·`FixedBottomCTA`의 내부 구현(role, 키보드 대응)은 컨테이너 안 node_modules를 하네스가 열어 보지 않아 **추정**으로 두었다.
