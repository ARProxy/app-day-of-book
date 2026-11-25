// 글귀 카드. TDS 에 없는 것(종이색·명조)이라 직접 만든다 (frontend-stack.md 4절).
// 색은 시안 prototype.html 의 --paper 계열, 다크는 prefers-color-scheme 로 따른다 (TDS 다크 모드 방식은 확인 못함, T2).
// 글꼴 파일(서브셋 woff2)은 라이선스를 디자이너 문서로 확정한 뒤 넣는다. 지금은 기기 명조 글꼴 스택만 쓴다.
import { css } from '@emotion/react';
import type { ReactNode } from 'react';

const paper = css`
  --paper: #faf6ee;
  --paper-ink: #2b2925;
  --paper-sub: #8a8172;
  --paper-line: #ece4d3;
  --accent: #1b64da;
  @media (prefers-color-scheme: dark) {
    --paper: #26231e;
    --paper-ink: #efe7d8;
    --paper-sub: #a69c8a;
    --paper-line: #39342b;
    --accent: #8ab4ff;
  }
  display: block;
  width: 100%;
  text-align: left;
  background: var(--paper);
  color: var(--paper-ink);
  border: 1px solid var(--paper-line);
  border-radius: 20px;
  padding: 18px 18px 16px;
  font: inherit;
  cursor: pointer;
  -webkit-appearance: none;
  appearance: none;
`;

const label = css`
  font-size: 13px;
  font-weight: 700;
  color: var(--accent);
`;

const serif = css`
  font-family: 'Gowun Batang', 'AppleMyungjo', 'Nanum Myeongjo', 'Noto Serif KR', serif;
  font-size: 18px;
  line-height: 1.8;
  margin: 8px 0 10px;
  word-break: keep-all;
`;

/** 시안 C1 `.quote` — 큰 카드 (20px, 넉넉한 안쪽 여백) */
const large = css`
  padding: 26px 22px 20px;
  & > p {
    font-size: 20px;
    line-height: 1.9;
    margin: 0;
  }
  & > p + div {
    margin-top: 16px;
    font-size: 13px;
  }
`;

/** 시안 C2 `.quote.sm` — 글귀만 작게 */
const compact = css`
  & > p {
    font-size: 17px;
    line-height: 1.8;
    margin: 0;
  }
`;

const source = css`
  font-size: 12.5px;
  color: var(--paper-sub);
`;

export interface QuoteCardProps {
  /** 카드 위 작은 제목. 예: "오늘 돌아온 문장" */
  label?: ReactNode;
  text: string;
  /** 예: "한용운, 『님의 침묵』" */
  source?: ReactNode;
  /** 누르면 하는 일. 있으면 button 으로 그린다 */
  onPress?: () => void;
  /** 시안: 홈 D1 은 기본, C1 은 large, C2 는 글귀만 있는 compact(기본에서 label·source 가 없으면 자동) */
  size?: 'default' | 'large';
  'aria-label'?: string;
}

export function formatSource(author: string | null | undefined, title: string | null | undefined): string {
  if (author && title) return `${author}, 『${title}』`;
  if (title) return `『${title}』`;
  if (author) return author;
  return '';
}

/** 시작 묶음 문장의 출처. 시(詩)라서 시안 A1 처럼 「 」 로 적는다. 예: "윤동주, 「별 헤는 밤」" */
export function formatWork(author: string, work: string): string {
  return `${author}, 「${work}」`;
}

export function QuoteCard({
  label: labelNode,
  text,
  source: sourceNode,
  onPress,
  size = 'default',
  ...rest
}: QuoteCardProps) {
  const body = (
    <>
      {labelNode ? <div css={label}>{labelNode}</div> : null}
      <p css={serif}>{text}</p>
      {sourceNode ? <div css={source}>{sourceNode}</div> : null}
    </>
  );
  const styles = [
    paper,
    size === 'large' ? large : null,
    !labelNode && !sourceNode && size !== 'large' ? compact : null,
  ];
  if (onPress) {
    return (
      <button type="button" css={styles} onClick={onPress} aria-label={rest['aria-label']}>
        {body}
      </button>
    );
  }
  return (
    <article css={styles} style={{ cursor: 'default' }}>
      {body}
    </article>
  );
}
