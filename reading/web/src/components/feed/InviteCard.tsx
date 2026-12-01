// 친구 0명 상태에서 친구 카드 자리에 들어가는 초대 카드 (시안 home-v3.html `.card.forest.invite`).
// 표지 세 권 + "친구가 어제 밑줄 친 문장이 여기 올라와요." + 친구 연결하기 (TDS 주 버튼 모양)
import { css } from '@emotion/react';
import { Button } from '@toss/tds-mobile';
import { CssCover } from './CssCover';
import * as s from './cardStyles';

const body = css`
  flex: 1;
  display: flex;
  flex-direction: column;
  justify-content: center;
  align-items: flex-start;
  gap: 14px;
  position: relative;
  & h2 {
    margin: 0;
    font:
      400 26px/1.5 var(--serif),
      serif;
    word-break: keep-all;
  }
  & p {
    margin: 0;
    color: var(--c-sub);
    font-size: 15px;
    word-break: keep-all;
  }
`;

const shelfRow = css`
  display: flex;
  gap: 10px;
  margin-bottom: 8px;
  & > div {
    opacity: 0.9;
  }
`;

const ctaBox = css`
  max-width: 220px;
  width: 100%;
`;

export function InviteCard({ onConnect, onNext }: { onConnect: () => void; onNext?: () => void }) {
  return (
    <article css={[s.card, s.tones.forest]} data-testid="feed-card-invite" data-tone="forest">
      <div css={s.who}>
        <span css={[s.avatar, s.avatarColors.fr2]} aria-hidden="true">
          ?
        </span>
        <span>
          <b>친구</b>의 글귀 자리
        </span>
      </div>
      <div css={body}>
        <div css={shelfRow} aria-hidden="true">
          <CssCover label="데미안" style="demian" />
          <CssCover label="참을 수 없는 존재의 가벼움" style="kundera" />
          <CssCover label="소년이 온다" style="hangang" />
        </div>
        <h2>
          친구가 어제 밑줄 친 문장이
          <br />
          여기 올라와요.
        </h2>
        <p>책 한 권만 같이 읽는 사람이 있으면 돼요. 코드 6자리로 연결해요.</p>
        <div css={ctaBox}>
          <Button display="block" size="large" onClick={onConnect}>
            친구 연결하기
          </Button>
        </div>
      </div>
      {onNext ? (
        <button type="button" css={s.next} aria-label="다음 글귀" onClick={onNext}>
          ↓
        </button>
      ) : null}
      {onNext ? <div css={s.swipeHint}>위로 밀면 모두의 글귀</div> : null}
    </article>
  );
}
