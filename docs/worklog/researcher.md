# 리서처 작업 기록

## 2026-11-24 18:00 · D-R4a

- **목표**: 글귀 수집의 법·데이터 — 책 정보 API 후보, 글귀 저장·공유 저작권 범위, 시작 묶음(만료 고전) 출처를 `reading/research/r4-quote-capture.md` 1~3절로
- **한 일과 결정**: 백로그 D-R4 행, backend-design(`starter_quotes`, `BookSearchClient`), concept.md의 공유 보류 사유를 먼저 확인. API는 제공사 공식 페이지(카카오 가이드·쿼터, 알라딘 Open API, 네이버 API 허브 목록, 국립중앙도서관 ISBN API, 정보나루, Google Books, Open Library)를 직접 열어 비교. **알라딘 Open API가 2026-10-30 종료됐고 네이버 API 허브 목록에 책 검색이 없다**는 것이 결론을 바꾼 지점 — 카카오 책 검색을 1순위, 국중도 ISBN API를 대체로 권고. 저작권은 조문(제5·28·30·35의5·37·39조)과 판례 해설, 문체부 Q&A로 정리하고 "글귀 단독 공유 금지, 글귀+생각+출처 묶음만" 권고. 시작 묶음은 공유마당 "자유이용 만료" 어문으로 한정, 번역본은 제5조로 제외
- **문제와 해결**: law.go.kr은 스크립트 렌더링이라 조문 본문 열람 실패 → 위키문헌 사본(2020 시행본)으로 대체하고 2차 자료임을 명시, 현행법 재확인을 요청. 네이버 책 API 종료 기사(tokenpost)·구텐베르크 라이선스·카카오 운영정책 페이지는 404/503 → "검색 요약만 본 인용" 또는 "공식 문서에서 찾지 못함"으로 표시
- **바로잡은 실수**: 없음
- **확인 못 한 것**: 카카오 운영정책의 검색 결과 저장·캐시 조항, 국중도·정보나루 API의 상업 이용 조건과 호출 한도, 시작 묶음 저자 사망 연도(일반 지식 추정, 공유마당 작가 연대기로 확인 필요), 글귀 길이 상한(추정값)
- **인계**: 비평가는 알라딘 종료 공지·카카오 쿼터·공유마당 만료 표기 URL을 우선 열람하면 좋다. 백엔드는 `FakeBookSearchClient` 8권을 3.4절 목록과 맞추고, 실제 구현은 카카오 우선으로. D-R4b(OCR)는 같은 파일 4~6절에 이어 쓴다. API 키 발급 두 건은 inbox 자리가 나면 대표 질문으로

## 2026-11-25 04:00 · D-R4b

- **목표**: OCR 후보(기기 안 vs 외부 API), CLOVA·Google Vision·Textract·Rekognition 비교, 밑줄·형광펜 감지(OpenCV 규칙 vs 비전 LLM) 공개 사례와 비용을 `reading/research/r4-quote-capture.md` 4~6절로
- **한 일과 결정**: 서버 설계 6·8절과 프론트 스택 문서(카메라·앨범은 있고 OCR 함수 없음)를 먼저 읽고, 제공사 공식 문서(CLOVA 가이드·API 레퍼런스·FAQ·요금 FAQ, Google 지원 파일·언어·데이터 사용, Textract 언어·쿼터·가격, Rekognition 텍스트 감지, ML Kit, tessdata, Gemini 이미지 토큰)를 직접 열었다. 출처 등급은 "공식 문서 본문 열람 > 2차 자료 본문 열람 > 검색 요약만"으로 갈라 표기. 결론이 바뀐 지점 둘: **(1) Textract는 한국어를 지원한다**(공식 언어표 Category 3) — 서버 설계 6.3절 "미지원으로 알려짐"은 Rekognition에만 맞아 정정 권고. (2) 기기 안 OCR은 WebView 미니앱에서 네이티브를 못 불러 선택지가 아니고, 브라우저 Tesseract.js는 한국어 근거가 없어 외부 API(Google 1순위, CLOVA 병행 PoC)로 권고. 비전 LLM은 GDELT 2024·Gemini 취소선 포럼 사례로 "글자 추출엔 쓰지 않고 표시 감지 보조로만"
- **문제와 해결**: 네이버 클라우드 상품 페이지(ncloud·v2·gov·fin 미러 전부)와 Google 가격 페이지가 스크립트 렌더링이라 본문 열람 실패 → Google 단가는 검색 결과의 공식 페이지 캐시 요약(여러 언어판 동일)으로 적고 표시, CLOVA 글자 추출 단가는 "공식 문서에서 찾지 못함"으로 두고 대표 콘솔 확인을 inbox 후보에 올렸다. Technion 논문은 WebFetch가 PDF를 못 읽어 저장된 PDF를 Read로 1~4쪽 열람했다
- **바로잡은 실수**: 없음
- **확인 못 한 것**: CLOVA General 글자 추출 호출당 단가(월 100건 무료·표 추출 +25원은 미러 검색 요약), Google Vision 리전 지정·국외 이전 여부, Textract 서울 리전 제공·데이터 정책, Apple Vision 한국어(포럼 요약만), 비용표의 환율 1,450원과 1인 월 10장은 추정, 한글 가로획이 밑줄 커널에 걸리는지(미검증 추정)
- **인계**: 비평가는 Google 데이터 사용 문서·Textract 언어표·CLOVA FAQ URL을 우선 열람하면 좋다. 백엔드는 `backend-design.md` 6.3절 Textract 문구 정정과 전처리 장축을 CLOVA 권장 1,960px로 맞출지 검토. D-I7·D-I8 PoC는 대표의 `ocr-samples/` 이미지 10장과 API 키가 선행. D-E3는 6.3절 비용표를 합산에 쓴다

