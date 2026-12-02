import { Card, Rank, RankingEntry, RuleSettings, Seat, SubHand, Suit } from '../types/game';

export function createSeededRng(seed: number): () => number {
  let a = (Number(seed) >>> 0) || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mixSeed(seed: number, salt: number): number {
  let h = ((Number(seed) >>> 0) ^ Math.imul((Number(salt) >>> 0) + 1, 0x9e3779b9)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0 || 1;
}

export function createShoe(numDecks = 6, rng: () => number = Math.random, batchTag?: string): Card[] {
  const suits: Suit[] = ['♠', '♥', '♦', '♣'];
  const ranks: Rank[] = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
  const deck: Card[] = [];
  let seq = 0;
  const batchId = batchTag || rng().toString(36).slice(2, 7);
  for (let d = 0; d < numDecks; d++) {
    for (const suit of suits) {
      for (const rank of ranks) {
        seq += 1;
        deck.push({ uid: `${batchId}-${d}-${seq}-${suit}-${rank}`, suit, rank });
      }
    }
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function cardPointValue(rank: Rank): number {
  if (rank === 'A') return 11;
  if (rank === 'K' || rank === 'Q' || rank === 'J' || rank === '10') return 10;
  return parseInt(rank, 10);
}

export function evaluateHand(cards: Card[]): {
  total: number;
  soft: boolean;
  isBlackjack: boolean;
  isBust: boolean;
} {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    if (c.rank === 'A') {
      aces += 1;
      total += 11;
    } else {
      total += cardPointValue(c.rank);
    }
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const soft = aces > 0 && total <= 21;
  const isBlackjack = cards.length === 2 && total === 21;
  const isBust = total > 21;
  return { total, soft, isBlackjack, isBust };
}

export function computeCpuBet(chips: number, level: number, rng: () => number = Math.random): number {
  if (chips <= 0) return 0;
  if (chips <= 5) return chips;

  let targetRatio = 0.15;
  if (level === 1) {
    // Lv.1: Unpredictable casual bet
    targetRatio = 0.08 + rng() * 0.25;
  } else if (level === 2) {
    targetRatio = 0.1 + rng() * 0.14;
  } else if (level === 3) {
    targetRatio = 0.15 + rng() * 0.1;
  } else if (level === 4) {
    targetRatio = 0.18;
  } else {
    // Lv.5: Disciplined bankroll sizing (10-15%)
    targetRatio = chips >= 200 ? 0.12 : 0.15;
  }

  let bet = Math.max(5, Math.round((chips * targetRatio) / 5) * 5);
  if (bet > chips) bet = chips;
  if (bet <= 0) bet = Math.min(chips, 1);
  return bet;
}

export function decideCpuInsurance(level: number, chips: number, mainBet: number, rng: () => number = Math.random): boolean {
  const insCost = Math.floor(mainBet / 2);
  if (insCost <= 0 || chips < insCost) return false;
  // Basic strategy knows insurance is -EV, whereas lower levels occasionally take it
  if (level === 1) return rng() < 0.45;
  if (level === 2) return rng() < 0.25;
  if (level === 3) return rng() < 0.1;
  return false;
}

export type CpuDecision = 'HIT' | 'STAND' | 'DOUBLE' | 'SPLIT';

export function decideCpuAction(
  hand: SubHand,
  dealerUpCard: Card | undefined,
  level: number,
  chips: number,
  rules: RuleSettings,
  canSplitNow: boolean,
  rng: () => number = Math.random
): CpuDecision {
  const { total, soft } = evaluateHand(hand.cards);
  if (total >= 21) return 'STAND';

  const canDouble = rules.doubleDown && hand.cards.length === 2 && chips >= hand.bet;
  const dealerVal = dealerUpCard ? cardPointValue(dealerUpCard.rank) : 10;

  // Lv.1: Very naive / slightly chaotic
  if (level <= 1) {
    if (total < 14) return 'HIT';
    if (total < 17) return Math.random() < 0.45 ? 'HIT' : 'STAND';
    return 'STAND';
  }

  // Lv.2: Simple threshold with occasional double
  if (level === 2) {
    if (canDouble && total === 11 && Math.random() < 0.5) return 'DOUBLE';
    return total < 16 ? 'HIT' : 'STAND';
  }

  // Lv.3: Dealer mimic (hits under 17, doubles on 11)
  if (level === 3) {
    if (canSplitNow && (hand.cards[0].rank === 'A' || hand.cards[0].rank === '8')) {
      return 'SPLIT';
    }
    if (canDouble && total === 11) return 'DOUBLE';
    return total < 17 ? 'HIT' : 'STAND';
  }

  // Lv.4 & Lv.5: Basic Strategy against Dealer Upcard
  if (canSplitNow) {
    const pairRank = hand.cards[0].rank;
    const pairVal = cardPointValue(pairRank);
    if (pairRank === 'A' || pairRank === '8') return 'SPLIT';
    if (pairVal === 9 && dealerVal !== 7 && dealerVal !== 10 && dealerVal !== 11) return 'SPLIT';
    if (pairVal === 7 && dealerVal <= 7) return 'SPLIT';
    if (pairVal === 6 && dealerVal <= 6) return 'SPLIT';
    if ((pairVal === 2 || pairVal === 3) && dealerVal <= 7) return 'SPLIT';
  }

  if (soft) {
    if (total >= 19) return 'STAND';
    if (total === 18) {
      if (canDouble && dealerVal >= 3 && dealerVal <= 6 && level === 5) return 'DOUBLE';
      return dealerVal >= 9 ? 'HIT' : 'STAND';
    }
    if (canDouble && (total === 16 || total === 17) && dealerVal >= 4 && dealerVal <= 6) {
      return 'DOUBLE';
    }
    return 'HIT';
  }

  // Hard totals
  if (canDouble) {
    if (total === 11 && (level === 5 || dealerVal !== 11)) return 'DOUBLE';
    if (total === 10 && dealerVal <= 9) return 'DOUBLE';
    if (total === 9 && dealerVal >= 3 && dealerVal <= 6 && level === 5) return 'DOUBLE';
  }

  if (total >= 17) return 'STAND';
  if (total >= 13 && total <= 16) {
    return dealerVal >= 2 && dealerVal <= 6 ? 'STAND' : 'HIT';
  }
  if (total === 12) {
    return dealerVal >= 4 && dealerVal <= 6 ? 'STAND' : 'HIT';
  }
  return 'HIT';
}

export function calculateCompetitionRanking(seats: Seat[]): RankingEntry[] {
  const sorted = seats
    .slice()
    .sort((a, b) => {
      if (b.chips !== a.chips) {
        return b.chips - a.chips;
      }
      if (a.isCpu !== b.isCpu) return a.isCpu ? 1 : -1;
      return a.id.localeCompare(b.id);
    });

  let currentRank = 1;
  return sorted.map((seat, idx) => {
    if (idx > 0 && seat.chips < sorted[idx - 1].chips) {
      currentRank = idx + 1;
    }
    return {
      id: seat.id,
      name: seat.name,
      chips: seat.chips,
      rank: currentRank,
      isWinner: currentRank === 1,
      isHuman: !seat.isCpu,
      eliminated: seat.eliminated,
    };
  });
}
