// D2 문장 타임라인 — 시안 prototype.html 의 D2 를 따른다.
// 뒤로 ‹ · "문장 일기" / 작은 글귀 카드(출처 · 쪽) / "이 문장에 남긴 생각" + 날짜별 타임라인 / "다음에 돌아오는 날: M월 D일 (N일 간격)"
// / "문장 고치기" · "삭제". 고치기는 같은 화면에서 문장만 바꾼다(PATCH, 폼 전체), 삭제는 한 번 더 물은 뒤 지우고 뒤로 간다.
import { css } from '@emotion/react';
import { Button, Text, TextButton } from '@toss/tds-mobile';
import { useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router';
import { apiErrorCodes, isApiError } from '../api/errors';
import { useDeleteQuoteMutation, useQuoteQuery, useUpdateQuoteMutation } from '../api/queries';
import type { QuoteDetailResponse, QuoteUpdateRequest } from '../api/types';
import { QuoteCard, formatSource } from '../components/QuoteCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { ThoughtInput } from '../components/ThoughtInput';
import { Timeline } from '../components/Timeline';
import { dayDiff, formatMonthDay, parseIsoDate } from '../lib/dates';
import { routes, type QuoteScreenState } from '../app/routes';
import { page, small } from './screenStyles';

const MAX_TEXT_LENGTH = 2000; // 서버 QuoteCreateRequest.MAX_TEXT_LENGTH

const sectionTitle = css`
  font-weight: 700;
  font-size: 17px;
  margin: 6px 0 -6px;
`;

/** 시안 `.consent` — 회색 안내 상자 */
const note = css`
  background: #f2f4f6;
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 13.5px;
  line-height: 1.5;
  color: #4e5968;
  @media (prefers-color-scheme: dark) {
    background: #202027;
    color: #b0b0b8;
  }
`;

const row2 = css`
  display: flex;
  justify-content: space-between;
  align-items: center;
`;

const danger = css`
  color: #f04452;
`;

const stack = css`
  display: grid;
  gap: 10px;
`;

const buttons = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
`;

function readFrom(value: unknown): string {
  const from = (value as Partial<QuoteScreenState> | null)?.from;
  return typeof from === 'string' && from.startsWith('/') ? from : routes.home;
}

export function QuoteScreen() {
  const navigate = useNavigate();
  const location = useLocation();
  const params = useParams<{ id: string }>();
  const id = Number.parseInt(params.id ?? '', 10);
  const quoteId = Number.isInteger(id) && id > 0 ? id : null;
  const detail = useQuoteQuery(quoteId);
  const from = readFrom(location.state);
  const goBack = () => navigate(from, { replace: true });
  const goHome = () => navigate(routes.home, { replace: true });

  return (
    <main css={page}>
      <ScreenHeader title="문장 일기" onBack={goBack} />
      {quoteId === null || (detail.isError && isApiError(detail.error, apiErrorCodes.quoteNotFound)) ? (
        <MessageView
          role="alert"
          title="문장을 찾을 수 없어요"
          description="지워졌거나 주소가 잘못됐어요."
          onHome={goHome}
        />
      ) : detail.isPending ? (
        <LoadingView />
      ) : detail.isError ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="문장을 불러오지 못했어요."
          onRetry={() => void detail.refetch()}
          onHome={goHome}
        />
      ) : (
        <QuoteBody detail={detail.data} onDeleted={goBack} />
      )}
    </main>
  );
}

/** 시안 "다음에 돌아오는 날: 12월 14일 (21일 간격)". 간격은 마지막으로 돌아온 날(없으면 저장한 날)부터 다음 날까지 */
function nextReturnLine(detail: QuoteDetailResponse): { day: string; interval: number | null } | null {
  const q = detail.quote;
  const next = q.nextReviewAt ? parseIsoDate(q.nextReviewAt) : null;
  if (!next) return null;
  const now = new Date();
  const day = dayDiff(now, next) <= 0 ? '오늘' : formatMonthDay(next);
  const base = parseIsoDate(q.lastReviewedAt ?? q.createdAt);
  const interval = base ? dayDiff(base, next) : null;
  return { day, interval: interval !== null && interval > 0 ? interval : null };
}

function QuoteBody({ detail, onDeleted }: { detail: QuoteDetailResponse; onDeleted: () => void }) {
  const q = detail.quote;
  const update = useUpdateQuoteMutation(q.id);
  const remove = useDeleteQuoteMutation(q.id);
  const [mode, setMode] = useState<'view' | 'edit' | 'confirmDelete'>('view');
  const [draft, setDraft] = useState(q.text);
  const busy = update.isPending || remove.isPending;

  const source = [formatSource(q.book?.author, q.book?.title), q.page ? `${q.page}쪽` : '']
    .filter(Boolean)
    .join(' · ');
  const next = nextReturnLine(detail);

  const entries = detail.reflections.map((r) => {
    const at = parseIsoDate(r.createdAt);
    return { key: r.id, label: at ? formatMonthDay(at) : '', body: r.body };
  });

  const startEdit = () => {
    setDraft(q.text);
    update.reset();
    setMode('edit');
  };

  const saveEdit = () => {
    const text = draft.trim();
    if (!text || busy) return;
    // 서버 PATCH 는 폼 전체를 받는다 — 책·쪽수는 그대로 다시 보낸다
    const request: QuoteUpdateRequest = { text, bookId: q.book?.id ?? null, book: null, page: q.page };
    update.mutate(request, { onSuccess: () => setMode('view') });
  };

  const confirmDelete = () => {
    if (busy) return;
    remove.mutate(undefined, { onSuccess: onDeleted });
  };

  return (
    <>
      {mode === 'edit' ? (
        <div css={stack}>
          <ThoughtInput
            aria-label="문장 고치기"
            value={draft}
            maxLength={MAX_TEXT_LENGTH}
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
          />
          {update.isError ? (
            <p css={small} role="alert">
              고치지 못했어요. 잠시 후 다시 눌러 주세요.
            </p>
          ) : null}
          <div css={buttons}>
            <Button size="large" variant="weak" color="dark" disabled={busy} onClick={() => setMode('view')}>
              취소
            </Button>
            <Button
              size="large"
              disabled={busy || draft.trim().length === 0}
              loading={update.isPending}
              onClick={saveEdit}
            >
              저장
            </Button>
          </div>
        </div>
      ) : (
        <QuoteCard text={q.text} source={source || undefined} />
      )}

      <div>
        <div css={sectionTitle}>이 문장에 남긴 생각</div>
        {entries.length === 0 ? (
          <div style={{ padding: '16px 0 4px' }}>
            <Text typography="t6" color="#8b95a1">
              아직 남긴 생각이 없어요. 문장이 돌아오는 날 첫 생각을 남길 수 있어요.
            </Text>
          </div>
        ) : (
          <div style={{ paddingTop: 14 }}>
            <Timeline entries={entries} />
          </div>
        )}
      </div>

      {next ? (
        <div css={note}>
          다음에 돌아오는 날: <b>{next.day}</b>
          {next.interval !== null ? ` (${next.interval}일 간격)` : ''}
        </div>
      ) : null}

      {mode === 'confirmDelete' ? (
        <div css={stack} role="alertdialog" aria-label="문장 삭제">
          <div css={note}>이 문장과 남긴 생각이 모두 지워져요.</div>
          {remove.isError ? (
            <p css={small} role="alert">
              지우지 못했어요. 잠시 후 다시 눌러 주세요.
            </p>
          ) : null}
          <div css={buttons}>
            <Button size="large" variant="weak" color="dark" disabled={busy} onClick={() => setMode('view')}>
              취소
            </Button>
            <Button
              size="large"
              color="danger"
              disabled={busy}
              loading={remove.isPending}
              onClick={confirmDelete}
            >
              지우기
            </Button>
          </div>
        </div>
      ) : mode === 'view' ? (
        <div css={row2}>
          <TextButton size="small" onClick={startEdit}>
            문장 고치기
          </TextButton>
          <TextButton size="small" onClick={() => setMode('confirmDelete')}>
            <span css={danger}>삭제</span>
          </TextButton>
        </div>
      ) : null}
    </>
  );
}
