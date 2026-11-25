// 화면 위 내비게이션 줄: 시안의 `.nav` (뒤로 ‹ · 가운데 제목). 시안의 오른쪽 ⋯ ✕ 는 토스 앱이 그리므로 넣지 않는다.
// TDS `Top` 은 큰 제목·부제 레이아웃이라 맞지 않아(D-I5a 10절) 가벼운 줄 하나를 직접 둔다.
import { css } from '@emotion/react';
import { Text } from '@toss/tds-mobile';

const nav = css`
  height: 48px;
  display: grid;
  grid-template-columns: 48px 1fr 48px;
  align-items: center;
  margin: 0 -12px;
`;

const back = css`
  height: 44px;
  width: 48px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 28px;
  line-height: 1;
  display: grid;
  place-items: center;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
`;

export function ScreenHeader({ title, onBack }: { title: string; onBack?: () => void }) {
  return (
    <header css={nav}>
      {onBack ? (
        <button type="button" css={back} onClick={onBack} aria-label="뒤로">
          ‹
        </button>
      ) : (
        <span />
      )}
      <Text as="h1" typography="t5" fontWeight="bold" textAlign="center" style={{ margin: 0 }}>
        {title}
      </Text>
      <span />
    </header>
  );
}
