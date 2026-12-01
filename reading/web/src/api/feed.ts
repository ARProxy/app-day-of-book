// 글귀 홈(home-v3) 피드의 모양과 API 자리.
//
// ┌─ 가짜 ↔ 실제 서버를 바꾸는 지점 ─────────────────────────────────────────────┐
// │ 서버 설계(backend-design.md 5절)에는 아직 피드 API 가 없다 (공개 범위·친구는 D-P5 로 새로 생긴 요구).   │
// │ 서버가 생기면 `resolveFeedApi()` 한 곳에서 fetch 구현으로 바꾼다. 화면은 `useFeedQuery` 만 쓴다.          │
// └──────────────────────────────────────────────────────────────────────────────┘
import { useQuery } from '@tanstack/react-query';
import { fakeFeedApi } from '../fake/fakeFeed';
import { resolveApiMode } from './config';

/** 상단 칩. 시안: "나"=내 글귀만, "친구"=친구 글귀만, "모두"=나+친구+모르는 사람이 섞인 강(기본) */
export type FeedScope = 'me' | 'friend' | 'all';

/** 카드 배경 4종 (시안 `.card.paper / .night / .forest / .inkk`) */
export type CardTone = 'paper' | 'night' | 'forest' | 'ink';

/** CSS 로 그린 책 표지 색 (시안 `.cv-*`) */
export type CoverStyle =
  'clean' | 'demian' | 'kundera' | 'walden' | 'woolf' | 'prince' | 'mythical' | 'hangang' | 'marcus';

/** 누구 글귀인가. 시안 `.who` 의 아바타 색(`me / fr1 / fr2 / pub`)과 글머리 */
export type FeedOwner =
  | { kind: 'me'; when: string } // "내 글귀 · 어젯밤 · 스크린샷"
  | { kind: 'friend'; name: string; initial: string; avatar: 'fr1' | 'fr2'; when: string } // "지수의 글귀 · 어제 밤 11:40"
  | { kind: 'public'; name: string; initial: string; when: string | null }; // "숲속의책벌레 · 모두에게 · 3시간 전", "시작 묶음 · 모두에게"

export interface FeedBook {
  title: string;
  /** 저자 줄 그대로. 예: "헤르만 헤세 · 전영애 옮김", "로버트 C. 마틴 · 2장" */
  byline: string;
  /** 표지 위 글자 (시안은 원서명을 쓰는 책이 있다). 예: "Clean Code" */
  coverLabel: string;
  cover: CoverStyle;
}

export interface FeedCard {
  id: string;
  owner: FeedOwner;
  tone: CardTone;
  text: string;
  /** 시안 `.quote p.long` — 긴 글귀는 21px */
  long?: boolean;
  /** 한 줄 생각. `<b>` 강조는 `thoughtBold` 로 뒤에 붙인다 (시안 1번 카드) */
  thought: string;
  thoughtBold?: string;
  book: FeedBook;
  /** 남의 글귀를 이미 내 책장에 담았는가 (내 글귀에는 의미 없음) */
  saved: boolean;
}

export interface FeedResponse {
  cards: FeedCard[];
  /** 0 이면 친구 카드 자리에 초대 카드 한 장 */
  friendCount: number;
}

export interface FeedApi {
  getFeed(): Promise<FeedResponse>;
}

export function resolveFeedApi(): FeedApi {
  // 서버 모드라도 피드 API 는 아직 없으므로 가짜를 쓴다. 서버가 생기면 여기서 분기한다
  void resolveApiMode();
  return fakeFeedApi;
}

export const feedApi: FeedApi = resolveFeedApi();

export const feedQueryKey = ['feed'] as const;

export function useFeedQuery() {
  return useQuery({ queryKey: feedQueryKey, queryFn: () => feedApi.getFeed(), staleTime: 0 });
}

/** 칩에 따라 보일 카드. 친구 0명이면 친구 카드가 빠진다 (초대 카드는 화면이 끼운다) */
export function filterCards(cards: FeedCard[], scope: FeedScope, friendCount: number): FeedCard[] {
  return cards.filter((c) => {
    if (friendCount === 0 && c.owner.kind === 'friend') return false;
    if (scope === 'me') return c.owner.kind === 'me';
    if (scope === 'friend') return c.owner.kind === 'friend';
    return true;
  });
}
