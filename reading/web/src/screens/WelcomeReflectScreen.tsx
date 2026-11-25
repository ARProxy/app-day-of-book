// A2 곱씹기 체험 — 시안 prototype.html 의 A2 를 따른다.
// 뒤로 ‹(A1) · "곱씹기" / 작은 글귀 카드(출처) / "곱씹기 질문" + 질문 / 입력칸 "한 줄이면 충분해요" / 안내 / CTA "남기기" · "건너뛰기" → A3
// 시안의 안내 "이 생각은 다음에 이 문장이 돌아올 때 다시 보여 드려요"는 쓰지 않는다: 시작 묶음 문장은 내 글귀가 아니라 서버에 생각을
// 저장할 API 가 없어(backend-design.md 5절) 지킬 수 없는 약속이다. C2 의 시작 문장과 같은 문구로 사실대로 알린다 (frontend-stack.md 14절).
import { css } from '@emotion/react';
import { FixedBottomCTA, TextButton } from '@toss/tds-mobile';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useStarterQuery } from '../api/queries';
import { QuoteCard, formatWork } from '../components/QuoteCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { ThoughtInput } from '../components/ThoughtInput';
import { routes } from '../app/routes';
import { ask, askQuestion, askWho, page, small } from './screenStyles';

const MAX_BODY_LENGTH = 1000; // 서버 ReflectionRequest.MAX_BODY_LENGTH 와 같게 (체험이라 보내지는 않는다)

const skipRow = css`
  display: grid;
  place-items: center;
  padding-bottom: 4px;
`;

export function WelcomeReflectScreen() {
  const navigate = useNavigate();
  const starter = useStarterQuery();
  const [body, setBody] = useState('');
  const goBack = () => navigate(routes.welcome, { replace: true });
  const goNext = () => navigate(routes.welcomeSave);

  return (
    <main css={page}>
      <ScreenHeader title="곱씹기" onBack={goBack} />
      {starter.isPending ? (
        <LoadingView />
      ) : starter.isError || !starter.data.starter ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="예시 문장을 불러오지 못했어요."
          onRetry={() => void starter.refetch()}
          onHome={goBack}
        />
      ) : (
        <>
          <QuoteCard
            text={starter.data.starter.text}
            source={formatWork(starter.data.starter.author, starter.data.starter.work)}
          />
          <div css={ask}>
            <div css={askWho}>곱씹기 질문</div>
            <div css={askQuestion}>{starter.data.starter.question}</div>
          </div>
          <ThoughtInput
            aria-label="곱씹기 답"
            placeholder="한 줄이면 충분해요"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            maxLength={MAX_BODY_LENGTH}
          />
          <p css={small}>
            이 문장은 예시라 생각이 저장되지 않아요. 내 문장을 저장하면 그 문장에 생각이 쌓여요.
          </p>
          <FixedBottomCTA
            onClick={goNext}
            disabled={body.trim().length === 0}
            bottomAccessory={
              <div css={skipRow}>
                <TextButton size="medium" color="#4e5968" onClick={goNext}>
                  건너뛰기
                </TextButton>
              </div>
            }
          >
            남기기
          </FixedBottomCTA>
        </>
      )}
    </main>
  );
}
