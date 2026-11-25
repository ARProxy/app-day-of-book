// 생각 타임라인 (시안 C3·D2 `.timeline`). TDS 에 없어 직접 만든다 (frontend-stack.md 5절).
import { css } from '@emotion/react';

const list = css`
  list-style: none;
  margin: 0;
  padding: 0 0 0 18px;
  display: grid;
  gap: 14px;
  position: relative;
  &::before {
    content: '';
    position: absolute;
    left: 5px;
    top: 6px;
    bottom: 6px;
    width: 2px;
    background: #e5e8eb;
  }
  @media (prefers-color-scheme: dark) {
    &::before {
      background: #2c2c35;
    }
  }
`;

const item = css`
  position: relative;
  &::before {
    content: '';
    position: absolute;
    left: -18px;
    top: 6px;
    width: 12px;
    height: 12px;
    border-radius: 50%;
    background: #ffffff;
    border: 2px solid #8b95a1;
  }
  &[data-now='true']::before {
    border-color: #3182f6;
    background: #3182f6;
  }
  @media (prefers-color-scheme: dark) {
    &::before {
      background: #17171c;
    }
  }
`;

const date = css`
  font-size: 12.5px;
  color: #8b95a1;
  font-weight: 600;
`;

const body = css`
  font-size: 15px;
  line-height: 1.5;
  background: #f2f4f6;
  border-radius: 12px;
  padding: 10px 12px;
  margin-top: 4px;
  white-space: pre-wrap;
  word-break: keep-all;
  [data-now='true'] > & {
    background: #e8f3ff;
  }
  @media (prefers-color-scheme: dark) {
    background: #202027;
    [data-now='true'] > & {
      background: #1f2a3d;
    }
  }
`;

export interface TimelineEntry {
  key: string | number;
  /** 예: "11월 2일 · 처음 저장한 날", "오늘" */
  label: string;
  body: string;
  /** 오늘 항목(파란 점) */
  now?: boolean;
}

export function Timeline({ entries }: { entries: TimelineEntry[] }) {
  return (
    <ol css={list}>
      {entries.map((e) => (
        <li key={e.key} css={item} data-now={e.now ? 'true' : undefined}>
          <div css={date}>{e.label}</div>
          <div css={body}>{e.body}</div>
        </li>
      ))}
    </ol>
  );
}
