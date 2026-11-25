// A1 첫 화면 (처음 사용자) — 시안 prototype.html 의 A1 을 따른다.
// 뒤로 없음 · "문장일기" / "읽은 문장이 다시 돌아와요" / 설명 / 예시 문장 카드(출처 · "예시 문장") / "먼저 이 문장으로 한 번 곱씹어 볼까요? …" / CTA "이 문장 곱씹어 보기"
// 로그인·알림 동의를 먼저 묻지 않는다 (흐름도 A). 문장은 `GET /api/starter`(시작 묶음)에서 받는다.
// 홈이 "저장한 문장이 없고 첫 화면을 끝내지 않은" 사용자를 여기로 보낸다 (lib/intro.ts).
import { css } from '@emotion/react';
import { Button, FixedBottomCTA } from '@toss/tds-mobile';
import { useNavigate } from 'react-router';
import { useStarterQuery } from '../api/queries';
import { QuoteCard, formatWork } from '../components/QuoteCard';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { routes } from '../app/routes';
import { heading, page, paragraph, small } from './screenStyles';

/** 시안 `.quote .src` — 출처 왼쪽, "예시 문장" 오른쪽 */
const spread = css`
  display: flex;
  justify-content: space-between;
  gap: 8px;
`;

export function WelcomeScreen() {
  const navigate = useNavigate();
  const starter = useStarterQuery();
  const goReflect = () => navigate(routes.welcomeReflect);
  const goSave = () => navigate(routes.welcomeSave);

  return (
    <main css={page}>
      <ScreenHeader title="문장일기" />
      <h2 css={heading}>
        읽은 문장이
        <br />
        다시 돌아와요
      </h2>
      <p css={paragraph}>
        마음에 남은 문장을 저장하면, 며칠 뒤 다시 찾아와요. 그때마다 남긴 생각이 쌓여 나만의 문장 일기가 돼요.
      </p>

      {starter.isPending ? (
        <LoadingView />
      ) : starter.isError ? (
        // 예시 문장이 없어도 막다른 곳이 되지 않게 내 문장 저장(A3)으로 갈 길을 둔다. "홈으로"는 다시 여기로 돌아오므로 두지 않는다
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="예시 문장을 불러오지 못했어요."
          onRetry={() => void starter.refetch()}
        >
          <Button size="medium" variant="weak" color="dark" onClick={goSave}>
            내 문장부터 저장하기
          </Button>
        </MessageView>
      ) : starter.data.starter ? (
        <>
          <QuoteCard
            text={starter.data.starter.text}
            source={
              <span css={spread}>
                <span>{formatWork(starter.data.starter.author, starter.data.starter.work)}</span>
                <span>예시 문장</span>
              </span>
            }
          />
          <p css={small}>먼저 이 문장으로 한 번 곱씹어 볼까요? 가입 없이 바로 할 수 있어요.</p>
          <FixedBottomCTA onClick={goReflect}>이 문장 곱씹어 보기</FixedBottomCTA>
        </>
      ) : (
        // 시작 묶음이 비어 있으면(서버 `starter: null`) 체험 없이 내 문장 저장으로
        <>
          <p css={small}>읽고 있는 책에서 한 문장만 넣어 보세요. 가입 없이 바로 할 수 있어요.</p>
          <FixedBottomCTA onClick={goSave}>내 문장 저장해 보기</FixedBottomCTA>
        </>
      )}
    </main>
  );
}
