// 상단 칩 나 / 친구 / 모두 + ⊕ (시안 home-v3.html `.top .chips`, `.icon-btn`). 글귀 위에 얹는다
import { css } from '@emotion/react';
import type { FeedScope } from '../../api/feed';
import { TOP_BAR_HEIGHT } from './cardStyles';

const top = css`
  position: absolute;
  top: env(safe-area-inset-top, 0px);
  left: 0;
  right: 0;
  z-index: 4;
  height: ${TOP_BAR_HEIGHT}px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 16px;
  pointer-events: none;
  & > * {
    pointer-events: auto;
  }
`;

const chips = css`
  display: flex;
  gap: 6px;
  padding: 4px;
  border-radius: 999px;
  background: var(--chip-bg);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
`;

const chip = css`
  height: 36px;
  min-width: 56px;
  padding: 0 14px;
  border-radius: 999px;
  display: grid;
  place-items: center;
  font:
    600 14px var(--sans),
    sans-serif;
  color: var(--chip-ink);
  background: transparent;
  border: 0;
  cursor: pointer;
  user-select: none;
  &[aria-selected='true'] {
    background: var(--chip-on-bg);
    color: var(--chip-on-ink);
  }
`;

const iconBtn = css`
  width: 44px;
  height: 44px;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--chip-bg);
  color: var(--chip-ink);
  font-size: 20px;
  cursor: pointer;
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  border: 0;
`;

export const scopeLabels: Record<FeedScope, string> = { me: '나', friend: '친구', all: '모두' };
const order: FeedScope[] = ['me', 'friend', 'all'];

export function ScopeChips({
  scope,
  onChange,
  onConnect,
}: {
  scope: FeedScope;
  onChange: (scope: FeedScope) => void;
  onConnect: () => void;
}) {
  return (
    <div css={top}>
      <div css={chips} role="tablist" aria-label="글귀 범위">
        {order.map((key) => (
          <button
            key={key}
            type="button"
            role="tab"
            css={chip}
            aria-selected={scope === key}
            onClick={() => onChange(key)}
          >
            {scopeLabels[key]}
          </button>
        ))}
      </div>
      <button type="button" css={iconBtn} aria-label="친구 연결" onClick={onConnect}>
        ⊕
      </button>
    </div>
  );
}
