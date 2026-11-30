import { useEffect, useRef, useState } from 'react';
import { GameSettings } from '../types/game';
import { soundFX } from '../utils/sound';
import { BackgroundIconsLayer } from './BackgroundIconsLayer';

interface StartMenuScreenProps {
  settings: GameSettings;
  onUpdateSettings: (next: GameSettings) => void;
  onStartGame: (finalSettings: GameSettings) => void;
}

const MIN_CPU = 0;
const MAX_CPU = 5;

export function StartMenuScreen({
  settings,
  onUpdateSettings,
  onStartGame,
}: StartMenuScreenProps) {
  const [view, setView] = useState<'title' | 'settings'>('title');
  const [playerModalOpen, setPlayerModalOpen] = useState(false);
  const [ruleModalOpen, setRuleModalOpen] = useState(false);
  const [howToPlayOpen, setHowToPlayOpen] = useState(false);
  const [discardAction, setDiscardAction] = useState<(() => void) | null>(null);

  const [draftCpuLevels, setDraftCpuLevels] = useState<number[]>(settings.cpuLevels);
  const [draftChips, setDraftChips] = useState<string>(String(settings.initialChips));
  const [draftRounds, setDraftRounds] = useState<number>(settings.maxRounds);
  const [draftRules, setDraftRules] = useState(settings.rules);

  const [toastText, setToastText] = useState('');
  const [toastVisible, setToastVisible] = useState(false);
  const toastTimerRef = useRef<number | null>(null);

  const showToast = (text: string) => {
    setToastText(text);
    setToastVisible(true);
    if (toastTimerRef.current) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastVisible(false);
    }, 3200);
  };

  useEffect(() => {
    return () => {
      if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    };
  }, []);

  const hasPlayerModalChanges = () => {
    if (draftCpuLevels.length !== settings.cpuLevels.length) return true;
    return draftCpuLevels.some((lv, idx) => lv !== settings.cpuLevels[idx]);
  };

  const hasRuleModalChanges = () => {
    const parsedChips = parseInt(draftChips, 10);
    const validChips = Number.isFinite(parsedChips) && parsedChips > 0 ? Math.floor(parsedChips) : 100;
    return (
      validChips !== settings.initialChips ||
      draftRounds !== settings.maxRounds ||
      draftRules.doubleDown !== settings.rules.doubleDown ||
      draftRules.split !== settings.rules.split ||
      draftRules.insurance !== settings.rules.insurance
    );
  };

  const openPlayerModal = () => {
    soundFX.chip();
    setDraftCpuLevels([...settings.cpuLevels]);
    setPlayerModalOpen(true);
  };

  const attemptClosePlayerModal = () => {
    if (hasPlayerModalChanges()) {
      setDiscardAction(() => () => setPlayerModalOpen(false));
    } else {
      setPlayerModalOpen(false);
    }
  };

  const openRuleModal = () => {
    soundFX.chip();
    setDraftChips(String(settings.initialChips));
    setDraftRounds(settings.maxRounds);
    setDraftRules({ ...settings.rules });
    setRuleModalOpen(true);
  };

  const attemptCloseRuleModal = () => {
    if (hasRuleModalChanges()) {
      setDiscardAction(() => () => setRuleModalOpen(false));
    } else {
      setRuleModalOpen(false);
    }
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (discardAction) {
        setDiscardAction(null);
      } else if (howToPlayOpen) {
        setHowToPlayOpen(false);
      } else if (playerModalOpen) {
        attemptClosePlayerModal();
      } else if (ruleModalOpen) {
        attemptCloseRuleModal();
      } else if (view === 'settings') {
        setView('title');
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  });

  const totalParticipants = settings.registeredPlayers.length + settings.cpuLevels.length;
  const memberSummary = [
    ...settings.registeredPlayers,
    ...settings.cpuLevels.map((lv, idx) => `CPU${idx + 1}(Lv.${lv})`),
  ].join('・');

  const draftTotalParticipants = settings.registeredPlayers.length + draftCpuLevels.length;

  return (
    <div className="arcane-root">
      <BackgroundIconsLayer variant="start" />

      <div className="viewport-shell">
        <header className="top-bar">
          <button
            type="button"
            className="back-btn"
            aria-label="もどる"
            onClick={() => {
              soundFX.chip();
              if (view === 'settings') {
                setView('title');
                showToast('タイトル画面にもどりました。');
              } else {
                showToast('現在タイトル画面です。');
              }
            }}
          >
            <span aria-hidden="true">←</span>
            <span>もどる</span>
          </button>
        </header>

        <main className="center-stage">
          {/* タイトル画面 */}
          <section className={`view-panel ${view === 'title' ? 'is-active' : ''}`} aria-label="タイトル画面">
            <h1 className="game-title">ARCANE TABLE</h1>
            <div className="participant-badge">
              参加人数: {totalParticipants}人（{memberSummary}）
            </div>
            <div className="button-column">
              <button
                type="button"
                className="ui-btn ui-btn--start-pink"
                onClick={() => {
                  soundFX.chip();
                  onStartGame(settings);
                }}
              >
                <span>ゲームスタート</span>
              </button>
              <button
                type="button"
                className="ui-btn ui-btn--secondary"
                onClick={() => {
                  soundFX.chip();
                  setHowToPlayOpen(true);
                }}
              >
                <span>遊び方</span>
              </button>
              <button
                type="button"
                className="ui-btn ui-btn--secondary"
                onClick={() => {
                  soundFX.chip();
                  setView('settings');
                }}
              >
                <span>設定変更</span>
              </button>
            </div>
          </section>

          {/* 設定変更画面 */}
          <section className={`view-panel ${view === 'settings' ? 'is-active' : ''}`} aria-label="設定変更画面">
            <h2 className="settings-heading">設定変更</h2>
            <div className="button-column">
              <button type="button" className="ui-btn ui-btn--secondary" onClick={openPlayerModal}>
                <span>プレイヤー設定</span>
              </button>
              <button type="button" className="ui-btn ui-btn--secondary" onClick={openRuleModal}>
                <span>ルール設定</span>
              </button>
              <button
                type="button"
                className="ui-btn ui-btn--primary"
                onClick={() => {
                  soundFX.chip();
                  setView('title');
                  showToast(`設定を保存しました（参加人数: ${totalParticipants}人）。`);
                }}
              >
                <span>保存する</span>
              </button>
            </div>
          </section>
        </main>
      </div>

      {/* 通知トースト */}
      <div className={`toast-banner ${toastVisible ? 'is-visible' : ''}`} role="status" aria-live="polite">
        {toastText}
      </div>

      {/* プレイヤー設定モーダル */}
      {playerModalOpen && (
        <div
          className="modal-overlay is-open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="playerModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) attemptClosePlayerModal();
          }}
        >
          <div className="modal-dialog">
            <div className="modal-head">
              <h3 id="playerModalTitle" className="modal-heading">プレイヤー設定</h3>
              <button type="button" className="modal-close-btn" aria-label="閉じる" onClick={attemptClosePlayerModal}>
                ✕
              </button>
            </div>

            <div className="form-field" style={{ marginBottom: 0 }}>
              <div className="form-label-row">
                <span>メンバー一覧</span>
                <span className="form-value-badge">合計: {draftTotalParticipants}人</span>
              </div>
              <div className="roster-list" aria-label="参加メンバー一覧">
                {settings.registeredPlayers.map((playerName, idx) => (
                  <div key={`human-${idx}`} className="roster-row">
                    <span className="roster-name">{playerName}</span>
                    <span className="roster-role-tag">プレイヤー</span>
                  </div>
                ))}
                {draftCpuLevels.map((level, idx) => (
                  <div key={`cpu-${idx}`} className="roster-row">
                    <span className="roster-name">CPU{idx + 1}</span>
                    <div className="roster-cpu-control">
                      <select
                        className="form-select"
                        aria-label={`CPU${idx + 1}のLv`}
                        value={level}
                        onChange={(e) => {
                          const nextLv = Number(e.target.value);
                          setDraftCpuLevels((prev) => prev.map((v, i) => (i === idx ? nextLv : v)));
                        }}
                      >
                        {[1, 2, 3, 4, 5].map((lv) => (
                          <option key={lv} value={lv}>
                            Lv.{lv}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="cpu-action-row">
              <button
                type="button"
                className="cpu-adjust-btn"
                disabled={draftCpuLevels.length >= MAX_CPU}
                onClick={() => {
                  soundFX.chip();
                  setDraftCpuLevels((prev) => (prev.length < MAX_CPU ? [...prev, 1] : prev));
                }}
              >
                CPUを増やす
              </button>
              <button
                type="button"
                className="cpu-adjust-btn"
                disabled={draftCpuLevels.length <= MIN_CPU}
                onClick={() => {
                  soundFX.chip();
                  setDraftCpuLevels((prev) => (prev.length > MIN_CPU ? prev.slice(0, -1) : prev));
                }}
              >
                CPUを減らす
              </button>
            </div>

            <div className="modal-footer-actions">
              <button type="button" className="modal-btn modal-btn--cancel" onClick={attemptClosePlayerModal}>
                キャンセル
              </button>
              <button
                type="button"
                className="modal-btn modal-btn--save"
                onClick={() => {
                  soundFX.chip();
                  const nextSettings = { ...settings, cpuLevels: [...draftCpuLevels] };
                  onUpdateSettings(nextSettings);
                  setPlayerModalOpen(false);
                  const total = nextSettings.registeredPlayers.length + nextSettings.cpuLevels.length;
                  showToast(`プレイヤー設定を更新しました（合計${total}人）。`);
                }}
              >
                保存する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ルール設定モーダル（ブラックジャック専用設定） */}
      {ruleModalOpen && (
        <div
          className="modal-overlay is-open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="ruleModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) attemptCloseRuleModal();
          }}
        >
          <div className="modal-dialog">
            <div className="modal-head">
              <h3 id="ruleModalTitle" className="modal-heading">ルール設定</h3>
              <button type="button" className="modal-close-btn" aria-label="閉じる" onClick={attemptCloseRuleModal}>
                ✕
              </button>
            </div>

            {/* 初期チップ ($) */}
            <div className="form-field">
              <div className="form-label-row">
                <label htmlFor="bjInitialChipsInput">初期チップ ($)</label>
                <span className="form-value-badge">${draftChips || 100}</span>
              </div>
              <input
                id="bjInitialChipsInput"
                type="number"
                min={10}
                max={100000}
                step={10}
                value={draftChips}
                onChange={(e) => setDraftChips(e.target.value)}
                className="form-select form-select--full mb-2"
              />
              <div className="grid grid-cols-4 gap-2">
                {[100, 300, 500, 1000].map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => setDraftChips(String(preset))}
                    className={`py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      Number(draftChips) === preset
                        ? 'bg-blue-600 text-white border-blue-400'
                        : 'bg-[#0b1124] text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    ${preset}
                  </button>
                ))}
              </div>
            </div>

            {/* ラウンド数 */}
            <div className="form-field">
              <div className="form-label-row">
                <span>ラウンド数</span>
                <span className="form-value-badge">{draftRounds > 0 ? `${draftRounds}ラウンド` : '無制限'}</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {[
                  { value: 5, label: '5' },
                  { value: 10, label: '10' },
                  { value: 15, label: '15' },
                  { value: 20, label: '20' },
                  { value: 0, label: '∞' },
                ].map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => setDraftRounds(opt.value)}
                    className={`py-2 rounded-lg text-xs font-bold border transition cursor-pointer ${
                      draftRounds === opt.value
                        ? 'bg-blue-600 text-white border-blue-400'
                        : 'bg-[#0b1124] text-slate-300 border-slate-700 hover:border-slate-500'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {/* ブラックジャック導入ルール */}
            <div className="form-field" style={{ marginBottom: 0 }}>
              <div className="form-label-row">
                <span>導入ルール設定</span>
              </div>
              <div className="flex flex-col gap-2">
                {[
                  { key: 'doubleDown' as const, label: 'ダブルダウン', desc: '最初の2枚でベットを2倍にし1枚だけ引く' },
                  { key: 'split' as const, label: 'スプリット', desc: '同ランクのペアを2つの手札に分けて勝負' },
                  { key: 'insurance' as const, label: 'インシュアランス', desc: 'ディーラーのAに対して保険を掛ける' },
                ].map((item) => {
                  const active = draftRules[item.key];
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setDraftRules((prev) => ({ ...prev, [item.key]: !prev[item.key] }))}
                      className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl border text-left transition cursor-pointer ${
                        active
                          ? 'bg-blue-600/20 border-blue-400/60 text-slate-100'
                          : 'bg-[#0b1124] border-slate-700/80 text-slate-400'
                      }`}
                    >
                      <div>
                        <div className="text-sm font-bold">{item.label}</div>
                        <div className="text-[11px] text-slate-400">{item.desc}</div>
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-md text-xs font-black ${
                          active ? 'bg-emerald-500 text-slate-950' : 'bg-slate-800 text-slate-400'
                        }`}
                      >
                        {active ? 'ON' : 'OFF'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="modal-footer-actions">
              <button type="button" className="modal-btn modal-btn--cancel" onClick={attemptCloseRuleModal}>
                キャンセル
              </button>
              <button
                type="button"
                className="modal-btn modal-btn--save"
                onClick={() => {
                  soundFX.chip();
                  const parsed = parseInt(draftChips, 10);
                  const validChips = Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : 100;
                  const nextSettings: GameSettings = {
                    ...settings,
                    initialChips: validChips,
                    maxRounds: draftRounds,
                    rules: { ...draftRules },
                  };
                  onUpdateSettings(nextSettings);
                  setRuleModalOpen(false);
                  const roundLabel = draftRounds > 0 ? `${draftRounds}ラウンド` : '無制限';
                  showToast(`ルール設定を更新しました（初期$${validChips} / ${roundLabel}）。`);
                }}
              >
                保存する
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 遊び方モーダル */}
      {howToPlayOpen && (
        <div
          className="modal-overlay is-open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="howToPlayModalTitle"
          onClick={(e) => {
            if (e.target === e.currentTarget) setHowToPlayOpen(false);
          }}
        >
          <div className="modal-dialog">
            <div className="modal-head">
              <h3 id="howToPlayModalTitle" className="modal-heading">遊び方</h3>
              <button
                type="button"
                className="modal-close-btn"
                aria-label="閉じる"
                onClick={() => setHowToPlayOpen(false)}
              >
                ✕
              </button>
            </div>

            <ul className="howto-list">
              <li className="howto-item">
                <strong>1. ゲームの準備</strong>
                「設定変更」からCPUの増減や強さ（Lv.1〜Lv.5）、初期チップ・ラウンド数・各種ブラックジャックルールを設定できます。
              </li>
              <li className="howto-item">
                <strong>2. ベットと手番</strong>
                十字キーの中央でベット額を確認しながら調整し、「ベット確定」でカードを配ります。手札の合計を21に近づけ、ディーラーより高い合計を目指しましょう。
              </li>
              <li className="howto-item">
                <strong>3. 特殊アクションと勝敗</strong>
                条件を満たすと「ダブル」「スプリット」「インシュアランス」が使えます。最終ラウンド終了時点で最も多くのチップ（$）を所持したプレイヤーが1位となります。
              </li>
            </ul>

            <div className="modal-footer-actions">
              <button
                type="button"
                className="modal-btn modal-btn--save"
                onClick={() => setHowToPlayOpen(false)}
              >
                閉じる
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 未保存変更の破棄確認モーダル */}
      {discardAction && (
        <div
          className="modal-overlay is-open"
          role="dialog"
          aria-modal="true"
          aria-labelledby="discardConfirmMessage"
          onClick={(e) => {
            if (e.target === e.currentTarget) setDiscardAction(null);
          }}
        >
          <div className="modal-dialog">
            <p
              id="discardConfirmMessage"
              className="howto-item"
              style={{ marginBottom: 0, color: 'var(--text-light)', fontWeight: 700, textAlign: 'center' }}
            >
              変更内容が破棄されます。よろしいですか？
            </p>
            <div className="modal-footer-actions">
              <button
                type="button"
                className="modal-btn modal-btn--save"
                onClick={() => {
                  const fn = discardAction;
                  setDiscardAction(null);
                  fn();
                  showToast('変更内容を破棄しました。');
                }}
              >
                破棄
              </button>
              <button type="button" className="modal-btn modal-btn--cancel" onClick={() => setDiscardAction(null)}>
                戻る
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
