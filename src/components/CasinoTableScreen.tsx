import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Card, GameSettings, RuleSettings, Seat, SubHand, TablePhase } from '../types/game';
import {
  calculateCompetitionRanking,
  computeCpuBet,
  createShoe,
  decideCpuAction,
  decideCpuInsurance,
  evaluateHand,
} from '../utils/blackjack';
import { soundFX } from '../utils/sound';

interface CasinoTableScreenProps {
  settings: GameSettings;
  onFinishGame: (finalSeats: Seat[]) => void;
  onReturnToStart?: () => void;
}

interface DealStep {
  target: 'seat' | 'dealer';
  seatIndex?: number;
}

interface ChipFlight {
  id: string;
  kind: 'bet' | 'win' | 'push' | 'lose';
  amountLabel: string;
  startX: number;
  startY: number;
  endX: number;
  endY: number;
  delayMs: number;
  durMs: number;
}

interface SeatDeltaPop {
  kind: 'win' | 'push' | 'lose';
  text: string;
}

interface PlayingCardProps {
  card: Card;
  faceDown?: boolean;
  deckRef: React.RefObject<HTMLDivElement | null>;
  flownUidsRef: React.MutableRefObject<Set<string>>;
}

function PlayingCard({ card, faceDown = false, deckRef, flownUidsRef }: PlayingCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [shouldFly, setShouldFly] = useState(false);

  useLayoutEffect(() => {
    const el = cardRef.current;
    if (!el) return;
    if (flownUidsRef.current.has(card.uid)) return;

    flownUidsRef.current.add(card.uid);
    const deckEl = deckRef.current;
    if (deckEl) {
      const deckRect = deckEl.getBoundingClientRect();
      const cardRect = el.getBoundingClientRect();
      const dx = deckRect.left + deckRect.width / 2 - (cardRect.left + cardRect.width / 2);
      const dy = deckRect.top + deckRect.height / 2 - (cardRect.top + cardRect.height / 2);
      el.style.setProperty('--deal-from-x', `${dx.toFixed(1)}px`);
      el.style.setProperty('--deal-from-y', `${dy.toFixed(1)}px`);
    }
    setShouldFly(true);
  }, [card.uid, deckRef, flownUidsRef]);

  if (faceDown) {
    return (
      <div
        ref={cardRef}
        className={`card-tile card-back ${shouldFly ? 'is-dealing-fly' : ''}`}
        aria-label="裏向きカード"
      />
    );
  }
  const isRed = card.suit === '♥' || card.suit === '♦';
  return (
    <div
      ref={cardRef}
      className={`card-tile ${isRed ? 'text-red-600' : 'text-slate-900'} ${shouldFly ? 'is-dealing-fly' : ''}`}
    >
      <div className="text-[10px] sm:text-xs font-black leading-none flex items-center justify-between w-full">
        <span>{card.rank}</span>
      </div>
      <div className="text-sm sm:text-base font-bold leading-none self-center my-auto">{card.suit}</div>
      <div className="text-[9px] sm:text-[10px] font-black leading-none self-end rotate-180 opacity-80">
        {card.rank}
      </div>
    </div>
  );
}

function buildInitialSeats(settings: GameSettings): Seat[] {
  const seats: Seat[] = [];
  settings.registeredPlayers.forEach((name, idx) => {
    seats.push({
      id: `human-${idx}`,
      name,
      isCpu: false,
      cpuLevel: 0,
      chips: settings.initialChips,
      hands: [],
      activeHandIndex: 0,
      insuranceBet: 0,
      insuranceChoiceMade: false,
      eliminated: false,
    });
  });

  settings.cpuLevels.forEach((lv, idx) => {
    seats.push({
      id: `cpu-${idx + 1}`,
      name: `CPU${idx + 1} (Lv.${lv})`,
      isCpu: true,
      cpuLevel: lv,
      chips: settings.initialChips,
      hands: [],
      activeHandIndex: 0,
      insuranceBet: 0,
      insuranceChoiceMade: false,
      eliminated: false,
    });
  });

  return seats;
}

function findNextAliveSeat(seats: Seat[], startIdx: number): number {
  for (let i = startIdx; i < seats.length; i++) {
    if (!seats[i].eliminated) return i;
  }
  return -1;
}

