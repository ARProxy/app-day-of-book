// D3 책별로 보기 — 시안 prototype.html 의 D3 를 따른다.
// 뒤로 ‹(홈) · "책별로 보기" / 책 목록(표지색 · 제목 · "지은이 · 문장 N개") → 그 책의 문장 목록(BookQuotesScreen) → D2
// 시안은 책을 누르면 D2 로 바로 가지만 책에 문장이 여럿이라 중간에 목록을 한 장 둔다 (frontend-stack.md 13절).
import { css } from '@emotion/react';
import { ListRow } from '@toss/tds-mobile';
import { useNavigate } from 'react-router';
import { useMyBooksQuery } from '../api/queries';
import type { MyBooksResponse } from '../api/types';
import { BookCover } from '../components/BookCover';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { routes } from '../app/routes';
import { page } from './screenStyles';

const list = css`
  list-style: none;
  margin: 0 -16px;
  padding: 0;
`;

export function BooksScreen() {
  const navigate = useNavigate();
  const mine = useMyBooksQuery();
  const goHome = () => navigate(routes.home, { replace: true });

  return (
    <main css={page}>
      <ScreenHeader title="책별로 보기" onBack={goHome} />
      {mine.isPending ? (
        <LoadingView />
      ) : mine.isError ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="책 목록을 불러오지 못했어요."
          onRetry={() => void mine.refetch()}
          onHome={goHome}
        />
      ) : mine.data.books.length === 0 && mine.data.withoutBook === 0 ? (
        <MessageView
          title="아직 저장한 문장이 없어요"
          description="문장을 저장하면 책별로 모아 볼 수 있어요."
          onHome={goHome}
        />
      ) : (
        <BookList data={mine.data} onOpen={(bookId) => navigate(routes.bookQuotes(bookId))} />
      )}
    </main>
  );
}

function BookList({ data, onOpen }: { data: MyBooksResponse; onOpen: (bookId: number | null) => void }) {
  return (
    <ul css={list}>
      {data.books.map((b) => (
        <ListRow
          key={b.id}
          as="li"
          horizontalPadding="small"
          verticalPadding="medium"
          onClick={() => onOpen(b.id)}
          left={<BookCover title={b.title} coverUrl={b.coverUrl} />}
          contents={
            <ListRow.Texts
              type="2RowTypeA"
              top={b.title}
              bottom={[b.author, `문장 ${b.quoteCount}개`].filter(Boolean).join(' · ')}
            />
          }
          withArrow
        />
      ))}
      {data.withoutBook > 0 ? (
        <ListRow
          as="li"
          horizontalPadding="small"
          verticalPadding="medium"
          onClick={() => onOpen(null)}
          left={<BookCover title="책 없는 문장" coverUrl={null} />}
          contents={
            <ListRow.Texts type="2RowTypeA" top="책 없는 문장" bottom={`문장 ${data.withoutBook}개`} />
          }
          withArrow
        />
      ) : null}
    </ul>
  );
}
