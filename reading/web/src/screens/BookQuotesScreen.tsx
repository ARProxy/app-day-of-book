// D3 → 책 한 권의 문장 목록. 시안에는 없는 화면(시안 D3 는 책을 누르면 D2 로 바로 간다)이지만 한 책에 문장이 여럿이라 필요하다.
// 뒤로 ‹(D3) · 책 제목 / 문장 줄(홈과 같은 모양, 책 이름은 생략) → D2 (뒤로는 다시 이 화면)
import { useNavigate, useParams } from 'react-router';
import { isApiError } from '../api/errors';
import { useBookQuotesQuery } from '../api/queries';
import { QuoteRow, quoteList } from '../components/QuoteRow';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { routes, type QuoteScreenState } from '../app/routes';
import { page } from './screenStyles';

function parseBookId(raw: string | undefined): number | null | undefined {
  if (raw === 'none') return null;
  const n = Number.parseInt(raw ?? '', 10);
  return Number.isInteger(n) && n > 0 ? n : undefined;
}

export function BookQuotesScreen() {
  const navigate = useNavigate();
  const params = useParams<{ bookId: string }>();
  const bookId = parseBookId(params.bookId);
  const quotes = useBookQuotesQuery(bookId === undefined ? null : bookId);
  const goBooks = () => navigate(routes.books, { replace: true });
  const goHome = () => navigate(routes.home, { replace: true });

  const title = bookId === null ? '책 없는 문장' : (quotes.data?.book?.title ?? '책별로 보기');

  return (
    <main css={page}>
      <ScreenHeader title={title} onBack={goBooks} />
      {bookId === undefined || (quotes.isError && isApiError(quotes.error) && quotes.error.status === 404) ? (
        <MessageView
          role="alert"
          title="책을 찾을 수 없어요"
          description="주소가 잘못됐어요."
          onHome={goHome}
        />
      ) : quotes.isPending ? (
        <LoadingView />
      ) : quotes.isError ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="문장을 불러오지 못했어요."
          onRetry={() => void quotes.refetch()}
          onHome={goHome}
        />
      ) : quotes.data.quotes.length === 0 ? (
        <MessageView
          title="이 책에 남은 문장이 없어요"
          description="문장을 지웠거나 다른 책으로 옮겼어요."
          onHome={goHome}
        />
      ) : (
        <ul css={quoteList}>
          {quotes.data.quotes.map((q) => (
            <QuoteRow
              key={q.id}
              quote={q}
              showBook={false}
              onPress={() => {
                const state: QuoteScreenState = { from: routes.bookQuotes(bookId) };
                navigate(routes.quote(q.id), { state });
              }}
            />
          ))}
        </ul>
      )}
    </main>
  );
}
