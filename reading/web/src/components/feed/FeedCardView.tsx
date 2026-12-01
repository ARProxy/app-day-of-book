// 글귀 카드 한 장 (시안 home-v3.html ① 홈 `.card`). 누구 것 + 명조 글귀 + 한 줄 생각 + CSS 표지 + 책·저자 + (남의 글귀면) 담기.
// 카드 탭 → 상세와 공유 ↗ 는 D-I45 범위 밖이라 그리지 않는다 (상세 화면이 생길 때 붙인다)
import type { FeedCard, FeedOwner } from '../../api/feed';
import { CssCover } from './CssCover';
import * as s from './cardStyles';

export const SAVE_LABEL = '＋ 담기';
export const SAVED_LABEL = '✓ 담았어요';

function Who({ owner }: { owner: FeedOwner }) {
  if (owner.kind === 'me') {
    return (
      <div css={s.who}>
        <span css={[s.avatar, s.avatarColors.me]} aria-hidden="true">
          나
        </span>
        <span>
          <b>내 글귀</b> <span css={s.dot}>·</span> {owner.when}
        </span>
      </div>
    );
  }
  if (owner.kind === 'friend') {
    return (
      <div css={s.who}>
        <span css={[s.avatar, s.avatarColors[owner.avatar]]} aria-hidden="true">
          {owner.initial}
        </span>
        <span>
          <b>{owner.name}</b>의 글귀 <span css={s.dot}>·</span> {owner.when}
        </span>
      </div>
    );
  }
  return (
    <div css={s.who}>
      <span css={[s.avatar, s.avatarColors.pub]} aria-hidden="true">
        {owner.initial}
      </span>
      <span>
        <b>{owner.name}</b> <span css={s.dot}>·</span> 모두에게{owner.when ? ` · ${owner.when}` : ''}
      </span>
    </div>
  );
}

export function FeedCardView({
  card,
  saved,
  onToggleSave,
  onNext,
  hint,
}: {
  card: FeedCard;
  saved: boolean;
  onToggleSave: () => void;
  /** 없으면 마지막 카드 — ↓ 버튼을 그리지 않는다 */
  onNext?: () => void;
  /** 카드 아래 작은 안내. 첫 카드 "위로 밀면 다음 글귀", 마지막 카드 "오늘 글귀는 여기까지" */
  hint?: string;
}) {
  const mine = card.owner.kind === 'me';
  return (
    <article css={[s.card, s.tones[card.tone]]} data-testid={`feed-card-${card.id}`} data-tone={card.tone}>
      <Who owner={card.owner} />
      <div css={s.quote}>
        <div css={s.mark} aria-hidden="true">
          “
        </div>
        <p css={[s.quoteText, card.long ? s.quoteTextLong : null]}>{card.text}</p>
        <p css={s.thought}>
          {card.thought}
          {card.thoughtBold ? <b>{card.thoughtBold}</b> : null}
        </p>
      </div>
      <div css={s.source}>
        <CssCover label={card.book.coverLabel} style={card.book.cover} />
        <div css={s.srcText}>
          <div className="t">{card.book.title}</div>
          <div className="a">{card.book.byline}</div>
        </div>
        {mine ? null : (
          <div css={s.acts}>
            <button
              type="button"
              css={[s.act, saved ? s.actSaved : null]}
              aria-pressed={saved}
              onClick={onToggleSave}
            >
              {saved ? SAVED_LABEL : SAVE_LABEL}
            </button>
          </div>
        )}
      </div>
      {onNext ? (
        <button type="button" css={s.next} aria-label="다음 글귀" onClick={onNext}>
          ↓
        </button>
      ) : null}
      {hint ? <div css={s.swipeHint}>{hint}</div> : null}
    </article>
  );
}