export function CasinoTableScreen({
  settings,
  onFinishGame,
}: CasinoTableScreenProps) {
  const [round, setRound] = useState(1);
  const [phase, setPhase] = useState<TablePhase>('BETTING');
  const [shoe, setShoe] = useState<Card[]>(() => createShoe(6));
  const [seats, setSeats] = useState<Seat[]>(() => buildInitialSeats(settings));
  const [dealerHand, setDealerHand] = useState<Card[]>([]);
  const [hideHoleCard, setHideHoleCard] = useState(true);
  const [activeSeatIndex, setActiveSeatIndex] = useState(0);
  const [pendingBet, setPendingBet] = useState(0);
  const [cpuBettingIndex, setCpuBettingIndex] = useState<number | null>(null);
  const [dealQueue, setDealQueue] = useState<DealStep[]>([]);
  const [deckPulsing, setDeckPulsing] = useState(false);
  const [chipFlights, setChipFlights] = useState<ChipFlight[]>([]);
  const [seatDeltas, setSeatDeltas] = useState<Record<string, SeatDeltaPop>>({});
  const [bumpedSeatIds, setBumpedSeatIds] = useState<Record<string, boolean>>({});
  const [, setStatusMessage] = useState('中央パネルでベット額を設定してください');

  const tableRef = useRef<HTMLDivElement | null>(null);
  const deckRef = useRef<HTMLDivElement | null>(null);
  const dealerZoneRef = useRef<HTMLElement | null>(null);
  const betSpotRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const nameplateRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const flownUidsRef = useRef<Set<string>>(new Set());

  const timersRef = useRef<number[]>([]);

  const addTimer = (fn: () => void, ms: number) => {
    const id = window.setTimeout(fn, ms);
    timersRef.current.push(id);
    return id;
  };

  const clearAllTimers = () => {
    timersRef.current.forEach((id) => window.clearTimeout(id));
    timersRef.current = [];
  };

  useEffect(() => {
    return () => {
      clearAllTimers();
      window.closePortalHamburger?.();
    };
  }, []);

  const triggerDeckPulse = () => {
    setDeckPulsing(true);
    addTimer(() => setDeckPulsing(false), 120);
  };

  const triggerBetFlight = (seatId: string, amount: number) => {
    const tableEl = tableRef.current;
    const plateEl = nameplateRefs.current[seatId];
    const betEl = betSpotRefs.current[seatId];
    if (!tableEl || !plateEl || !betEl) return;

    const tableRect = tableEl.getBoundingClientRect();
    const plateRect = plateEl.getBoundingClientRect();
    const betRect = betEl.getBoundingClientRect();
    const flightId = `bet-${seatId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;

    const flight: ChipFlight = {
      id: flightId,
      kind: 'bet',
      amountLabel: `$${amount}`,
      startX: plateRect.left + plateRect.width / 2 - tableRect.left,
      startY: plateRect.top + plateRect.height / 2 - tableRect.top,
      endX: betRect.left + betRect.width / 2 - tableRect.left,
      endY: betRect.top + betRect.height / 2 - tableRect.top,
      delayMs: 0,
      durMs: 400,
    };

    setChipFlights((prev) => [...prev, flight]);
    addTimer(() => {
      setChipFlights((prev) => prev.filter((f) => f.id !== flightId));
    }, 450);
  };

  const drawFromShoe = (currentShoe: Card[]): { card: Card; nextShoe: Card[] } => {
    const working = currentShoe.length < 25 ? createShoe(6) : [...currentShoe];
    const card = working.pop()!;
    soundFX.card();
    triggerDeckPulse();
    return { card, nextShoe: working };
  };

  // Start or advance to next round
  const startRound = (nextRoundNum: number, currentSeats: Seat[], currentShoe: Card[]) => {
    clearAllTimers();
    flownUidsRef.current.clear();
    setChipFlights([]);
    setSeatDeltas({});
    setBumpedSeatIds({});
    setDealQueue([]);

    const resetSeats = currentSeats.map((s) => ({
      ...s,
      hands: [],
      activeHandIndex: 0,
      insuranceBet: 0,
      insuranceChoiceMade: false,
      eliminated: s.eliminated || s.chips <= 0,
    }));

    const alive = resetSeats.filter((s) => !s.eliminated);
    if (alive.length === 0) {
      onFinishGame(resetSeats);
      return;
    }

    const firstAlive = findNextAliveSeat(resetSeats, 0);
    setRound(nextRoundNum);
    setSeats(resetSeats);
    setShoe(currentShoe);
    setDealerHand([]);
    setHideHoleCard(true);
    setPendingBet(0);
    setActiveSeatIndex(firstAlive);
    setPhase('BETTING');

    if (resetSeats[firstAlive]?.isCpu) {
      setCpuBettingIndex(firstAlive);
      setStatusMessage(`${resetSeats[firstAlive].name} がベット中...`);
    } else {
      setCpuBettingIndex(null);
      setStatusMessage(`${resetSeats[firstAlive]?.name ?? 'プレイヤー1'}：中央パネルでベット額を設定してください`);
    }
  };

  // Compute round settlement & execute chip animations before showing ranking
  const runSettlementWithMotion = (
    settledInputSeats: Seat[],
    finalDealerHand: Card[],
    currentRound: number,
    currentShoe: Card[]
  ) => {
    clearAllTimers();
    setPhase('SETTLING');
    setHideHoleCard(false);
    setDealerHand(finalDealerHand);
    setShoe(currentShoe);
    setStatusMessage('配当を精算しています...');

    const dealerEval = evaluateHand(finalDealerHand);
    let anyWin = false;

    const seatSettlementMeta = settledInputSeats.map((seat) => {
      if (seat.eliminated) {
        return {
          seat,
          outcome: 'eliminated' as const,
          totalWager: 0,
          totalReturn: 0,
          settledHands: seat.hands,
        };
      }

      const mainWager = seat.hands.reduce((sum, h) => sum + h.bet, 0);
      const totalWager = mainWager + seat.insuranceBet;
      let totalReturn = 0;
      let hasWin = false;
      let hasPush = false;

      if (seat.insuranceBet > 0 && dealerEval.isBlackjack) {
        totalReturn += seat.insuranceBet * 3;
      }

      const settledHands: SubHand[] = seat.hands.map((hand) => {
        const pEval = evaluateHand(hand.cards);
        let result = '';

        if (pEval.isBust) {
          result = 'BUST';
        } else if (pEval.isBlackjack && !dealerEval.isBlackjack && seat.hands.length === 1) {
          totalReturn += Math.floor(hand.bet * 2.5);
          result = 'BLACKJACK!';
          hasWin = true;
          anyWin = true;
        } else if (dealerEval.isBust) {
          totalReturn += hand.bet * 2;
          result = 'WIN';
          hasWin = true;
          anyWin = true;
        } else if (pEval.total > dealerEval.total) {
          totalReturn += hand.bet * 2;
          result = 'WIN';
          hasWin = true;
          anyWin = true;
        } else if (pEval.total === dealerEval.total) {
          totalReturn += hand.bet;
          result = 'PUSH';
          hasPush = true;
        } else {
          result = 'LOSE';
        }

        return { ...hand, result };
      });

      let outcome: 'win' | 'push' | 'lose' = 'lose';
      if (totalReturn > totalWager || (hasWin && totalReturn > 0)) {
        outcome = 'win';
      } else if (totalReturn > 0 && (hasPush || totalReturn === totalWager)) {
        outcome = 'push';
      } else {
        outcome = 'lose';
      }

      const nextChips = seat.chips + totalReturn;
      const isEliminated = nextChips <= 0;

      return {
        seat: {
          ...seat,
          chips: isEliminated ? 0 : nextChips,
          hands: settledHands,
          eliminated: isEliminated,
        },
        outcome,
        totalWager,
        totalReturn,
        settledHands,
      };
    });

    // Build chip flight vectors relative to tableRef
    const tableEl = tableRef.current;
    const dealerEl = dealerZoneRef.current;
    const flights: ChipFlight[] = [];
    const deltas: Record<string, SeatDeltaPop> = {};
    const bumps: Record<string, boolean> = {};

    if (tableEl && dealerEl) {
      const tableRect = tableEl.getBoundingClientRect();
      const dealerRect = dealerEl.getBoundingClientRect();
      const trayX = dealerRect.left + dealerRect.width / 2 - tableRect.left;
      const trayY = dealerRect.top + dealerRect.height / 2 - tableRect.top;

      seatSettlementMeta.forEach((meta, idx) => {
        if (meta.outcome === 'eliminated') return;
        const betEl = betSpotRefs.current[meta.seat.id];
        const plateEl = nameplateRefs.current[meta.seat.id];
        if (!betEl || !plateEl) return;

        const betRect = betEl.getBoundingClientRect();
        const plateRect = plateEl.getBoundingClientRect();
        const betX = betRect.left + betRect.width / 2 - tableRect.left;
        const betY = betRect.top + betRect.height / 2 - tableRect.top;
        const plateX = plateRect.left + plateRect.width / 2 - tableRect.left;
        const plateY = plateRect.top + plateRect.height / 2 - tableRect.top;

        const stagger = idx * 70;

        if (meta.outcome === 'win') {
          const profit = Math.max(0, meta.totalReturn - meta.totalWager);
          // 1. ディーラーから配当チップがベットスポットへ飛ぶ
          flights.push({
            id: `win-deal-${meta.seat.id}`,
            kind: 'win',
            amountLabel: `+$${profit}`,
            startX: trayX,
            startY: trayY,
            endX: betX,
            endY: betY,
            delayMs: stagger,
            durMs: 520,
          });
          // 2. 回収した掛け金＋配当が自分の持ち金へ加算される
          flights.push({
            id: `win-stack-${meta.seat.id}`,
            kind: 'win',
            amountLabel: `+$${meta.totalReturn}`,
            startX: betX,
            startY: betY,
            endX: plateX,
            endY: plateY,
            delayMs: stagger + 480,
            durMs: 520,
          });
          deltas[meta.seat.id] = { kind: 'win', text: `+$${meta.totalReturn}` };
          bumps[meta.seat.id] = true;
        } else if (meta.outcome === 'push') {
          // 引き分け：そのまま持ち金に加算される
          flights.push({
            id: `push-stack-${meta.seat.id}`,
            kind: 'push',
            amountLabel: `$${meta.totalReturn}`,
            startX: betX,
            startY: betY,
            endX: plateX,
            endY: plateY,
            delayMs: stagger + 160,
            durMs: 560,
          });
          deltas[meta.seat.id] = { kind: 'push', text: `+$${meta.totalReturn} (引分)` };
          bumps[meta.seat.id] = true;
        } else {
          // 負け：ディーラーに回収される
          flights.push({
            id: `lose-collect-${meta.seat.id}`,
            kind: 'lose',
            amountLabel: `-$${meta.totalWager}`,
            startX: betX,
            startY: betY,
            endX: trayX,
            endY: trayY,
            delayMs: stagger + 140,
            durMs: 600,
          });
          deltas[meta.seat.id] = { kind: 'lose', text: `-$${meta.totalWager}` };
        }
      });
    }

    // Show results on hands immediately while keeping chips at pre-settlement until chips land
    const seatsWithLabelsOnly = settledInputSeats.map((orig, i) => ({
      ...orig,
      hands: seatSettlementMeta[i].settledHands,
    }));
    setSeats(seatsWithLabelsOnly);
    setChipFlights(flights);

    // At 920ms: chips land -> update balances, play sound, trigger nameplate bump & delta pop
    addTimer(() => {
      if (anyWin) soundFX.win();
      else soundFX.chip();

      const updatedSeats = seatSettlementMeta.map((m) => m.seat);
      setSeats(updatedSeats);
      setSeatDeltas(deltas);
      setBumpedSeatIds(bumps);
    }, 920);

    // At 1850ms: clear flight tokens -> show Round Ranking or Final Result Screen
    addTimer(() => {
      const updatedSeats = seatSettlementMeta.map((m) => m.seat);
      setChipFlights([]);
      setBumpedSeatIds({});
      setSeatDeltas({});

      const aliveSeats = updatedSeats.filter((s) => !s.eliminated);
      const reachedMaxRounds = settings.maxRounds > 0 && currentRound >= settings.maxRounds;

      if (reachedMaxRounds || aliveSeats.length === 0) {
        setPhase('FINAL_END');
        onFinishGame(updatedSeats);
      } else {
        setPhase('ROUND_END');
        setStatusMessage(`ROUND ${currentRound} 終了`);
      }
    }, 1850);
  };

  // Dealer turn loop
  const runDealerTurn = (
    seatsSnapshot: Seat[],
    dealerStartHand: Card[],
    shoeSnapshot: Card[],
    currentRound: number
  ) => {
    clearAllTimers();
    setPhase('DEALER_TURN');
    setHideHoleCard(false);
    setStatusMessage('ディーラーがカードを引いています...');

    const anyLiveHand = seatsSnapshot.some(
      (s) => !s.eliminated && s.hands.some((h) => !evaluateHand(h.cards).isBust)
    );

    const step = (dHand: Card[], sShoe: Card[]) => {
      const dEval = evaluateHand(dHand);
      if (anyLiveHand && dEval.total < 17) {
        addTimer(() => {
          const { card, nextShoe } = drawFromShoe(sShoe);
          const nextHand = [...dHand, card];
          setDealerHand(nextHand);
          setShoe(nextShoe);
          step(nextHand, nextShoe);
        }, 480);
      } else {
        addTimer(() => {
          runSettlementWithMotion(seatsSnapshot, dHand, currentRound, sShoe);
        }, 500);
      }
    };

    addTimer(() => {
      step(dealerStartHand, shoeSnapshot);
    }, 480);
  };

  const proceedAfterInsurance = (
    currentSeats: Seat[],
    currentDealerHand: Card[],
    currentShoe: Card[]
  ) => {
    const dealerEval = evaluateHand(currentDealerHand);
    if (dealerEval.isBlackjack) {
      addTimer(() => {
        runSettlementWithMotion(currentSeats, currentDealerHand, round, currentShoe);
      }, 600);
      return;
    }

    const firstAlive = findNextAliveSeat(currentSeats, 0);
    if (firstAlive === -1) {
      runDealerTurn(currentSeats, currentDealerHand, currentShoe, round);
      return;
    }

    setActiveSeatIndex(firstAlive);
    setPhase('PLAYER_TURN');
    const firstSeat = currentSeats[firstAlive];
    setStatusMessage(
      firstSeat.isCpu ? `${firstSeat.name} が思考中...` : `${firstSeat.name} のターンです`
    );
  };

  // Begin sequential card dealing from top-right deck
  const startDealingSequence = (bettedSeats: Seat[]) => {
    const initializedSeats: Seat[] = bettedSeats.map((s) => ({
      ...s,
      activeHandIndex: 0,
      insuranceBet: 0,
      insuranceChoiceMade: false,
      hands: s.eliminated
        ? []
        : [{ cards: [], bet: s.hands[0]?.bet ?? 0, doubled: false, stood: false, result: '' }],
    }));

    const queue: DealStep[] = [];
    for (let pass = 0; pass < 2; pass++) {
      initializedSeats.forEach((s, idx) => {
        if (!s.eliminated) queue.push({ target: 'seat', seatIndex: idx });
      });
      queue.push({ target: 'dealer' });
    }

    setSeats(initializedSeats);
    setDealerHand([]);
    setHideHoleCard(true);
    setDealQueue(queue);
    setPhase('DEALING');
    setStatusMessage('山札からカードを配っています...');
  };

  // Sequential card dealing timer (1 card every 135ms)
  useEffect(() => {
    if (phase !== 'DEALING') return;

    if (dealQueue.length === 0) {
      const doneTimer = window.setTimeout(() => {
        const dealerUp = dealerHand[0];
        const humanSeat = seats.find((s) => !s.isCpu && !s.eliminated);
        const humanInsCost = humanSeat?.hands[0] ? Math.floor(humanSeat.hands[0].bet / 2) : 0;
        const humanCanInsure = Boolean(
          settings.rules.insurance &&
            dealerUp?.rank === 'A' &&
            humanSeat &&
            humanInsCost > 0 &&
            humanSeat.chips >= humanInsCost
        );

        const seatsWithCpuInsurance = seats.map((s) => {
          if (!s.isCpu || s.eliminated || !settings.rules.insurance || dealerUp?.rank !== 'A') {
            return s;
          }
          const mainBet = s.hands[0]?.bet ?? 0;
          if (decideCpuInsurance(s.cpuLevel, s.chips, mainBet)) {
            const insCost = Math.floor(mainBet / 2);
            triggerBetFlight(s.id, insCost);
            return {
              ...s,
              chips: s.chips - insCost,
              insuranceBet: insCost,
              insuranceChoiceMade: true,
            };
          }
          return { ...s, insuranceChoiceMade: true };
        });

        setSeats(seatsWithCpuInsurance);

        if (humanCanInsure) {
          setPhase('INSURANCE_PROMPT');
          setStatusMessage('ディーラーの表カードがAです。インシュアランスを掛けますか？');
        } else {
          proceedAfterInsurance(seatsWithCpuInsurance, dealerHand, shoe);
        }
      }, 240);
      return () => window.clearTimeout(doneTimer);
    }

    const stepTimer = window.setTimeout(() => {
      const [nextStep, ...restQueue] = dealQueue;
      const { card, nextShoe } = drawFromShoe(shoe);

      if (nextStep.target === 'dealer') {
        setDealerHand((prev) => [...prev, card]);
      } else if (nextStep.seatIndex !== undefined) {
        const targetIdx = nextStep.seatIndex;
        setSeats((prev) =>
          prev.map((s, idx) =>
            idx === targetIdx && s.hands[0]
              ? {
                  ...s,
                  hands: [{ ...s.hands[0], cards: [...s.hands[0].cards, card] }],
                }
              : s
          )
        );
      }
      setShoe(nextShoe);
      setDealQueue(restQueue);
    }, 135);

    return () => window.clearTimeout(stepTimer);
  }, [phase, dealQueue, seats, dealerHand, shoe, settings.rules.insurance]);

  // Handle sequential CPU betting
  useEffect(() => {
    if (phase !== 'BETTING' || cpuBettingIndex === null) return;
    const seat = seats[cpuBettingIndex];
    if (!seat || seat.eliminated || !seat.isCpu) return;

    const timer = window.setTimeout(() => {
      const cpuBet = computeCpuBet(seat.chips, seat.cpuLevel);
      soundFX.chip();
      triggerBetFlight(seat.id, cpuBet);
      const updatedSeats = seats.map((s, idx) =>
        idx === cpuBettingIndex
          ? {
              ...s,
              chips: s.chips - cpuBet,
              hands: [{ cards: [], bet: cpuBet, doubled: false, stood: false, result: '' }],
            }
          : s
      );

      const nextAlive = findNextAliveSeat(updatedSeats, cpuBettingIndex + 1);
      if (nextAlive !== -1 && updatedSeats[nextAlive].isCpu) {
        setSeats(updatedSeats);
        setCpuBettingIndex(nextAlive);
        setStatusMessage(`${updatedSeats[nextAlive].name} がベット中...`);
      } else if (nextAlive !== -1 && !updatedSeats[nextAlive].isCpu) {
        setSeats(updatedSeats);
        setCpuBettingIndex(null);
        setActiveSeatIndex(nextAlive);
        setStatusMessage(`${updatedSeats[nextAlive].name}：中央パネルでベット額を設定してください`);
      } else {
        setSeats(updatedSeats);
        setCpuBettingIndex(null);
        setStatusMessage('ベット確定！');
        addTimer(() => startDealingSequence(updatedSeats), 320);
      }
    }, 300);

    return () => window.clearTimeout(timer);
  }, [phase, cpuBettingIndex, seats, shoe]);

  // Advance hand or seat during PLAYER_TURN
  const advanceTurn = (updatedSeats: Seat[], currentShoe: Card[]) => {
    const currentSeat = updatedSeats[activeSeatIndex];
    if (currentSeat && currentSeat.activeHandIndex + 1 < currentSeat.hands.length) {
      const nextHandIdx = currentSeat.activeHandIndex + 1;
      const withNextHand = updatedSeats.map((s, idx) =>
        idx === activeSeatIndex ? { ...s, activeHandIndex: nextHandIdx } : s
      );
      setSeats(withNextHand);
      setShoe(currentShoe);
      return;
    }

    const nextAlive = findNextAliveSeat(updatedSeats, activeSeatIndex + 1);
    if (nextAlive !== -1) {
      setSeats(updatedSeats);
      setShoe(currentShoe);
      setActiveSeatIndex(nextAlive);
      const nextSeat = updatedSeats[nextAlive];
      setStatusMessage(
        nextSeat.isCpu ? `${nextSeat.name} が思考中...` : `${nextSeat.name} のターンです`
      );
    } else {
      setSeats(updatedSeats);
      setShoe(currentShoe);
      runDealerTurn(updatedSeats, dealerHand, currentShoe, round);
    }
  };

  // CPU Turn AI execution loop
  useEffect(() => {
    if (phase !== 'PLAYER_TURN') return;
    const seat = seats[activeSeatIndex];
    if (!seat || seat.eliminated || !seat.isCpu) return;

    const hand = seat.hands[seat.activeHandIndex];
    if (!hand) return;

    const timer = window.setTimeout(() => {
      const evalInfo = evaluateHand(hand.cards);
      if (evalInfo.total >= 21 || hand.stood || hand.doubled) {
        const marked = seats.map((s, idx) =>
          idx === activeSeatIndex
            ? {
                ...s,
                hands: s.hands.map((h, hIdx) =>
                  hIdx === s.activeHandIndex ? { ...h, stood: true } : h
                ),
              }
            : s
        );
        advanceTurn(marked, shoe);
        return;
      }

      const canSplitNow = Boolean(
        settings.rules.split &&
          seat.hands.length === 1 &&
          hand.cards.length === 2 &&
          hand.cards[0].rank === hand.cards[1].rank &&
          seat.chips >= hand.bet
      );

      const decision = decideCpuAction(
        hand,
        dealerHand[0],
        seat.cpuLevel,
        seat.chips,
        settings.rules as RuleSettings,
        canSplitNow
      );

      if (decision === 'HIT') {
        const { card, nextShoe } = drawFromShoe(shoe);
        const nextCards = [...hand.cards, card];
        const nextEval = evaluateHand(nextCards);
        if (nextEval.isBust) soundFX.bust();

        const updatedSeats = seats.map((s, idx) =>
          idx === activeSeatIndex
            ? {
                ...s,
                hands: s.hands.map((h, hIdx) =>
                  hIdx === s.activeHandIndex
                    ? { ...h, cards: nextCards, stood: nextEval.total >= 21 }
                    : h
                ),
              }
            : s
        );

        if (nextEval.total >= 21) {
          advanceTurn(updatedSeats, nextShoe);
        } else {
          setSeats(updatedSeats);
          setShoe(nextShoe);
        }
      } else if (decision === 'DOUBLE') {
        soundFX.chip();
        triggerBetFlight(seat.id, hand.bet);
        const { card, nextShoe } = drawFromShoe(shoe);
        const nextCards = [...hand.cards, card];
        const nextEval = evaluateHand(nextCards);
        if (nextEval.isBust) soundFX.bust();

        const updatedSeats = seats.map((s, idx) =>
          idx === activeSeatIndex
            ? {
                ...s,
                chips: s.chips - hand.bet,
                hands: s.hands.map((h, hIdx) =>
                  hIdx === s.activeHandIndex
                    ? { ...h, bet: h.bet * 2, doubled: true, stood: true, cards: nextCards }
                    : h
                ),
              }
            : s
        );
        advanceTurn(updatedSeats, nextShoe);
      } else if (decision === 'SPLIT') {
        soundFX.chip();
        triggerBetFlight(seat.id, hand.bet);
        const { card: c1, nextShoe: s1 } = drawFromShoe(shoe);
        const { card: c2, nextShoe: s2 } = drawFromShoe(s1);
        const handA: SubHand = {
          cards: [hand.cards[0], c1],
          bet: hand.bet,
          doubled: false,
          stood: false,
          result: '',
        };
        const handB: SubHand = {
          cards: [hand.cards[1], c2],
          bet: hand.bet,
          doubled: false,
          stood: false,
          result: '',
        };
        const updatedSeats = seats.map((s, idx) =>
          idx === activeSeatIndex
            ? {
                ...s,
                chips: s.chips - hand.bet,
                hands: [handA, handB],
                activeHandIndex: 0,
              }
            : s
        );
        setSeats(updatedSeats);
        setShoe(s2);
      } else {
        soundFX.chip();
        const updatedSeats = seats.map((s, idx) =>
          idx === activeSeatIndex
            ? {
                ...s,
                hands: s.hands.map((h, hIdx) =>
                  hIdx === s.activeHandIndex ? { ...h, stood: true } : h
                ),
              }
            : s
        );
        advanceTurn(updatedSeats, shoe);
      }
    }, 580);

    return () => window.clearTimeout(timer);
  }, [phase, activeSeatIndex, seats, dealerHand, shoe, settings.rules]);

  // Human player betting handlers
  const activeSeat = seats[activeSeatIndex];
  const isHumanBetting =
    phase === 'BETTING' &&
    cpuBettingIndex === null &&
    activeSeat &&
    !activeSeat.isCpu &&
    !activeSeat.eliminated &&
    activeSeat.hands.length === 0;
  const availableChips = isHumanBetting ? activeSeat.chips : 0;
  const clampedBet = Math.min(pendingBet, availableChips);

  const adjustBet = (step: number) => {
    if (!isHumanBetting) return;
    const next = Math.max(0, Math.min(availableChips, clampedBet + step));
    if (next !== clampedBet) {
      soundFX.chip();
      setPendingBet(next);
    }
  };

  const confirmHumanBet = () => {
    if (!isHumanBetting || clampedBet <= 0 || clampedBet > availableChips) return;
    soundFX.chip();
    triggerBetFlight(activeSeat.id, clampedBet);
    const updatedSeats = seats.map((s, idx) =>
      idx === activeSeatIndex
        ? {
            ...s,
            chips: s.chips - clampedBet,
            hands: [{ cards: [], bet: clampedBet, doubled: false, stood: false, result: '' }],
          }
        : s
    );
    setPendingBet(0);

    const nextAlive = findNextAliveSeat(updatedSeats, activeSeatIndex + 1);
    if (nextAlive !== -1 && updatedSeats[nextAlive].isCpu) {
      setSeats(updatedSeats);
      setCpuBettingIndex(nextAlive);
      setStatusMessage(`${updatedSeats[nextAlive].name} がベット中...`);
    } else if (nextAlive !== -1) {
      setSeats(updatedSeats);
      setActiveSeatIndex(nextAlive);
    } else {
      setSeats(updatedSeats);
      setStatusMessage('ベット確定！');
      addTimer(() => startDealingSequence(updatedSeats), 320);
    }
  };

  // Human Insurance choice
  const handleHumanInsurance = (accept: boolean) => {
    if (phase !== 'INSURANCE_PROMPT') return;
    soundFX.chip();
    const updatedSeats = seats.map((s) => {
      if (s.isCpu || s.eliminated) return s;
      const insCost = Math.floor((s.hands[0]?.bet ?? 0) / 2);
      if (accept && insCost > 0 && s.chips >= insCost) {
        triggerBetFlight(s.id, insCost);
        return {
          ...s,
          chips: s.chips - insCost,
          insuranceBet: insCost,
          insuranceChoiceMade: true,
        };
      }
      return { ...s, insuranceChoiceMade: true };
    });
    setSeats(updatedSeats);
    proceedAfterInsurance(updatedSeats, dealerHand, shoe);
  };

  // Human turn action handlers
  const isHumanTurn =
    phase === 'PLAYER_TURN' && activeSeat && !activeSeat.isCpu && !activeSeat.eliminated;
  const activeHand = activeSeat?.hands[activeSeat.activeHandIndex];
  const activeHandEval = activeHand
    ? evaluateHand(activeHand.cards)
    : { total: 0, soft: false, isBlackjack: false, isBust: false };

  const canHit = Boolean(isHumanTurn && activeHand && activeHandEval.total < 21);
  const canDouble = Boolean(
    isHumanTurn &&
      settings.rules.doubleDown &&
      activeHand &&
      activeHand.cards.length === 2 &&
      activeSeat.chips >= activeHand.bet &&
      activeHandEval.total < 21
  );
  const canSplit = Boolean(
    isHumanTurn &&
      settings.rules.split &&
      activeSeat &&
      activeSeat.hands.length === 1 &&
      activeHand &&
      activeHand.cards.length === 2 &&
      activeHand.cards[0].rank === activeHand.cards[1].rank &&
      activeSeat.chips >= activeHand.bet
  );

  const handleHumanHit = () => {
    if (!canHit || !activeHand) return;
    const { card, nextShoe } = drawFromShoe(shoe);
    const nextCards = [...activeHand.cards, card];
    const nextEval = evaluateHand(nextCards);
    if (nextEval.isBust) {
      soundFX.bust();
      setStatusMessage(`${activeSeat.name}：バスト！スタンドを押してください`);
    } else if (nextEval.total === 21) {
      setStatusMessage(`${activeSeat.name}：21達成！スタンドを押してください`);
    }

    const updatedSeats = seats.map((s, idx) =>
      idx === activeSeatIndex
        ? {
            ...s,
            hands: s.hands.map((h, hIdx) =>
              hIdx === s.activeHandIndex ? { ...h, cards: nextCards } : h
            ),
          }
        : s
    );
    setSeats(updatedSeats);
    setShoe(nextShoe);
  };

  const handleHumanStand = () => {
    if (!isHumanTurn || !activeHand) return;
    soundFX.chip();
    const updatedSeats = seats.map((s, idx) =>
      idx === activeSeatIndex
        ? {
            ...s,
            hands: s.hands.map((h, hIdx) =>
              hIdx === s.activeHandIndex ? { ...h, stood: true } : h
            ),
          }
        : s
    );
    advanceTurn(updatedSeats, shoe);
  };

  const handleHumanDouble = () => {
    if (!canDouble || !activeHand) return;
    soundFX.chip();
    triggerBetFlight(activeSeat.id, activeHand.bet);
    const { card, nextShoe } = drawFromShoe(shoe);
    const nextCards = [...activeHand.cards, card];
    const nextEval = evaluateHand(nextCards);
    if (nextEval.isBust) soundFX.bust();

    const updatedSeats = seats.map((s, idx) =>
      idx === activeSeatIndex
        ? {
            ...s,
            chips: s.chips - activeHand.bet,
            hands: s.hands.map((h, hIdx) =>
              hIdx === s.activeHandIndex
                ? { ...h, bet: h.bet * 2, doubled: true, stood: true, cards: nextCards }
                : h
            ),
          }
        : s
    );
    advanceTurn(updatedSeats, nextShoe);
  };

  const handleHumanSplit = () => {
    if (!canSplit || !activeHand) return;
    soundFX.chip();
    triggerBetFlight(activeSeat.id, activeHand.bet);
    const { card: c1, nextShoe: s1 } = drawFromShoe(shoe);
    const { card: c2, nextShoe: s2 } = drawFromShoe(s1);
    const handA: SubHand = {
      cards: [activeHand.cards[0], c1],
      bet: activeHand.bet,
      doubled: false,
      stood: false,
      result: '',
    };
    const handB: SubHand = {
      cards: [activeHand.cards[1], c2],
      bet: activeHand.bet,
      doubled: false,
      stood: false,
      result: '',
    };

    const updatedSeats = seats.map((s, idx) =>
      idx === activeSeatIndex
        ? {
            ...s,
            chips: s.chips - activeHand.bet,
            hands: [handA, handB],
            activeHandIndex: 0,
          }
        : s
    );
    setSeats(updatedSeats);
    setShoe(s2);
  };

  let dealerScoreLabel = '-';
  if (dealerHand.length > 0) {
    dealerScoreLabel = hideHoleCard
      ? String(evaluateHand([dealerHand[0]]).total)
      : String(evaluateHand(dealerHand).total);
  }

  const humanSeatForIns = seats.find((s) => !s.isCpu && !s.eliminated);
  const humanInsCost = humanSeatForIns?.hands[0] ? Math.floor(humanSeatForIns.hands[0].bet / 2) : 0;
  const roundRanking = calculateCompetitionRanking(seats);

  return (
    <div className="casino-table-shell">
      {/* 上部ヘッダーバー */}
      <header id="game-header" className="casino-header">
        <div className="flex items-center gap-3 min-w-0">
          <span className="casino-brand">ブラックジャック</span>
        </div>

        <div className="relative flex items-center shrink-0">
          <button
            id="btnBlackjackHamburger"
            type="button"
            aria-label="メニューを開く"
            aria-expanded={false}
            onClick={(e) => window.togglePortalHamburger?.(e.currentTarget, e.nativeEvent)}
            className="whitespace-nowrap bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs sm:text-sm font-bold px-3 py-1 rounded-lg border border-slate-500 transition shadow cursor-pointer"
          >
            ☰
          </button>
        </div>
      </header>

      {/* 画面下付近まで広がる半円カジノボード */}
      <main className="casino-board-stage">
        <div ref={tableRef} className="casino-semicircle-table">
          <div className="table-wood-rail" aria-hidden="true" />
          <div className="table-gold-trim" aria-hidden="true" />

          <svg className="table-felt-markings" viewBox="0 0 1000 620" preserveAspectRatio="none" aria-hidden="true">
            <defs>
              <path id="bjPayArc" d="M 180 250 A 355 245 0 0 0 820 250" />
              <path id="bjInsArc" d="M 240 295 A 305 205 0 0 0 760 295" />
            </defs>
            <path d="M 155 235 A 380 260 0 0 0 845 235" fill="none" stroke="rgba(229, 195, 92, 0.28)" strokeWidth="2" />
            <path d="M 215 280 A 325 220 0 0 0 785 280" fill="none" stroke="rgba(229, 195, 92, 0.18)" strokeWidth="1.5" strokeDasharray="6 6" />
            <text fill="rgba(245, 217, 126, 0.52)" fontSize="16" fontWeight="800" letterSpacing="4" textAnchor="middle">
              <textPath href="#bjPayArc" startOffset="50%">
                BLACKJACK PAYS 3 TO 2  •  DEALER MUST STAND ON 17
              </textPath>
            </text>
            <text fill="rgba(245, 217, 126, 0.36)" fontSize="12" fontWeight="700" letterSpacing="3" textAnchor="middle">
              <textPath href="#bjInsArc" startOffset="50%">
                INSURANCE PAYS 2 TO 1
              </textPath>
            </text>
          </svg>

          {/* ボード左上のラウンド数表示 */}
          <div className="board-round-badge tabular-nums">
            {settings.maxRounds > 0 ? `ROUND ${round} / ${settings.maxRounds}` : `ROUND ${round}`}
          </div>

          {/* ボード右上の山札（カード飛翔の起点） */}
          <div className="deck-stack-wrapper" aria-label={`山札 残り${shoe.length}枚`}>
            <div ref={deckRef} className={`deck-stack ${deckPulsing ? 'is-pulsing' : ''}`}>
              <div className="deck-card-layer deck-card-layer--1" />
              <div className="deck-card-layer deck-card-layer--2" />
              <div className="deck-card-layer deck-card-layer--top" />
            </div>
          </div>

          {/* ディーラーエリア */}
          <section id="dealer-section" ref={dealerZoneRef} className="dealer-zone">
            <div className="flex items-center gap-2 mb-1">
              <span className="text-[11px] font-black tracking-[0.18em] text-amber-300/80">DEALER</span>
              <span className="px-2 py-0.5 rounded bg-black/50 text-amber-100 text-xs font-black border border-amber-500/30 tabular-nums">
                {dealerScoreLabel}
              </span>
            </div>
            <div className="flex items-center justify-center -space-x-2 min-h-[3.5rem] sm:min-h-[4.6rem]">
              {dealerHand.map((card, idx) => (
                <PlayingCard
                  key={card.uid}
                  card={card}
                  faceDown={hideHoleCard && idx === 1}
                  deckRef={deckRef}
                  flownUidsRef={flownUidsRef}
                />
              ))}
            </div>
          </section>

          {/* チップ回収・加算アニメーションレイヤー */}
          <div className="chip-flight-layer" aria-hidden="true">
            {chipFlights.map((flight) => (
              <div
                key={flight.id}
                className={`chip-flight-token chip-flight-token--${flight.kind}`}
                style={
                  {
                    '--chip-start-x': `${flight.startX.toFixed(1)}px`,
                    '--chip-start-y': `${flight.startY.toFixed(1)}px`,
                    '--chip-end-x': `${flight.endX.toFixed(1)}px`,
                    '--chip-end-y': `${flight.endY.toFixed(1)}px`,
                    '--chip-delay': `${flight.delayMs}ms`,
                    '--chip-dur': `${flight.durMs}ms`,
                  } as React.CSSProperties
                }
              >
                $
              </div>
            ))}
          </div>

          {/* ボード中央オーバーレイ（掛け金設定 / インシュアランス / ラウンド終了ランキング） */}
          <section className="table-center-overlay">
            {isHumanBetting && (
              <div className="center-betting-card">
                <div className="flex items-center justify-between text-xs font-bold text-amber-200/90 mb-2">
                  <span>{activeSeat.name}</span>
                  <span className="tabular-nums text-amber-300">所持: ${availableChips}</span>
                </div>

                <div className="flex items-center justify-between gap-3">
                  {/* 4つの矢印の中央にベット額を表示する十字パッド */}
                  <div className="bet-cross-pad" aria-label="ベット額調整十字キー">
                    <button
                      type="button"
                      className="bet-cross-btn bet-pos-up"
                      aria-label="ベットを10増やす"
                      title="+10"
                      disabled={clampedBet >= availableChips}
                      onClick={() => adjustBet(10)}
                    >
                      ▲
                    </button>
                    <button
                      type="button"
                      className="bet-cross-btn bet-pos-left"
                      aria-label="ベットを1減らす"
                      title="-1"
                      disabled={clampedBet <= 0}
                      onClick={() => adjustBet(-1)}
                    >
                      ◀
                    </button>
                    <div className="bet-center-display tabular-nums" aria-live="polite" title="現在のベット額">
                      ${clampedBet}
                    </div>
                    <button
                      type="button"
                      className="bet-cross-btn bet-pos-right"
                      aria-label="ベットを1増やす"
                      title="+1"
                      disabled={clampedBet >= availableChips}
                      onClick={() => adjustBet(1)}
                    >
                      ▶
                    </button>
                    <button
                      type="button"
                      className="bet-cross-btn bet-pos-down"
                      aria-label="ベットを10減らす"
                      title="-10"
                      disabled={clampedBet <= 0}
                      onClick={() => adjustBet(-10)}
                    >
                      ▼
                    </button>
                  </div>

                  <div className="flex flex-col gap-1.5 flex-1">
                    <div className="grid grid-cols-2 gap-1.5">
                      <button
                        type="button"
                        disabled={clampedBet <= 0}
                        onClick={() => {
                          soundFX.chip();
                          setPendingBet(0);
                        }}
                        className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 disabled:opacity-45 text-slate-200 text-xs font-bold border border-slate-600 transition cursor-pointer"
                      >
                        クリア
                      </button>
                      <button
                        type="button"
                        disabled={availableChips <= 0 || clampedBet >= availableChips}
                        onClick={() => {
                          soundFX.chip();
                          setPendingBet(availableChips);
                        }}
                        className="py-2 rounded-xl bg-gradient-to-r from-amber-600 via-yellow-600 to-amber-700 hover:from-amber-500 hover:to-yellow-600 disabled:opacity-40 text-amber-50 text-xs font-black border border-amber-500/70 shadow transition cursor-pointer"
                      >
                        MAX
                      </button>
                    </div>
                    <button
                      type="button"
                      disabled={clampedBet <= 0 || clampedBet > availableChips}
                      onClick={confirmHumanBet}
                      className="w-full py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-700 disabled:text-slate-400 text-slate-950 text-xs sm:text-sm font-black shadow transition cursor-pointer"
                    >
                      ベット確定
                    </button>
                  </div>
                </div>
              </div>
            )}

            {phase === 'INSURANCE_PROMPT' && (
              <div className="pointer-events-auto w-full max-w-sm bg-slate-950/92 backdrop-blur-md border border-amber-400/60 rounded-2xl p-4 shadow-2xl text-center space-y-3">
                <div className="text-xs font-black tracking-wider text-amber-400">INSURANCE</div>
                <p className="text-xs sm:text-sm text-slate-200 font-bold">
                  ディーラーが「A」を出しました。${humanInsCost} でインシュアランスを掛けますか？
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleHumanInsurance(true)}
                    className="py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-xs sm:text-sm cursor-pointer"
                  >
                    掛ける (${humanInsCost})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleHumanInsurance(false)}
                    className="py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 font-bold text-xs sm:text-sm border border-slate-600 cursor-pointer"
                  >
                    掛けない
                  </button>
                </div>
              </div>
            )}

            {phase === 'ROUND_END' && (
              <div className="pointer-events-auto w-full max-w-md bg-slate-950/92 backdrop-blur-md border border-amber-400/50 rounded-2xl p-3 sm:p-4 shadow-2xl flex flex-col items-center">
                <div className="text-xs font-black tracking-wider text-amber-400 mb-2">
                  ROUND {round} チップランキング
                </div>
                <div className="w-full space-y-1.5 max-h-[30dvh] overflow-y-auto pr-0.5">
                  {roundRanking.map((entry) => {
                    const seatObj = seats.find((s) => s.id === entry.id);
                    const resultTag = seatObj?.eliminated
                      ? '脱落'
                      : seatObj?.hands.map((h) => h.result).filter(Boolean).join(' / ') || '';
                    return (
                      <div
                        key={entry.id}
                        className={`flex items-center justify-between px-3 py-1.5 rounded-xl border text-xs sm:text-sm ${
                          entry.eliminated
                            ? 'bg-slate-900/60 border-slate-800 text-slate-500'
                            : entry.isHuman
                              ? 'bg-emerald-950/80 border-amber-400/60 text-white font-extrabold'
                              : 'bg-slate-900/80 border-slate-800 text-slate-200 font-bold'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 text-center text-amber-300 font-black">{entry.rank}位</span>
                          <span className="truncate">{entry.name}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          {resultTag && (
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                entry.eliminated
                                  ? 'bg-rose-950 text-rose-400 border-rose-800/60'
                                  : 'bg-emerald-950 text-emerald-300 border-emerald-800/60'
                              }`}
                            >
                              {resultTag}
                            </span>
                          )}
                          <span className="font-black text-amber-400 tabular-nums">${entry.chips}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  onClick={() => {
                    soundFX.chip();
                    startRound(round + 1, seats, shoe);
                  }}
                  className="mt-3 w-full py-2.5 px-4 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-500 hover:from-amber-300 hover:to-yellow-400 text-slate-950 font-black text-sm shadow-lg transition cursor-pointer"
                >
                  次のラウンドへ
                </button>
              </div>
            )}
          </section>

          {/* 半円状プレイヤー席エリア */}
          <section className="semicircle-seats-layer" aria-label="プレイヤー席">
            {seats.map((seat, idx) => {
              const totalSeats = seats.length;
              const angle = totalSeats === 1 ? 90 : 158 - (136 * idx) / (totalSeats - 1);
              const rad = (angle * Math.PI) / 180;
              const rx = totalSeats >= 5 ? 37 : 35;
              const ry = totalSeats >= 5 ? 44 : 43;
              const xPct = 50 + rx * Math.cos(rad);
              const yPct = 36 + ry * Math.sin(rad);

              const isSeatTurn =
                ((phase === 'BETTING' && (cpuBettingIndex === idx || (cpuBettingIndex === null && activeSeatIndex === idx))) ||
                  (phase === 'PLAYER_TURN' && activeSeatIndex === idx)) &&
                !seat.eliminated;

              const totalBet = seat.hands.reduce((sum, h) => sum + h.bet, 0);

              const deltaPop = seatDeltas[seat.id];
              const isBumped = Boolean(bumpedSeatIds[seat.id]);

              return (
                <div
                  key={seat.id}
                  style={{
                    left: `${xPct}%`,
                    top: `${yPct}%`,
                    transform: 'translate(-50%, -50%)',
                  }}
                  className={`arc-seat ${!seat.isCpu ? 'is-human-seat' : ''} ${
                    isSeatTurn ? 'is-active-turn' : ''
                  } ${seat.eliminated ? 'opacity-45' : ''} ${totalSeats >= 5 ? 'is-compact-seat' : ''}`}
                >
                  {/* ベットスポット */}
                  <div
                    ref={(el) => {
                      betSpotRefs.current[seat.id] = el;
                    }}
                    className={`bet-spot ${totalBet > 0 && phase !== 'SETTLING' && phase !== 'ROUND_END' ? 'has-bet' : ''}`}
                  >
                    {totalBet > 0 && phase !== 'SETTLING' && phase !== 'ROUND_END' ? (
                      <span className="bet-chip-token tabular-nums">${totalBet}</span>
                    ) : (
                      <span className="text-[9px] text-amber-200/40 font-bold">BET</span>
                    )}
                  </div>

                  {/* カード表示 */}
                  <div className="flex items-end justify-center gap-1.5 min-h-[2.8rem] sm:min-h-[4.2rem]">
                    {seat.hands.length > 0 ? (
                      seat.hands.map((hand, hIdx) => {
                        const evalInfo = evaluateHand(hand.cards);
                        const isActiveSub = isSeatTurn && phase === 'PLAYER_TURN' && seat.activeHandIndex === hIdx;
                        return (
                          <div
                            key={hIdx}
                            className={`flex flex-col items-center ${
                              seat.hands.length > 1 && isActiveSub
                                ? 'ring-2 ring-amber-400 rounded-lg p-0.5 bg-amber-400/10'
                                : ''
                            }`}
                          >
                            <div className="flex items-center justify-center -space-x-2">
                              {hand.cards.map((c) => (
                                <PlayingCard
                                  key={c.uid}
                                  card={c}
                                  deckRef={deckRef}
                                  flownUidsRef={flownUidsRef}
                                />
                              ))}
                            </div>
                            {hand.cards.length > 0 && (
                              <div className="mt-0.5 flex items-center gap-1 text-[11px] sm:text-xs font-black">
                                <span
                                  className={`tabular-nums ${
                                    evalInfo.isBust
                                      ? 'text-rose-400'
                                      : evalInfo.isBlackjack
                                        ? 'text-amber-300'
                                        : 'text-emerald-100'
                                  }`}
                                >
                                  {evalInfo.isBlackjack ? 'BJ 21' : evalInfo.total}
                                </span>
                                {hand.result && (
                                  <span
                                    className={`text-[9px] px-1 rounded font-black ${
                                      hand.result === 'WIN' || hand.result === 'BLACKJACK!'
                                        ? 'bg-emerald-500 text-slate-950'
                                        : hand.result === 'PUSH'
                                          ? 'bg-slate-600 text-white'
                                          : 'bg-rose-600 text-white'
                                    }`}
                                  >
                                    {hand.result}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })
                    ) : (
                      <div className="h-[2.6rem] sm:h-[3.6rem] flex items-center justify-center">
                        <span className="text-[10px] text-emerald-200/35 font-bold">
                          {seat.eliminated ? '脱落' : 'WAITING'}
                        </span>
                      </div>
                    )}
                  </div>

                  {/* カード付近のプレイヤー名＆所持チップ表示 */}
                  <div
                    ref={(el) => {
                      nameplateRefs.current[seat.id] = el;
                    }}
                    className={`seat-nameplate ${!seat.isCpu ? 'is-human-plate' : ''} ${
                      isBumped ? 'is-chip-bump' : ''
                    }`}
                  >
                    {deltaPop && (
                      <span className={`chip-delta-pop chip-delta-pop--${deltaPop.kind} tabular-nums`}>
                        {deltaPop.text}
                      </span>
                    )}
                    <span className="seat-name-text">{seat.name}</span>
                    <span className="seat-chips-text tabular-nums">${seat.chips}</span>
                  </div>
                </div>
              );
            })}
          </section>
        </div>
      </main>

      {/* アクションボタン用の予約済みコンパクト下部スペース */}
      <footer id="action-footer" className="casino-action-dock">
        <div className="casino-action-dock-inner">
          {isHumanTurn ? (
            <div className="grid grid-cols-4 gap-1.5 sm:gap-2.5">
              <button
                type="button"
                disabled={!canHit}
                onClick={handleHumanHit}
                className="py-2.5 px-1 rounded-xl bg-emerald-500 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-[11px] sm:text-base whitespace-nowrap shadow-md transition cursor-pointer"
              >
                ヒット
              </button>
              <button
                type="button"
                onClick={handleHumanStand}
                className="py-2.5 px-1 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[11px] sm:text-base whitespace-nowrap shadow-md transition cursor-pointer"
              >
                スタンド
              </button>
              <button
                type="button"
                disabled={!canDouble}
                onClick={handleHumanDouble}
                className="py-2.5 px-1 rounded-xl bg-sky-500 hover:bg-sky-400 disabled:bg-slate-800 disabled:text-slate-500 text-slate-950 font-black text-[11px] sm:text-base whitespace-nowrap shadow-md transition cursor-pointer"
              >
                ダブルダウン
              </button>
              <button
                type="button"
                disabled={!canSplit}
                onClick={handleHumanSplit}
                className="py-2.5 px-1 rounded-xl bg-purple-500 hover:bg-purple-400 disabled:bg-slate-800 disabled:text-slate-500 text-white font-black text-[11px] sm:text-base whitespace-nowrap shadow-md transition cursor-pointer"
              >
                スプリット
              </button>
            </div>
          ) : null}
        </div>
      </footer>
    </div>
  );
}
