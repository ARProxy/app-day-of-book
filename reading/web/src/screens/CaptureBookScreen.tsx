// B4 책 붙이기 — 시안 prototype.html 의 B4 를 따른다. 저장(POST /api/quotes)은 이 화면에서 일어난다.
// 뒤로 ‹(B3m, 적던 문장 유지) · "문장 저장" / "어느 책의 문장이에요?" / 검색칸 "책 제목이나 지은이로 찾기" / "최근 책" 목록(누르면 저장)
// / 검색 중에는 결과 목록 + "찾는 책이 없으면 직접 적기" / "쪽수 (선택)" / 아래 "책 없이 저장할게요"
import { css } from '@emotion/react';
import { Button, ListRow, Loader, Text, TextButton } from '@toss/tds-mobile';
import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router';
import { useBookSearchQuery, useCreateQuoteMutation, useRecentBooksQuery } from '../api/queries';
import type { BookResponse, ManualBook, QuoteCreateRequest, RecentBook } from '../api/types';
import { ScreenHeader } from '../components/ScreenHeader';
import { TextInput } from '../components/TextInput';
import { routes, type CaptureDoneState, type CaptureDraft, type CaptureWriteState } from '../app/routes';
import { heading, page, small } from './screenStyles';

const SEARCH_DEBOUNCE_MS = 250;
/** 서버 BookController.QUERY_MAX_LENGTH */
const QUERY_MAX_LENGTH = 100;

const sectionTitle = css`
  font-weight: 700;
  font-size: 17px;
  margin: 6px 0 -6px;
`;

const list = css`
  list-style: none;
  margin: 0 -16px;
  padding: 0;
`;

/** 시안 `.cover` — 표지가 없을 때 제목으로 색을 정한 40×56 상자 */
const coverBox = css`
  width: 40px;
  height: 56px;
  border-radius: 4px;
  flex: 0 0 auto;
  object-fit: cover;
  display: block;
`;

const quiet = css`
  padding: 16px 0 4px;
  display: grid;
  gap: 10px;
  justify-items: start;
`;

const manualForm = css`
  display: grid;
  gap: 10px;
`;

/** 아래 고정 "책 없이 저장할게요" (시안 `.btn.ghost`). TDS FixedBottomCTA 는 파란 주 버튼이라 모양이 달라 Button(weak·dark)을 아래에 고정한다 */
const bottom = css`
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  padding: 12px 20px calc(22px + env(safe-area-inset-bottom));
  background: #ffffff;
  @media (prefers-color-scheme: dark) {
    background: #101013;
  }
`;

const COVER_COLORS = ['#6d5a45', '#3e5c76', '#7a7f4e', '#8b5e83', '#4e7a6f', '#9a6b3c'];

function coverColor(title: string): string {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.codePointAt(0)!) >>> 0;
  return COVER_COLORS[hash % COVER_COLORS.length]!;
}

function Cover({ title, coverUrl }: { title: string; coverUrl: string | null }) {
  if (coverUrl) return <img css={coverBox} src={coverUrl} alt="" />;
  return <span css={coverBox} style={{ background: coverColor(title) }} aria-hidden="true" />;
}

function readDraft(value: unknown): CaptureDraft | null {
  if (typeof value !== 'object' || value === null) return null;
  const v = value as Partial<CaptureDraft>;
  if (typeof v.text !== 'string' || v.text.trim().length === 0) return null;
  if (v.inputType !== 'MANUAL' && v.inputType !== 'PHOTO' && v.inputType !== 'SCREENSHOT') return null;
  return { text: v.text, inputType: v.inputType };
}

function parsePage(raw: string): number | null {
  const n = Number.parseInt(raw, 10);
  return Number.isInteger(n) && n > 0 ? n : null;
}

export function CaptureBookScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const draft = readDraft(location.state);

  useEffect(() => {
    // 적은 문장 없이 들어오면(새로 고침 등) B1 로 보낸다 — 막다른 곳 없음
    if (!draft) navigate(routes.capture, { replace: true });
  }, [draft, navigate]);

  if (!draft) return null;
  return <BookPicker draft={draft} />;
}

