// CSS 로 그린 책 표지 (시안 home-v3.html `.cover`, `.cv-*`). 표지 이미지가 없어도 책처럼 보이게 한다
import { css } from '@emotion/react';
import type { CoverStyle } from '../../api/feed';

const cover = css`
  width: 46px;
  height: 66px;
  border-radius: 3px 6px 6px 3px;
  position: relative;
  flex: 0 0 auto;
  box-shadow:
    0 6px 14px rgba(0, 0, 0, 0.28),
    inset 3px 0 0 rgba(255, 255, 255, 0.18);
  overflow: hidden;
  display: flex;
  align-items: flex-end;
  padding: 5px;
  &::before {
    content: '';
    position: absolute;
    left: 4px;
    top: 0;
    bottom: 0;
    width: 1px;
    background: rgba(0, 0, 0, 0.25);
  }
  & > span {
    font:
      700 7.5px/1.2 var(--sans),
      sans-serif;
    color: #fff;
    word-break: keep-all;
    text-shadow: 0 1px 2px rgba(0, 0, 0, 0.4);
  }
`;

const styles: Record<CoverStyle, ReturnType<typeof css>> = {
  clean: css`
    background: linear-gradient(160deg, #1a1a1a, #3b3b3b);
    & > span {
      color: #e9e9e9;
    }
  `,
  demian: css`
    background: linear-gradient(160deg, #c9402f, #7a1f17);
  `,
  kundera: css`
    background: linear-gradient(160deg, #f2e9d8, #d9c9a8);
    & > span {
      color: #3a3028;
      text-shadow: none;
    }
  `,
  walden: css`
    background: linear-gradient(160deg, #2f6b4f, #163a2a);
  `,
  woolf: css`
    background: linear-gradient(160deg, #5d4a86, #2e2347);
  `,
  prince: css`
    background: linear-gradient(160deg, #2b4f9e, #132a5e);
  `,
  mythical: css`
    background: linear-gradient(160deg, #9a5a2f, #4e2b14);
  `,
  hangang: css`
    background: linear-gradient(160deg, #dfe7ef, #9fb0c3);
    & > span {
      color: #1f2a38;
      text-shadow: none;
    }
  `,
  marcus: css`
    background: linear-gradient(160deg, #8a7a4e, #4a3f22);
  `,
};

export function CssCover({ label, style }: { label: string; style: CoverStyle }) {
  // 표지 글자는 장식이다. 책 이름은 옆 글(`.src-text`)이 읽어 준다
  return (
    <div css={[cover, styles[style]]} aria-hidden="true">
      <span>{label}</span>
    </div>
  );
}
