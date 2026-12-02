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

export interface MultiActionRecord {
  seq: number;
  seatIndex: number;
  actionType: string;
  payload: Record<string, unknown>;
  isCpuAction: boolean;
}

export interface BlackjackMultiBridge {
  isMulti: boolean;
  isHost: boolean;
  mySeat: number;
  humanCount: number;
  matchId: string;
  seed: number;
  sendAction: (
    actionType: string,
    payload: Record<string, unknown>,
    opts?: { isCpuAction?: boolean; nextActiveTurnSeat?: number }
  ) => void;
  syncSnapshot: (snapshot: unknown, activeTurnSeat: number) => void;
  finishMatch: (scores: { name: string; points: number; unit: string }[]) => void;
}

export interface GameSettings {
  registeredPlayers: string[];
  cpuLevels: number[];
  initialChips: number;
  maxRounds: number; // 0 = unlimited
  rules: RuleSettings;
  multi?: BlackjackMultiBridge;
  initialSnapshot?: {
    seq?: number;
    activeTurnSeat?: number;
    data?: unknown;
  } | null;
  initialActions?: MultiActionRecord[];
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
