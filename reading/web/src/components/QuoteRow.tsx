// 글귀 목록 한 줄 (시안 D1 "최근 저장한 문장"의 `.item`). 홈(D1)과 책별 문장 목록(D3 → 책)이 함께 쓴다.
// 위: "문장…" / 아래: 책 · 생각 N개 · 돌아오는 날
import { css } from '@emotion/react';
import { ListRow } from '@toss/tds-mobile';
import type { RecentQuote } from '../api/types';
import { formatReturnDay, truncate } from '../lib/dates';

export const quoteList = css`
  list-style: none;
  margin: 0 -20px;
  padding: 0;
`;

export function QuoteRow({
  quote,
  showBook = true,
  onPress,
}: {
  quote: RecentQuote;
  /** 책 한 권의 목록에서는 책 이름을 되풀이하지 않는다 */
  showBook?: boolean;
  onPress: () => void;
}) {
  const parts = [
    showBook ? quote.book?.title : null,
    `생각 ${quote.reflectionCount}개`,
    formatReturnDay(quote.nextReviewAt),
  ].filter((p): p is string => Boolean(p));
  return (
    <ListRow
      as="li"
      horizontalPadding="small"
      onClick={onPress}
      contents={
        <ListRow.Texts type="2RowTypeA" top={`"${truncate(quote.text)}"`} bottom={parts.join(' · ')} />
      }
      withArrow
    />
  );
}
