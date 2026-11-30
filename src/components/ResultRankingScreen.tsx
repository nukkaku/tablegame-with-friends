import { useEffect, useMemo, useRef } from 'react';
import { RankingEntry } from '../types/game';
import { soundFX } from '../utils/sound';
import { BackgroundIconsLayer } from './BackgroundIconsLayer';

interface ResultRankingScreenProps {
  rankings: RankingEntry[];
  onPlayAgain: () => void;
  onReturnToTitle: () => void;
}

function randBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

export function ResultRankingScreen({
  rankings,
  onPlayAgain,
  onReturnToTitle,
}: ResultRankingScreenProps) {
  const confettiLayerRef = useRef<HTMLDivElement | null>(null);

  const animationMeta = useMemo(() => {
    const nonWinnerIndices: number[] = [];
    const winnerIndices: number[] = [];

    rankings.forEach((entry, idx) => {
      if (entry.isWinner) winnerIndices.push(idx);
      else nonWinnerIndices.push(idx);
    });

    const lowerDescIndices = nonWinnerIndices.slice().sort((a, b) => b - a);
    const delayMap = new Map<number, number>();
    const animClassMap = new Map<number, string>();

    let currentDelayMs = 40;
    let altToggle = 0;

    lowerDescIndices.forEach((cardIdx, orderIdx) => {
      delayMap.set(cardIdx, currentDelayMs);
      if (orderIdx === 0) {
        animClassMap.set(cardIdx, 'anim-bottom-fast');
        currentDelayMs += 135;
      } else {
        animClassMap.set(cardIdx, altToggle % 2 === 0 ? 'anim-alt-right' : 'anim-alt-left');
        altToggle += 1;
        currentDelayMs += 145;
      }
    });

    const winnerPauseMs = lowerDescIndices.length > 0 ? 340 : 120;
    const winnerStartDelayMs = currentDelayMs + winnerPauseMs;
    const winnerDurationMs = 950;

    winnerIndices.forEach((cardIdx, wIdx) => {
      const startDelay = winnerStartDelayMs + wIdx * 180;
      delayMap.set(cardIdx, startDelay);
      animClassMap.set(cardIdx, 'anim-winner-slow');
    });

    const stopTimeMs =
      winnerIndices.length > 0
        ? winnerStartDelayMs + (winnerIndices.length - 1) * 180 + winnerDurationMs
        : 300;

    return { delayMap, animClassMap, stopTimeMs };
  }, [rankings]);

  useEffect(() => {
    const layer = confettiLayerRef.current;
    if (!layer) return;

    let cleanupTimer: number | null = null;

    const launchConfetti = () => {
      if (!confettiLayerRef.current) return;
      confettiLayerRef.current.innerHTML = '';
      soundFX.win();

      const palette = ['#facc15', '#60a5fa', '#f472b6', '#34d399', '#c084fc', '#fb923c', '#f8fafc'];
      const pieceCount = window.innerWidth < 640 ? 48 : 80;
      const vw = window.innerWidth;

      for (let i = 0; i < pieceCount; i++) {
        const piece = document.createElement('span');
        piece.className = 'confetti-piece';

        const width = Math.round(randBetween(8, 13));
        const height = Math.round(randBetween(12, 20));
        const startX = randBetween(vw * 0.06, vw * 0.94);
        const driftX = randBetween(-120, 120);
        const spinRot = (Math.random() < 0.5 ? -1 : 1) * Math.round(randBetween(360, 820));
        const duration = randBetween(2.1, 3.4);
        const delay = randBetween(0, 0.38);
        const color = palette[i % palette.length];

        piece.style.left = `${startX.toFixed(1)}px`;
        piece.style.width = `${width}px`;
        piece.style.height = `${height}px`;
        piece.style.backgroundColor = color;
        piece.style.setProperty('--drift-x', `${driftX.toFixed(1)}px`);
        piece.style.setProperty('--spin-rot', `${spinRot}deg`);
        piece.style.setProperty('--fall-duration', `${duration.toFixed(2)}s`);
        piece.style.setProperty('--fall-delay', `${delay.toFixed(2)}s`);

        confettiLayerRef.current.appendChild(piece);
      }

      cleanupTimer = window.setTimeout(() => {
        if (confettiLayerRef.current) confettiLayerRef.current.innerHTML = '';
      }, 4200);
    };

    const confettiTimer = window.setTimeout(launchConfetti, animationMeta.stopTimeMs);

    return () => {
      window.clearTimeout(confettiTimer);
      if (cleanupTimer) window.clearTimeout(cleanupTimer);
    };
  }, [animationMeta]);

  return (
    <div className="arcane-root arcane-result-scroll">
      <BackgroundIconsLayer variant="result" />
      <div ref={confettiLayerRef} className="confetti-layer" aria-hidden="true" />

      <div className="viewport-shell">
        <header className="top-bar" />

        <main className="center-stage">
          <h1 className="result-heading">ARCANE TABLE</h1>

          <section className="ranking-panel" aria-label="最終順位ランキング">
            <div className="ranking-list">
              {rankings.map((entry, idx) => {
                const animClass = animationMeta.animClassMap.get(idx) || 'anim-bottom-fast';
                const delayMs = animationMeta.delayMap.get(idx) || 0;
                const badgeTierClass = entry.rank <= 3 ? ` rank-badge--${entry.rank}` : '';

                return (
                  <div
                    key={entry.id}
                    className={`rank-card${entry.isWinner ? ' is-winner' : ''} ${animClass}`}
                    style={{ '--anim-delay': `${delayMs}ms` } as React.CSSProperties}
                  >
                    <div className="rank-left">
                      <div className={`rank-badge${badgeTierClass}`}>{entry.rank}位</div>
                      <span className="player-name">{entry.name}</span>
                    </div>
                    <div className="score-box">
                      <span className="score-unit">$</span>
                      <span className="score-value tabular-nums">{entry.chips}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          <div className="button-column">
            <button
              type="button"
              className="ui-btn ui-btn--start-pink"
              onClick={() => {
                soundFX.chip();
                onPlayAgain();
              }}
            >
              <span>もう一度遊ぶ</span>
            </button>
            <button
              type="button"
              className="ui-btn ui-btn--purple"
              onClick={() => {
                soundFX.chip();
                onReturnToTitle();
              }}
            >
              <span>ほかのゲームで遊ぶ</span>
            </button>
          </div>
        </main>
      </div>
    </div>
  );
}
