// D4 설정 — 시안 prototype.html 의 D4 를 따른다.
// 뒤로 ‹(홈) · "설정" / "문장이 돌아오는 알림 · 매일 오전 7:30" + 켜기/끄기 / "돌아올 시각 바꾸기 ›" / "내 문장 모두 지우기"(빨강)
// / 안내 "지금은 로그인 없이 이 기기에만 저장돼요. 기기를 바꾸면 문장이 옮겨지지 않아요."
// 시안의 "토스로 로그인해서 문장 지키기 (준비 중)" 줄은 넣지 않는다 — frontend-stack.md 2절 "MVP에서는 버튼을 숨긴다"(사업자 등록 뒤),
// 출시 품질 기준 3 ("준비 중"은 사진 입력에만). "처음 사용자 화면 보기 (시안용)"도 시안 전용 버튼이라 넣지 않는다.
import { css } from '@emotion/react';
import { Button, ListRow, Text } from '@toss/tds-mobile';
import { useState } from 'react';
import { useNavigate } from 'react-router';
import { useDeleteMeMutation, useMeQuery, useUpdateNotificationMutation } from '../api/queries';
import type { MeResponse } from '../api/types';
import { ScreenHeader } from '../components/ScreenHeader';
import { LoadingView, MessageView } from '../components/StatusView';
import { ToggleSwitch } from '../components/ToggleSwitch';
import { formatClock } from '../lib/dates';
import { askNotificationAgreement, DEFAULT_NOTIFY_TIME } from '../lib/notificationFlow';
import { routes } from '../app/routes';
import { page, small } from './screenStyles';

const list = css`
  list-style: none;
  margin: 0 -16px;
  padding: 0;
`;

/** 시안 `.consent` */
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

const stack = css`
  display: grid;
  gap: 10px;
`;

const buttons = css`
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
`;

export function SettingsScreen() {
  const navigate = useNavigate();
  const me = useMeQuery();
  const goHome = () => navigate(routes.home, { replace: true });

  return (
    <main css={page}>
      <ScreenHeader title="설정" onBack={goHome} />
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
        <SettingsBody me={me.data} onWiped={goHome} />
      )}
    </main>
  );
}

function SettingsBody({ me, onWiped }: { me: MeResponse; onWiped: () => void }) {
  const navigate = useNavigate();
  const updateNotification = useUpdateNotificationMutation();
  const deleteMe = useDeleteMeMutation();
  const [message, setMessage] = useState<string | null>(null);
  const [asking, setAsking] = useState(false);
  const [confirmWipe, setConfirmWipe] = useState(false);

  const on = me.notifyAgreed && me.notifyTime !== null;
  const busy = asking || updateNotification.isPending || deleteMe.isPending;

  const toggle = async (next: boolean) => {
    if (busy) return;
    setMessage(null);
    if (!next) {
      updateNotification.mutate(
        { enabled: false, notifyTime: null },
        { onError: () => setMessage('알림을 끄지 못했어요. 잠시 후 다시 시도해 주세요.') },
      );
      return;
    }
    // 다시 켤 때도 동의 창을 띄운다 (서버가 동의 시각을 새로 적는다, sdk/notification.ts 머리말)
    setAsking(true);
    const outcome = await askNotificationAgreement();
    setAsking(false);
    if (outcome.status !== 'agreed') {
      setMessage(outcome.message);
      return;
    }
    updateNotification.mutate(
      { enabled: true, notifyTime: me.notifyTime ?? DEFAULT_NOTIFY_TIME },
      { onError: () => setMessage('알림을 켜지 못했어요. 잠시 후 다시 시도해 주세요.') },
    );
  };

  const wipe = async () => {
    if (busy) return;
    try {
      // 세션·첫 화면 표시·캐시 정리는 useDeleteMeMutation.onSuccess 가 한다 (탈퇴 = 새 사용자).
      // mutateAsync 로 기다리는 이유: mutate 의 호출 지점 콜백은 캐시 정리로 이 컴포넌트가 다시 그려지는 사이 건너뛸 수 있다 (D-I21)
      await deleteMe.mutateAsync();
    } catch {
      return; // 상자 안에 "지우지 못했어요" 가 보인다 (deleteMe.isError). 취소·다시 누르기가 남아 있다
    }
    // 홈으로 → 홈이 "저장한 문장 없음 + 첫 화면 안 봄" 을 보고 A1 로 보낸다
    onWiped();
  };

  return (
    <>
      <ul css={list}>
        <ListRow
          as="li"
          horizontalPadding="small"
          verticalPadding="medium"
          contents={
            <ListRow.Texts
              type="2RowTypeA"
              top="문장이 돌아오는 알림"
              bottom={on && me.notifyTime ? `매일 ${formatClock(me.notifyTime)}` : '꺼져 있어요'}
            />
          }
          right={
            <ToggleSwitch
              checked={on}
              disabled={busy}
              aria-label="문장이 돌아오는 알림"
              onChange={(next) => void toggle(next)}
            />
          }
        />
        <ListRow
          as="li"
          horizontalPadding="small"
          verticalPadding="medium"
          onClick={busy ? undefined : () => navigate(routes.settingsTime)}
          contents={<ListRow.Texts type="1RowTypeA" top="돌아올 시각 바꾸기" />}
          withArrow
        />
        <ListRow
          as="li"
          horizontalPadding="small"
          verticalPadding="medium"
          onClick={busy || confirmWipe ? undefined : () => setConfirmWipe(true)}
          contents={
            <ListRow.Texts
              type="1RowTypeA"
              top={
                <Text typography="t5" fontWeight="semibold" color="#f04452">
                  내 문장 모두 지우기
                </Text>
              }
            />
          }
        />
      </ul>

      {message ? (
        <p css={small} role="status">
          {message}
        </p>
      ) : null}

      {confirmWipe ? (
        <div css={stack} role="alertdialog" aria-label="내 문장 모두 지우기">
          <div css={note}>저장한 문장과 생각이 모두 지워져요. 되돌릴 수 없어요.</div>
          {deleteMe.isError ? (
            <p css={small} role="alert">
              지우지 못했어요. 잠시 후 다시 눌러 주세요.
            </p>
          ) : null}
          <div css={buttons}>
            <Button
              size="large"
              variant="weak"
              color="dark"
              disabled={busy}
              onClick={() => setConfirmWipe(false)}
            >
              취소
            </Button>
            <Button
              size="large"
              color="danger"
              disabled={busy}
              loading={deleteMe.isPending}
              onClick={() => void wipe()}
            >
              모두 지우기
            </Button>
          </div>
        </div>
      ) : null}

      <div css={note}>지금은 로그인 없이 이 기기에만 저장돼요. 기기를 바꾸면 문장이 옮겨지지 않아요.</div>
    </>
  );
}
