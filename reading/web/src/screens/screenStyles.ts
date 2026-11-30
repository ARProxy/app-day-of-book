// C1~C4 가 함께 쓰는 레이아웃. 시안의 `.content`(세로 쌓기, 간격 18px) + 아래 고정 CTA 자리
import { css } from '@emotion/react';

export const page = css`
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: 8px 20px 140px;
  min-height: 100vh;
`;

export const small = css`
  font-size: 13px;
  color: #8b95a1;
  margin: 0;
`;

/**
 * 오류 안내 작은 글 (저장 실패 등). 시안 `--warn` 그대로 — 밝은 `#d6336c`(흰 바탕 대비 4.62:1),
 * 다크 `#ff6b9a`(`#17171c` 바탕 6.65:1, `#101013` 바탕 7.07:1). 계산은 reading/design/b4-check.md 2.6 과
 * docs/worklog/frontend.md D-I38 항목. 회색 `small` 은 빈 상태 안내용이라 오류에는 쓰지 않는다 (D-E6 #3)
 */
export const errorText = css`
  font-size: 13px;
  color: #d6336c;
  margin: 0;
  @media (prefers-color-scheme: dark) {
    color: #ff6b9a;
  }
`;

/** 시안 `.ask` — 곱씹기 질문 상자 */
export const ask = css`
  background: #f2f4f6;
  border-radius: 16px;
  padding: 16px;
  @media (prefers-color-scheme: dark) {
    background: #202027;
  }
`;

export const askWho = css`
  font-size: 12.5px;
  color: #8b95a1;
  margin-bottom: 4px;
`;

export const askQuestion = css`
  font-weight: 700;
  font-size: 17px;
  line-height: 1.5;
`;

/** 시안 `.h` — 큰 제목 */
export const heading = css`
  font-size: 24px;
  line-height: 1.4;
  font-weight: 700;
  margin: 6px 0 0;
  text-wrap: balance;
`;

export const bigOk = css`
  font-size: 44px;
  text-align: center;
  margin-top: 26px;
  color: #3182f6;
`;

export const center = css`
  text-align: center;
`;

/**
 * 아래 고정 버튼 자리 (시안 `.cta`). TDS FixedBottomCTA 는 파란 주 버튼 하나뿐이라,
 * 시안의 `.btn.ghost`(약한 버튼)가 있는 B2·B3·B4 는 TDS Button 을 여기에 고정한다. 둘 이상이면 세로로 쌓는다
 */
export const fixedBottom = css`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  display: grid;
  gap: 10px;
  padding: 12px 20px calc(22px + env(safe-area-inset-bottom));
  background: #ffffff;
  @media (prefers-color-scheme: dark) {
    background: #101013;
  }
`;

export const paragraph = css`
  color: #4e5968;
  margin: 0;
  font-size: 15.5px;
  line-height: 1.55;
  @media (prefers-color-scheme: dark) {
    color: #b0b0b8;
  }
`;
