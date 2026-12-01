// 글귀 카드가 함께 쓰는 CSS (시안 home-v3.html 92~130행 그대로). 카드 한 장이 화면을 꽉 채운다
import { css } from '@emotion/react';
import type { CardTone } from '../../api/feed';

/** 위 칩 줄 높이. 시안은 상태바 44 + 칩 56 + 12 = 112px. 앱은 안전 영역 위에 칩 56 + 12 */
export const TOP_BAR_HEIGHT = 56;

export const card = css`
  height: 100%;
  scroll-snap-align: start;
  scroll-snap-stop: always;
  display: flex;
  flex-direction: column;
  padding: calc(env(safe-area-inset-top, 0px) + ${TOP_BAR_HEIGHT + 12}px) 28px
    calc(env(safe-area-inset-bottom, 0px) + 46px);
  position: relative;
  overflow: hidden;
`;

export const tones: Record<CardTone, ReturnType<typeof css>> = {
  paper: css`
    background: var(--paper-bg);
    color: var(--paper-ink);
    --c-sub: var(--paper-sub);
    --c-line: var(--paper-line);
    /* 종이 결 */
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0.5;
      background: repeating-linear-gradient(0deg, rgba(0, 0, 0, 0.025) 0 1px, transparent 1px 7px);
      mix-blend-mode: multiply;
    }
  `,
  night: css`
    background: var(--night-bg);
    color: var(--night-ink);
    --c-sub: var(--night-sub);
    --c-line: var(--night-line);
    /* 밤하늘 별 */
    &::before {
      content: '';
      position: absolute;
      inset: 0;
      pointer-events: none;
      opacity: 0.9;
      background:
        radial-gradient(1px 1px at 12% 18%, #fff 60%, transparent 61%),
        radial-gradient(1.2px 1.2px at 78% 12%, #fff 60%, transparent 61%),
        radial-gradient(1px 1px at 60% 30%, #fff 60%, transparent 61%),
        radial-gradient(1.5px 1.5px at 30% 40%, #fff 60%, transparent 61%),
        radial-gradient(1px 1px at 88% 44%, #fff 60%, transparent 61%),
        radial-gradient(1px 1px at 48% 8%, #fff 60%, transparent 61%),
        radial-gradient(1px 1px at 20% 62%, #fff 60%, transparent 61%),
        radial-gradient(1.2px 1.2px at 70% 58%, #fff 60%, transparent 61%);
    }
  `,
  forest: css`
    background: var(--forest-bg);
    color: var(--forest-ink);
    --c-sub: var(--forest-sub);
    --c-line: var(--forest-line);
  `,
  ink: css`
    background: var(--ink-bg);
    color: var(--ink-ink);
    --c-sub: var(--ink-sub);
    --c-line: var(--ink-line);
  `,
};

export const who = css`
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13.5px;
  color: var(--c-sub);
  position: relative;
  & b {
    color: inherit;
    font-weight: 700;
  }
`;

export const avatar = css`
  width: 28px;
  height: 28px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  font-size: 12px;
  font-weight: 700;
  color: #fff;
  background: #7a6a55;
`;

export const avatarColors = {
  me: css`
    background: #3b6ea8;
  `,
  fr1: css`
    background: #a85d3b;
  `,
  fr2: css`
    background: #4f7a52;
  `,
  pub: css`
    background: #6b5e8a;
  `,
};

export const dot = css`
  opacity: 0.6;
`;

export const quote = css`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  position: relative;
  min-height: 0;
`;

export const mark = css`
  font:
    700 56px/0.6 var(--serif),
    serif;
  opacity: 0.25;
  margin-bottom: 18px;
`;

export const quoteText = css`
  margin: 0;
  font:
    400 24px/1.65 var(--serif),
    serif;
  letter-spacing: -0.005em;
  word-break: keep-all;
  text-wrap: pretty;
`;

export const quoteTextLong = css`
  font-size: 21px;
`;

export const thought = css`
  margin: 22px 0 0;
  padding-left: 14px;
  border-left: 2px solid var(--c-line);
  font-size: 15px;
  line-height: 1.6;
  color: var(--c-sub);
  word-break: keep-all;
  & b {
    color: inherit;
    font-weight: 600;
  }
`;

export const source = css`
  display: flex;
  align-items: center;
  gap: 14px;
  position: relative;
  margin-top: 26px;
`;

export const srcText = css`
  flex: 1;
  min-width: 0;
  & .t {
    font:
      600 15px/1.35 var(--sans),
      sans-serif;
    word-break: keep-all;
  }
  & .a {
    font-size: 13px;
    color: var(--c-sub);
    margin-top: 2px;
  }
`;

export const acts = css`
  display: flex;
  gap: 6px;
  align-items: center;
`;

export const act = css`
  height: 44px;
  min-width: 44px;
  padding: 0 12px;
  border-radius: 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font:
    600 14px var(--sans),
    sans-serif;
  color: inherit;
  background: rgba(127, 127, 127, 0.14);
  border: 0;
  cursor: pointer;
`;

export const actSaved = css`
  background: rgba(127, 127, 127, 0.28);
`;

export const next = css`
  position: absolute;
  right: 24px;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 112px);
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: rgba(127, 127, 127, 0.18);
  color: inherit;
  border: 0;
  font-size: 20px;
  cursor: pointer;
`;

export const swipeHint = css`
  position: absolute;
  left: 0;
  right: 0;
  bottom: calc(env(safe-area-inset-bottom, 0px) + 26px);
  text-align: center;
  font-size: 12px;
  color: var(--c-sub);
  opacity: 0.85;
`;
