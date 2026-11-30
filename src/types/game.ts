export type Suit = '♠' | '♥' | '♦' | '♣';
export type Rank = 'A' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | '10' | 'J' | 'Q' | 'K';

export type AppView = 'START_MENU' | 'PLAYING_TABLE' | 'RESULT_SCREEN';

export type TablePhase =
  | 'BETTING'
  | 'DEALING'
  | 'INSURANCE_PROMPT'
  | 'PLAYER_TURN'
  | 'DEALER_TURN'
  | 'SETTLING'
  | 'ROUND_END'
  | 'FINAL_END';

export interface Card {
  uid: string;
  suit: Suit;
  rank: Rank;
}

export interface RuleSettings {
  doubleDown: boolean;
  split: boolean;
  insurance: boolean;
}

export interface GameSettings {
  registeredPlayers: string[];
  cpuLevels: number[];
  initialChips: number;
  maxRounds: number; // 0 = unlimited
  rules: RuleSettings;
}

export interface SubHand {
  cards: Card[];
  bet: number;
  doubled: boolean;
  stood: boolean;
  result: string;
}

export interface Seat {
  id: string;
  name: string;
  isCpu: boolean;
  cpuLevel: number; // 0 for human, 1-5 for CPU
  chips: number;
  hands: SubHand[];
  activeHandIndex: number;
  insuranceBet: number;
  insuranceChoiceMade: boolean;
  eliminated: boolean;
}

export interface RankingEntry {
  id: string;
  name: string;
  chips: number;
  rank: number;
  isWinner: boolean;
  isHuman: boolean;
  eliminated: boolean;
}
