// 책 표지 자리 (시안 `.cover`). 표지 주소가 없으면 제목으로 색을 정한 40×56 상자 — 시안 D3 메모 "책 표지는 시안에서 색으로 대신했다".
// B4(최근 책·검색 결과)와 D3(책별로 보기)가 함께 쓴다.
import { css } from '@emotion/react';

const coverBox = css`
  width: 40px;
  height: 56px;
  border-radius: 4px;
  flex: 0 0 auto;
  object-fit: cover;
  display: block;
`;

const COVER_COLORS = ['#6d5a45', '#3e5c76', '#7a7f4e', '#8b5e83', '#4e7a6f', '#9a6b3c'];

export function coverColor(title: string): string {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return COVER_COLORS[hash % COVER_COLORS.length]!;
}

export function BookCover({ title, coverUrl }: { title: string; coverUrl: string | null }) {
  if (coverUrl) return <img css={coverBox} src={coverUrl} alt="" />;
  return <span css={coverBox} style={{ background: coverColor(title) }} aria-hidden="true" />;
}
