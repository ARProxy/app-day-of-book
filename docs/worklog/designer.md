# designer 작업 기록

## 2026-11-28 10:00 · D-E8+D-E9

- **목표**: D-I32가 시안 B3의 "끌어서 범위 정하기·글자 고치기"를 조각 누르기로 바꾼 것을 시안에 맞출지 판단하고, "사진은 저장하지 않아요" 문구를 구현·서버 사실과 대조한다
- **한 일과 결정**: 시안 B3·B1, 흐름도, `CaptureSelectScreen`·`CapturePhotoScreen`·`CaptureMethodScreen`·`CaptureWriteScreen`, 프론트 설계 2·8절, 서버 설계 2·9절을 대조했다. (D-E8) **시안을 구현(조각 누르기)에 맞췄다** — 표시 구간이 미리 골라져 탭 0~2번으로 끝나고, WebView에서 글 위 끌기는 스크롤·OS 글자 선택과 겹치며, 시안 제목이 이미 "눌러 주세요"였다. 글자 고치기는 B3m과 겹치므로 새 화면 없이 B3 아래 "글자 고치기" 약한 버튼 → B3m에 고른 글을 채워 여는 것으로 시안에 추가했다(구현 대기). (D-E9) 문구는 서버 사실(원본·전체 글 저장 안 함)과 일치. "사진은 글자를 읽는 데만 쓰고 저장하지 않아요."로 다듬어 B1 권한 안내와 한 단락에 넣었다(구현 대기). 결정과 바꾸기 전 상태는 새 문서 `reading/design/decisions.md`에
- **문제와 해결**: `reading/design/`에 결정을 남길 md가 없어 `decisions.md`를 새로 만들었다. `docs/worklog/designer.md`도 없었다 — append.sh가 만들어 준다
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 조각 버튼 세로 터치 영역(줄 간격 34px, 44px 미달 가능)과 긴 글의 누르기 피로는 실기기 확인 전 추정. 외부 OCR 전송을 화면 문구에 적을지, `openCamera` 사진이 기기 앨범에 남는지는 대표·실기기 확인 몫
- **인계**: PM은 후속 I 작업 1개(B3 "글자 고치기" → B3m 채워 열기 + `inputType` 유지, B1 문구 교체, `camera.ts` 주석 정리) 올리기. 프론트는 `frontend-stack.md` 2절 B3 행·8절 J3를 이 결정으로 닫기

## 2026-11-29 02:00 · D-E11

- **목표**: `decisions.md`의 인용 오류 2건과 `prototype.html` B3m 메모 1건을 실제 코드·시안에 맞게 정정한다
- **한 일과 결정**: 원 출처(`docs/backlog.md` 17~24행 출시 품질 기준 7개)를 열어 보니 기준 5는 "글귀 카드는 책 느낌"이고 44px는 기준에 없다. 44px의 출처는 디자인 방향의 접근성 원칙(누르는 영역 44px 이상, 2026-11-23 대표 결정)이라 그렇게 고쳤다. 테스트 파일은 `reading/web/src/app/`에 `CaptureFlow.test.tsx`와 `CapturePhotoFlow.test.tsx`가 둘 다 있는데 B1 문구 확인은 `CaptureFlow.test.tsx` 145행이라 그쪽으로 고쳤다. B3m 메모에 "B3 글자 고치기로도 열린다 + 고른 글 채움 + 입력 방법 유지 + 뒤로 ‹는 B1"을 넣었다(`CaptureSelectScreen.tsx` 128~133행, `CaptureFlow.test.tsx` 211~296행으로 확인). 정정 흔적을 지우지 않고 "(D-E11 정정: 처음에는 …)"으로 남겼다
- **문제와 해결**: D-I33이 끝나 "구현 대기" 표기가 B1·B3 메모와 decisions.md 세 곳에서 사실과 어긋났다. 지시에는 없었지만 같은 성격(문서≠코드)이라 "D-I33으로 구현됨"을 덧붙였다. 범위를 넘었다고 보면 되돌리기 쉽다
- **바로잡은 실수**: D-E8·D-E9 때 기준 번호와 파일명을 원문 확인 없이 기억으로 썼던 것이 원인. 이번에는 인용마다 파일을 열어 행 번호까지 대조했다
- **확인 못 한 것**: 조각 버튼 세로 터치 영역 44px, B3 padding-bottom 200px과 하단 버튼 겹침은 여전히 실기기 확인 몫(`device-check.md`)
- **인계**: PM은 D-E11을 done으로. 비평가는 decisions.md 19·75행과 prototype.html B1·B3·B3m 메모를 코드와 대조하면 된다