## 2026-11-25 08:00 · D-R4c

- **목표**: D-R4b 비평 권고 4건(타일 올림 가정, Textract 손글씨 출처, Gemini 3.5 Flash-Lite, 콘솔 확인 항목 정리)을 `reading/research/r4-quote-capture.md`에 반영
- **한 일과 결정**: 백로그 D-R4b·D-R4c 행과 backend-design 6.3절(D-I10 정정 완료 확인)을 먼저 읽었다. (1) Gemini 이미지 토큰 공식 문서를 다시 열어 **올림·내림이 명시되지 않은 "rough formula"**임을 확인하고, 6.3절에 "1.5 → 올림 2 → 2×2=4타일(상한), 내림이면 2타일"을 명시했다. (2) Textract 지원 언어표에는 손글씨 항목이 없어 **AWS Textract FAQ 본문**("Handwriting … English only")을 출처로 붙였다. (3) Gemini 3.5 Flash-Lite는 **존재**(2026-07-21 GA, 입력 $0.30·출력 $2.50/1M, 공식 가격 페이지 본문 열람) — 장당 약 $0.00076, 10,000명 기준 +$76/월로 한 줄 추가. (4) 문서 말미에 "대표가 콘솔에서 확인할 항목" 표(Google Vision 단가, CLOVA 단가, Textract 서울 리전, 3.5 Flash-Lite 사고 토큰)를 신설하고 기존 inbox 후보에서 CLOVA 단가 항목을 옮겼다. 출처 등급: 가격·FAQ·이미지 토큰은 공식 본문 열람, 3.5 Flash-Lite GA 날짜·모델 페이지는 공식 검색 요약
- **문제와 해결**: Edit 도구가 없어 240행 문서를 Write로 전부 다시 썼다(부분 수정 6곳). 그 과정에서 오타 1자가 들어가 다시 Write했다(아래). ai.google.dev 문서 URL이 aistudio.google.com으로 301 이동 → 이동 URL로 재요청
- **바로잡은 실수**: 요약 4항의 "갖췄다"를 "갖췼다"로 잘못 타이핑한 것을 Grep으로 찾아 고쳤다
- **확인 못 한 것**: Google Vision 단가(여전히 캐시 요약), CLOVA 글자 추출 단가(여전히 미확인), Textract 서울 리전, 3.5 Flash-Lite의 사고 토큰 실측량과 표시 감지 정확도(Google 자사 주장만). 환율 1,450원·1인 월 10장은 추정 유지
- **인계**: 비평가는 Textract FAQ·Gemini 가격 페이지·image-understanding 페이지의 "rough formula" 문구를 확인하면 된다. D-E3(인프라 비용 합산)는 6.3절의 3.1/3.5 Flash-Lite 두 값 중 하나를 고르고, 대표는 말미 "콘솔에서 확인할 항목" 표를 채우면 6.3절 표를 갱신한다
