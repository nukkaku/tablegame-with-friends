import { useEffect, useRef, useState } from 'react';
import { CasinoTableScreen } from './components/CasinoTableScreen';
import { GameSettings, Seat } from './types/game';
import { calculateCompetitionRanking } from './utils/blackjack';

interface PortalScoreEntry {
  name: string;
  points: number;
  unit: string;
}

interface BlackjackBridge {
  launch: (settings: GameSettings) => void;
  restart: () => void;
  reset: () => void;
}

declare global {
  interface Window {
    __BLACKJACK_BRIDGE__?: BlackjackBridge;
    __PENDING_BLACKJACK_SETTINGS__?: GameSettings | null;
    runBlackFadeTransition?: (callback: () => void) => void;
    openEndScreenWithScores?: (scores: PortalScoreEntry[], options?: { title?: string }) => void;
    openBoardGameInitialScreen?: (gameId: string) => void;
    togglePortalHamburger?: (btnEl: HTMLElement | null, event?: Event) => void;
    closePortalHamburger?: () => void;
  }
}

export default function App() {
  const [activeSettings, setActiveSettings] = useState<GameSettings | null>(() => {
    const pending = window.__PENDING_BLACKJACK_SETTINGS__;
    if (pending) {
      window.__PENDING_BLACKJACK_SETTINGS__ = null;
      return pending;
    }
    return null;
  });
  const [matchKey, setMatchKey] = useState(0);
  const lastSettingsRef = useRef<GameSettings | null>(activeSettings);

  useEffect(() => {
    window.__BLACKJACK_BRIDGE__ = {
      launch: (nextSettings: GameSettings) => {
        lastSettingsRef.current = nextSettings;
        setActiveSettings(nextSettings);
        setMatchKey((prev) => prev + 1);
      },
      restart: () => {
        if (lastSettingsRef.current) {
          setActiveSettings({ ...lastSettingsRef.current });
        }
        setMatchKey((prev) => prev + 1);
      },
      reset: () => {
        setActiveSettings(null);
      },
    };

    const pending = window.__PENDING_BLACKJACK_SETTINGS__;
    if (pending) {
      window.__PENDING_BLACKJACK_SETTINGS__ = null;
      lastSettingsRef.current = pending;
      setActiveSettings(pending);
      setMatchKey((prev) => prev + 1);
    }

    return () => {
      delete window.__BLACKJACK_BRIDGE__;
    };
  }, []);

  const handleFinishGame = (finalSeats: Seat[]) => {
    const rankings = calculateCompetitionRanking(finalSeats);
    const scores: PortalScoreEntry[] = rankings.map((entry) => ({
      name: entry.name,
      points: entry.chips,
      unit: '$',
    }));

    const showResult = () => {
      setActiveSettings(null);
      window.openEndScreenWithScores?.(scores, { title: '最終結果' });
    };

    if (typeof window.runBlackFadeTransition === 'function') {
      window.runBlackFadeTransition(showResult);
    } else {
      showResult();
    }
  };

  const handleReturnToStart = () => {
    const goBack = () => {
      setActiveSettings(null);
      window.openBoardGameInitialScreen?.('blackjack');
    };

    if (typeof window.runBlackFadeTransition === 'function') {
      window.runBlackFadeTransition(goBack);
    } else {
      goBack();
    }
  };

  if (!activeSettings) {
    return null;
  }

  return (
    <CasinoTableScreen
      key={matchKey}
      settings={activeSettings}
      onFinishGame={handleFinishGame}
      onReturnToStart={handleReturnToStart}
    />
  );
}