## 2026-11-29 10:00 · D-E6

- **목표**: B4 "직접 적기" 화면이 시안과 같은지, 하단 고정 버튼·글자 수·붙여넣기 안내가 TDS 기준에 맞는지 판정해 `reading/design/`에 남긴다 (코드 수정 없음)
- **한 일과 결정**: 백로그의 "B4 직접 적기"가 시안 B3m(직접 쓰기)과 구현 B4 안의 "직접 적기(책)" 소형식 두 곳을 가리켜 둘 다 봤다. 시안 B3m·B4 ↔ `CaptureWriteScreen`·`CaptureBookScreen`·`ThoughtInput`·`TextInput`·`screenStyles`·`CaptureFlow.test`를 대조하고 TDS 문서(BottomCTA 이해하기·Single·FixedBottomCTA, TextField, TextArea, SearchField)를 열어 확인했다. 결정: 문구·순서는 시안과 같음. 상시 글자 수 카운터는 두지 않는다(TDS TextField/TextArea에 카운터·maxLength가 없고 `help`+`hasError` 방식). 붙여넣기 안내 문구도 두지 않는다(OS 기본 동작, 시안·설계 어디에도 없던 항목). 대신 B3m `maxLength=2000`이 붙여넣은 글을 소리 없이 잘라 B3와 규칙이 다른 것을 1순위 고칠 점으로 올렸다. B4 직접 적기(책)는 흐름은 맞지만 저장 버튼이 둘 보이고 쪽수 칸이 저장 버튼 아래에 끼어서, 소형식이 열리면 TDS `FixedBottomCTA.Double`(책 없이 저장할게요 / 이 책으로 저장)로 바꾸기를 추천. B4 자체 고정 약한 버튼은 TDS에 맞는 부품이 없어 실기기 1번 결과까지 유지. 결과는 `reading/design/b4-check.md`
- **문제와 해결**: TDS 문서 URL이 짐작한 경로(`/components/fixed-bottom-cta`)에서 404 → 목차 페이지를 열어 실제 경로(`/components/BottomCTA/fixed-bottom-cta/` 등)를 찾았다. TDS 문서는 키보드 동작·버튼 위계를 적지 않아 그 부분은 (추정)으로 남겼다
- **바로잡은 실수**: 2.6절 빨강 대비를 처음에 `#f04452` 4.0:1, `#d6336c` 4.9:1로 적었는데 다시 계산하니 3.7:1, 4.6:1이라 고쳤다. 작은 글 색 `#8b95a1`의 대비 3.0:1(AA 미달)은 시안 `--mute`가 원인이라 내 시안의 잘못으로 적었다
- **확인 못 한 것**: 키보드가 올라올 때 TDS FixedBottomCTA(B3m)·자체 고정(B4)의 동작, TDS 색 토큰 실제 값(근사값으로 적음), 다크 모드 약한 버튼 구분. 대표 확인 후보: 쪽수의 중요도(2.5), 전자책 복사-붙여넣기가 실제 경로인지(1.4) — 독서 일지로 판단 가능, inbox에는 올리지 않았다
- **인계**: PM은 `b4-check.md` 3절 표의 후속 7개 중 1(B3m 잘림, XS)·2(B4 Double CTA, S)·3(오류 색, XS)을 frontend 작업으로, 4(시안 `--mute`·B4 상태 추가)를 designer 작업으로 올리기. `device-check.md` 1번에 B3m도 넣어 달라. 백로그에서는 "B3m 직접 쓰기(문장)"와 "B4 직접 적기(책)"로 나눠 부르기 제안
