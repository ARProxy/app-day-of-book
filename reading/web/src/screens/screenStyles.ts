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

export const paragraph = css`
  color: #4e5968;
  margin: 0;
  font-size: 15.5px;
  line-height: 1.55;
  @media (prefers-color-scheme: dark) {
    color: #b0b0b8;
  }
`;
