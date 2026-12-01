// 글귀 홈 (시안 home-v3.html ① 홈, 제안서 D-P5). 글귀 한 장이 화면을 꽉 채우고 위로 밀면(또는 ↓) 다음 장.
// 위 칩 나 / 친구 / 모두(기본). 친구 0명이면 친구 카드 자리에 초대 카드 한 장. 남의 글귀에만 "담기".
// 가짜 모드: `?friends=0` 쿼리로 친구 0명 상태를 볼 수 있다 (시안 오른쪽 메모의 "친구 0명으로 보기" 토글)
import { css } from '@emotion/react';
import { Button, Loader, Text } from '@toss/tds-mobile';
import { useRef, useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { resolveApiMode } from '../api/config';
import { filterCards, useFeedQuery, type FeedCard, type FeedScope } from '../api/feed';
import { FeedCardView } from '../components/feed/FeedCardView';
import { FriendSheet } from '../components/feed/FriendSheet';
import { InviteCard } from '../components/feed/InviteCard';
import { ScopeChips } from '../components/feed/ScopeChips';
import * as s from '../components/feed/cardStyles';

const screen = css`
  position: fixed;
  inset: 0;
  background: var(--app-bg);
  color: var(--ink);
  font-family: var(--sans);
  overflow: hidden;
`;

const feed = css`
  position: absolute;
  inset: 0;
  overflow-y: auto;
  scroll-snap-type: y mandatory;
  scrollbar-width: none;
  &::-webkit-scrollbar {
    display: none;
  }
`;

const statusCard = css`
  height: 100%;
  display: grid;
  place-items: center;
  align-content: center;
  gap: 12px;
  padding: 0 28px;
  text-align: center;
`;

export const FIRST_HINT = '위로 밀면 다음 글귀';
export const LAST_HINT = '오늘 글귀는 여기까지';

/** 피드 한 장. 초대 카드는 친구 카드 자리(첫 친구 카드가 있던 곳, 없으면 첫 "내 글귀" 다음)에 들어간다 */
type Slot = { kind: 'card'; card: FeedCard } | { kind: 'invite' };

export function buildSlots(cards: FeedCard[], scope: FeedScope, friendCount: number): Slot[] {
  const visible = filterCards(cards, scope, friendCount).map<Slot>((card) => ({ kind: 'card', card }));
  if (friendCount > 0 || scope === 'me') return visible;
  if (scope === 'friend') return [{ kind: 'invite' }];
  // 모두: 시안은 친구 카드(2번) 자리에 초대 카드 → 첫 카드 다음
  const at = Math.min(1, visible.length);
  return [...visible.slice(0, at), { kind: 'invite' }, ...visible.slice(at)];
}

export function FeedHomeScreen() {
  const [searchParams] = useSearchParams();
  const [scope, setScope] = useState<FeedScope>('all');
  const [sheetOpen, setSheetOpen] = useState(false);
  const [savedOverrides, setSavedOverrides] = useState<Record<string, boolean>>({});
  const feedRef = useRef<HTMLDivElement>(null);
  const query = useFeedQuery();

  // 가짜 모드에서만 쿼리스트링으로 친구 0명 상태를 켠다 (서버 모드에서는 서버 값만 믿는다)
  const forceNoFriends = resolveApiMode() === 'fake' && searchParams.get('friends') === '0';

  function toggleSave(card: FeedCard) {
    setSavedOverrides((prev) => ({ ...prev, [card.id]: !(prev[card.id] ?? card.saved) }));
  }

  function scrollToIndex(index: number) {
    const el = feedRef.current?.children.item(index);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function changeScope(next: FeedScope) {
    setScope(next);
    feedRef.current?.scrollTo({ top: 0 });
  }

  let body: ReactNode;
  if (query.isPending) {
    body = (
      <div css={statusCard} role="status" aria-live="polite">
        <Loader size="medium" />
        <Text typography="t6" color="var(--mute)">
          글귀를 여는 중
        </Text>
      </div>
    );
  } else if (query.isError) {
    body = (
      <div css={statusCard} role="alert">
        <Text typography="t5" fontWeight="semibold" color="var(--ink)">
          잠시 후 다시 열어 주세요
        </Text>
        <Button size="medium" variant="weak" onClick={() => void query.refetch()}>
          다시 시도
        </Button>
      </div>
    );
  } else {
    const friendCount = forceNoFriends ? 0 : query.data.friendCount;
    const slots = buildSlots(query.data.cards, scope, friendCount);
    if (slots.length === 0) {
      body = (
        <div css={[s.card, s.tones.paper, statusCard]} role="status">
          <Text typography="t5" fontWeight="semibold" color="var(--ink)">
            아직 여기엔 글귀가 없어요
          </Text>
          <Text typography="t6" color="var(--mute)">
            {scope === 'me' ? '첫 글귀를 저장하면 여기에 보여요.' : '"모두"에서 다른 글귀를 볼 수 있어요.'}
          </Text>
        </div>
      );
    } else {
      body = slots.map((slot, i) => {
        const last = i === slots.length - 1;
        const onNext = last ? undefined : () => scrollToIndex(i + 1);
        if (slot.kind === 'invite') {
          return <InviteCard key="invite" onConnect={() => setSheetOpen(true)} onNext={onNext} />;
        }
        const { card } = slot;
        const hint = i === 0 ? FIRST_HINT : last ? LAST_HINT : undefined;
        return (
          <FeedCardView
            key={card.id}
            card={card}
            saved={savedOverrides[card.id] ?? card.saved}
            onToggleSave={() => toggleSave(card)}
            onNext={onNext}
            hint={hint}
          />
        );
      });
    }
  }

  return (
    <main css={screen} aria-label="홈">
      <ScopeChips scope={scope} onChange={changeScope} onConnect={() => setSheetOpen(true)} />
      <div css={feed} ref={feedRef} data-testid="feed">
        {body}
      </div>
      <FriendSheet open={sheetOpen} onClose={() => setSheetOpen(false)} />
    </main>
  );
}
