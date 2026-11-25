// D4 → 돌아올 시각 바꾸기. 시안 D4 의 "돌아올 시각 바꾸기 ›"는 A4 로 가는데, A4(`WelcomeTimeScreen`)는 첫 사용 흐름 화면이라
// 여기서는 A4 의 시각 선택 부분(제목 · 설명 · 칩 · 안내)만 쓴다. 뒤로 ‹ 는 D4.
// 알림이 꺼져 있으면 저장할 때 동의 창을 먼저 띄운다 (서버는 enabled=false 로 받은 시각을 저장하지 않는다, UserSettingsService).
import { FixedBottomCTA } from '@toss/tds-mobile';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useMeQuery, useUpdateNotificationMutation } from '../api/queries';
import type { MeResponse } from '../api/types';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { TimeChips } from '../components/TimeChips';
import { askNotificationAgreement, DEFAULT_NOTIFY_TIME } from '../lib/notificationFlow';
import { routes } from '../app/routes';
import { ask, heading, page, paragraph, small } from './screenStyles';

export function NotifyTimeScreen() {
  const navigate = useNavigate();
  const me = useMeQuery();
  const goSettings = () => navigate(routes.settings, { replace: true });
  const goHome = () => navigate(routes.home, { replace: true });

  return (
    <main css={page}>
      <ScreenHeader title="설정" onBack={goSettings} />
      {me.isPending ? (
        <LoadingView />
      ) : me.isError ? (
        <MessageView
          role="alert"
          title="잠시 후 다시 열어 주세요"
          description="설정을 불러오지 못했어요."
          onRetry={() => void me.refetch()}
          onHome={goHome}
        />
      ) : (
        <TimeForm me={me.data} onSaved={goSettings} />
      )}
    </main>
  );
}

function TimeForm({ me, onSaved }: { me: MeResponse; onSaved: () => void }) {
  const update = useUpdateNotificationMutation();
  const [time, setTime] = useState(me.notifyTime?.slice(0, 5) ?? DEFAULT_NOTIFY_TIME);
  const [asking, setAsking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const busy = asking || update.isPending;
  const wasOn = me.notifyAgreed && me.notifyTime !== null;

  const save = async () => {
    if (busy) return;
    setMessage(null);
    if (!wasOn) {
      setAsking(true);
      const outcome = await askNotificationAgreement();
      setAsking(false);
      if (outcome.status !== 'agreed') {
        setMessage(outcome.message);
        return;
      }
    }
    update.mutate(
      { enabled: true, notifyTime: time },
      {
        onSuccess: onSaved,
        onError: () => setMessage('시각을 저장하지 못했어요. 잠시 후 다시 눌러 주세요.'),
      },
    );
  };

  return (
    <>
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
      <FixedBottomCTA onClick={() => void save()} loading={busy} disabled={busy}>
        {wasOn ? '저장' : '저장하고 알림 받기'}
      </FixedBottomCTA>
    </>
  );
}
