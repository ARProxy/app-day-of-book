// A4 돌아올 시각 정하기 — 시안 prototype.html 의 A4 를 따른다.
// 뒤로 ‹(A3) · "문장일기" / "문장이 언제 돌아오면 좋을까요?" / 설명 / 칩(출근길 7:30 기본) / 동의문 요지 / CTA "받을게요" · "괜찮아요"
// 받을게요 → 토스 알림 동의 창(A5, sdk/notification.ts) → 동의하면 PUT /api/settings/notification → 홈.
//   거절·오류면 이 화면에 남아 문구만 보인다 (시안 A5 "닫기" → A4). 괜찮아요 → 홈 (찜하기 안내가 보이도록 "물어봤음"을 남긴다, 시안 A4 메모).
// 어느 쪽이든 첫 화면을 끝낸 것으로 기록해 홈이 다시 A1 로 보내지 않는다 (lib/intro.ts).
import { css } from '@emotion/react';
import { FixedBottomCTA, TextButton } from '@toss/tds-mobile';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useUpdateNotificationMutation } from '../api/queries';
import { ScreenHeader } from '../components/ScreenHeader';
import { TimeChips } from '../components/TimeChips';
import { markIntroFinished } from '../lib/intro';
import { markNotificationAsked } from '../lib/notificationAsk';
import { askNotificationAgreement, DEFAULT_NOTIFY_TIME } from '../lib/notificationFlow';
import { routes } from '../app/routes';
import { ask, heading, page, paragraph, small } from './screenStyles';

const skipRow = css`
  display: grid;
  place-items: center;
  padding-bottom: 4px;
`;

export function WelcomeTimeScreen() {
  const navigate = useNavigate();
  const update = useUpdateNotificationMutation();
  const [time, setTime] = useState(DEFAULT_NOTIFY_TIME);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busy = asking || update.isPending;

  const finish = () => {
    markIntroFinished();
    navigate(routes.home, { replace: true });
  };

  const accept = async () => {
    if (busy) return;
    setMessage(null);
    setAsking(true);
    const outcome = await askNotificationAgreement();
    setAsking(false);
    if (outcome.status !== 'agreed') {
      setMessage(outcome.message);
      return;
    }
    update.mutate(
      { enabled: true, notifyTime: time },
      {
        onSuccess: finish,
        onError: () => setMessage('시각을 저장하지 못했어요. 잠시 후 다시 눌러 주세요.'),
      },
    );
  };

  const decline = () => {
    if (busy) return;
    markNotificationAsked();
    finish();
  };

  return (
    <main css={page}>
      <ScreenHeader title="문장일기" onBack={() => navigate(routes.welcomeSave, { replace: true })} />
      <h2 css={heading}>
        문장이 언제
        <br />
        돌아오면 좋을까요?
      </h2>
      <p css={paragraph}>정한 시각에 하루 한 문장만 보내 드려요.</p>
      <TimeChips value={time} onChange={setTime} disabled={busy} />
      <div css={ask}>
        <p css={[paragraph, { fontSize: 13.5 }]}>
          매일 정한 시각에, 내가 저장한 글귀 1개를 알림으로 보내요. 설정에서 언제든 바꾸거나 끌 수 있어요.
        </p>
      </div>
      {message ? (
        <p css={small} role="status">
          {message}
        </p>
      ) : null}
      <FixedBottomCTA
        onClick={() => void accept()}
        loading={busy}
        disabled={busy}
        bottomAccessory={
          <div css={skipRow}>
            <TextButton size="medium" color="#4e5968" onClick={decline} disabled={busy}>
              괜찮아요
            </TextButton>
          </div>
        }
      >
        받을게요
      </FixedBottomCTA>
    </main>
  );
}