function BookPicker({ draft }: { draft: CaptureDraft }) {
  const navigate = useNavigate();
  const create = useCreateQuoteMutation();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [pageText, setPageText] = useState('');
  const [manualOpen, setManualOpen] = useState(false);
  const [manualTitle, setManualTitle] = useState('');
  const [manualAuthor, setManualAuthor] = useState('');

  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), SEARCH_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [query]);

  const searching = query.trim().length > 0;
  const recent = useRecentBooksQuery();
  const search = useBookSearchQuery(debounced);

  const goBack = () => {
    const state: CaptureWriteState = { text: draft.text };
    navigate(routes.captureWrite, { state, replace: true });
  };

  const save = (book: { bookId: number } | { manual: ManualBook } | null) => {
    if (create.isPending) return;
    const request: QuoteCreateRequest = {
      text: draft.text,
      inputType: draft.inputType,
      bookId: book && 'bookId' in book ? book.bookId : null,
      book: book && 'manual' in book ? book.manual : null,
      page: parsePage(pageText),
      firstReflection: null,
    };
    create.mutate(request, {
      onSuccess: (result) => {
        const state: CaptureDoneState = { quote: result.quote };
        // replace: B5 에서 기기 뒤로가기를 하면 B4(두 번 저장)가 아니라 B3m 전 화면으로 간다
        navigate(routes.captureDone, { state, replace: true });
      },
    });
  };

  const openManual = () => {
    setManualTitle(query.trim());
    setManualOpen(true);
  };

  const manualTitleTrimmed = manualTitle.trim();

  return (
    <main css={page}>
      <ScreenHeader title="문장 저장" onBack={goBack} />
      <h2 css={heading}>어느 책의 문장이에요?</h2>

      <TextInput
        type="search"
        aria-label="책 검색"
        placeholder="책 제목이나 지은이로 찾기"
        value={query}
        maxLength={QUERY_MAX_LENGTH}
        onChange={(e) => {
          setQuery(e.target.value);
          setManualOpen(false);
        }}
        disabled={create.isPending}
        autoComplete="off"
      />

      {searching ? (
        <SearchResults
          query={query.trim()}
          debouncedReady={debounced === query.trim()}
          search={search}
          disabled={create.isPending}
          onPick={(b) => save({ bookId: b.id })}
          manualOpen={manualOpen}
          onOpenManual={openManual}
        />
      ) : (
        <RecentBooks recent={recent} disabled={create.isPending} onPick={(b) => save({ bookId: b.id })} />
      )}

      {manualOpen ? (
        <div css={manualForm}>
          <div css={sectionTitle}>직접 적기</div>
          <TextInput
            aria-label="책 제목"
            placeholder="책 제목"
            value={manualTitle}
            maxLength={500}
            onChange={(e) => setManualTitle(e.target.value)}
            disabled={create.isPending}
          />
          <TextInput
            aria-label="지은이"
            placeholder="지은이 (선택)"
            value={manualAuthor}
            maxLength={300}
            onChange={(e) => setManualAuthor(e.target.value)}
            disabled={create.isPending}
          />
          <Button
            size="large"
            display="full"
            disabled={manualTitleTrimmed.length === 0 || create.isPending}
            loading={create.isPending}
            onClick={() =>
              save({ manual: { title: manualTitleTrimmed, author: manualAuthor.trim() || null } })
            }
          >
            이 책으로 저장
          </Button>
        </div>
      ) : null}

      <TextInput
        type="number"
        inputMode="numeric"
        min={1}
        aria-label="쪽수"
        placeholder="쪽수 (선택)"
        value={pageText}
        onChange={(e) => setPageText(e.target.value)}
        disabled={create.isPending}
      />

      {create.isError ? (
        <p css={small} role="alert">
          저장하지 못했어요. 잠시 후 다시 눌러 주세요.
        </p>
      ) : null}

      <div css={bottom}>
        <Button
          size="large"
          display="full"
          variant="weak"
          color="dark"
          disabled={create.isPending}
          loading={create.isPending}
          onClick={() => save(null)}
        >
          책 없이 저장할게요
        </Button>
      </div>
    </main>
  );
}

