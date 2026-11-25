// C2 곱씹기 질문 — 시안 prototype.html 의 C2 를 따른다.
// 뒤로 ‹ · "곱씹기" / 작은 글귀 카드 / "곱씹기 질문" + 질문 / 입력칸 "한 줄이면 충분해요" / CTA "남기기" · "건너뛰기"
// 남기기·건너뛰기 → POST /api/quotes/{id}/reflections → C3. 시작 문장(STARTER)은 저장할 곳이 없어 C4 로 바로 간다.
import { css } from '@emotion/react';
import { FixedBottomCTA, Text, TextButton } from '@toss/tds-mobile';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { apiErrorCodes, isApiError } from '../api/errors';
import { usePromptQuery, useReflectMutation, useTodayQuery } from '../api/queries';
import type { QuoteSummary, StarterQuote } from '../api/types';
import { QuoteCard } from '../components/QuoteCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { ThoughtInput } from '../components/ThoughtInput';
import { routes, type DoneState, type TimelineState } from '../app/routes';
import { ask, askQuestion, askWho, page, small } from './screenStyles';

const MAX_BODY_LENGTH = 1000; // 서버 ReflectionRequest.MAX_BODY_LENGTH

const skipRow = css`
  display: grid;
  place-items: center;
  padding-bottom: 4px;
`;

export function ReflectScreen() {
  const navigate = useNavigate();
  const today = useTodayQuery();
  const goHome = () => navigate(routes.home, { replace: true });
  const goBack = () => navigate(routes.today, { replace: true });

  return (
    <main css={page}>
      <ScreenHeader title="곱씹기" onBack={goBack} />
      {today.isPending ? (
        <LoadingView />
      ) : today.isError ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="오늘의 문장을 불러오지 못했어요."
          onRetry={() => void today.refetch()}
          onHome={goHome}
        />
      ) : today.data.kind === 'QUOTE' && today.data.quote ? (
        <QuoteReflect quote={today.data.quote} onHome={goHome} />
      ) : today.data.kind === 'STARTER' && today.data.starter ? (
        <StarterReflect starter={today.data.starter} />
      ) : today.data.kind === 'DONE' ? (
        <MessageView
          title="오늘의 곱씹기를 이미 마쳤어요"
          description="이 문장은 다음에 돌아오면 다시 곱씹을 수 있어요."
          onHome={goHome}
        />
      ) : (
        <MessageView
          title="오늘은 돌아온 문장이 없어요"
          description="문장을 저장하면 내일 돌아와요."
          onHome={goHome}
        />
      )}
    </main>
  );
}

function QuoteReflect({ quote, onHome }: { quote: QuoteSummary; onHome: () => void }) {
  const navigate = useNavigate();
  const prompt = usePromptQuery(quote.id);
  const reflect = useReflectMutation(quote.id);
  const [body, setBody] = useState('');

  const submit = (text: string | null) => {
    if (reflect.isPending) return;
    reflect.mutate(
      { body: text },
      {
        onSuccess: (result) => {
          const state: TimelineState = {
            quoteId: quote.id,
            todayBody: result.reflection?.body ?? null,
            nextReviewAt: result.nextReviewAt,
          };
          // replace: C3 에서 뒤로 가면 C2 가 아니라 C1(이미 마침)로 가게 한다. 두 번 저장(409)을 막는다
          navigate(routes.timeline, { state, replace: true });
        },
      },
    );
  };

  if (reflect.isError && isApiError(reflect.error, apiErrorCodes.quoteNotDue)) {
    return (
      <MessageView
        title="오늘의 곱씹기를 이미 마쳤어요"
        description={reflect.error.message}
        onHome={onHome}
      />
    );
  }

  const trimmed = body.trim();

  return (
    <>
      <QuoteCard text={quote.text} />

      <div css={ask}>
        <div css={askWho}>곱씹기 질문</div>
        {prompt.isPending ? (
          <Text typography="t6" color="#8b95a1">
            질문을 고르고 있어요
          </Text>
        ) : prompt.isError ? (
          <div>
            <div css={askQuestion}>이 문장을 다시 읽으니 어떤 생각이 드나요?</div>
            <TextButton size="small" variant="arrow" onClick={() => void prompt.refetch()}>
              질문 다시 불러오기
            </TextButton>
          </div>
        ) : (
          <div css={askQuestion}>{prompt.data.question}</div>
        )}
      </div>

      <ThoughtInput
        aria-label="오늘의 생각"
        placeholder="한 줄이면 충분해요"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={MAX_BODY_LENGTH}
        disabled={reflect.isPending}
      />

      {reflect.isError ? (
        <p css={small} role="alert">
          저장하지 못했어요. 잠시 후 다시 눌러 주세요.
        </p>
      ) : null}

      <FixedBottomCTA
        onClick={() => submit(trimmed)}
        disabled={trimmed.length === 0 || reflect.isPending}
        loading={reflect.isPending}
        bottomAccessory={
          <div css={skipRow}>
            <TextButton
              size="medium"
              color="#4e5968"
              onClick={() => submit(null)}
              disabled={reflect.isPending}
            >
              건너뛰기
            </TextButton>
          </div>
        }
      >
        남기기
      </FixedBottomCTA>
    </>
  );
}

/** 시작 문장은 내 글귀가 아니라 서버에 생각을 저장할 수 없다 (types.ts StarterQuote). 체험만 하고 C4 로 간다 */
function StarterReflect({ starter }: { starter: StarterQuote }) {
  const navigate = useNavigate();
  const [body, setBody] = useState('');
  const finish = () => {
    const state: DoneState = { kind: 'starter' };
    navigate(routes.done, { state, replace: true });
  };

  return (
    <>
      <QuoteCard text={starter.text} />
      <div css={ask}>
        <div css={askWho}>곱씹기 질문</div>
        <div css={askQuestion}>{starter.question}</div>
      </div>
      <ThoughtInput
        aria-label="오늘의 생각"
        placeholder="한 줄이면 충분해요"
        value={body}
        onChange={(e) => setBody(e.target.value)}
        maxLength={MAX_BODY_LENGTH}
      />
      <p css={small}>이 문장은 예시라 생각이 저장되지 않아요. 내 문장을 저장하면 그 문장에 생각이 쌓여요.</p>
      <FixedBottomCTA
        onClick={finish}
        disabled={body.trim().length === 0}
        bottomAccessory={
          <div css={skipRow}>
            <TextButton size="medium" color="#4e5968" onClick={finish}>
              건너뛰기
            </TextButton>
          </div>
        }
      >
        남기기
      </FixedBottomCTA>
    </>
  );
}