function BookRow({
  title,
  author,
  coverUrl,
  disabled,
  onPick,
}: {
  title: string;
  author: string | null;
  coverUrl: string | null;
  disabled: boolean;
  onPick: () => void;
}) {
  return (
    <ListRow
      as="li"
      horizontalPadding="small"
      verticalPadding="medium"
      onClick={disabled ? undefined : onPick}
      disabled={disabled}
      left={<Cover title={title} coverUrl={coverUrl} />}
      contents={<ListRow.Texts type="2RowTypeA" top={title} bottom={author ?? '지은이 없음'} />}
      withArrow
    />
  );
}

function RecentBooks({
  recent,
  disabled,
  onPick,
}: {
  recent: ReturnType<typeof useRecentBooksQuery>;
  disabled: boolean;
  onPick: (book: RecentBook) => void;
}) {
  return (
    <div>
      <div css={sectionTitle}>최근 책</div>
      {recent.isPending ? (
        <div css={quiet} role="status" aria-live="polite">
          <Loader size="small" />
        </div>
      ) : recent.isError ? (
        <div css={quiet} role="alert">
          <Text typography="t6" color="#8b95a1">
            최근 책을 불러오지 못했어요. 위에서 책을 찾거나 책 없이 저장할 수 있어요.
          </Text>
          <TextButton size="small" variant="arrow" onClick={() => void recent.refetch()}>
            다시 시도
          </TextButton>
        </div>
      ) : recent.data.books.length === 0 ? (
        <div css={quiet}>
          <Text typography="t6" color="#8b95a1">
            아직 붙인 책이 없어요. 위에서 책 제목이나 지은이로 찾아 주세요.
          </Text>
        </div>
      ) : (
        <ul css={list}>
          {recent.data.books.map((b) => (
            <BookRow
              key={b.id}
              title={b.title}
              author={b.author}
              coverUrl={b.coverUrl}
              disabled={disabled}
              onPick={() => onPick(b)}
            />
          ))}
        </ul>
      )}
    </div>
  );
}

function SearchResults({
  query,
  debouncedReady,
  search,
  disabled,
  onPick,
  manualOpen,
  onOpenManual,
}: {
  query: string;
  debouncedReady: boolean;
  search: ReturnType<typeof useBookSearchQuery>;
  disabled: boolean;
  onPick: (book: BookResponse) => void;
  manualOpen: boolean;
  onOpenManual: () => void;
}) {
  const manualLink = manualOpen ? null : (
    <TextButton size="small" variant="arrow" onClick={onOpenManual} disabled={disabled}>
      찾는 책이 없으면 직접 적기
    </TextButton>
  );

  return (
    <div>
      <div css={sectionTitle}>검색 결과</div>
      {!debouncedReady || search.isPending ? (
        <div css={quiet} role="status" aria-live="polite">
          <Loader size="small" />
          <Text typography="t6" color="#8b95a1">
            찾고 있어요
          </Text>
        </div>
      ) : search.isError ? (
        <div css={quiet} role="alert">
          <Text typography="t6" color="#8b95a1">
            책을 찾지 못했어요. 다시 시도하거나 직접 적을 수 있어요.
          </Text>
          <TextButton size="small" variant="arrow" onClick={() => void search.refetch()}>
            다시 시도
          </TextButton>
          {manualLink}
        </div>
      ) : search.data.books.length === 0 ? (
        <div css={quiet}>
          <Text typography="t6" color="#8b95a1">
            ‘{query}’로 찾은 책이 없어요.
          </Text>
          {manualLink}
        </div>
      ) : (
        <>
          <ul css={list}>
            {search.data.books.map((b) => (
              <BookRow
                key={b.id}
                title={b.title}
                author={b.author}
                coverUrl={b.coverUrl}
                disabled={disabled}
                onPick={() => onPick(b)}
              />
            ))}
          </ul>
          <div css={quiet}>{manualLink}</div>
        </>
      )}
    </div>
  );
}
