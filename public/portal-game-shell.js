/**
 * PortalGameShell — 共通ゲーム画面シェル（タイトル / 設定 / メンバー / ルール / ハンバーガー / 終了画面）
 *
 * 新しいゲームを追加する手順:
 * 1. /public/portal-common.js の GAME_CATALOG に 1 エントリを追加する。
 * 2. /public/<game>.html を作成し、盤面（gameplay-shell）だけの軽量 HTML とゲーム固有ロジックを書く。
 * 3. portal-common.css と portal-common.js、portal-game-shell.js を読み込み、
 *    window.PortalGameShell.mount({ gameId, description, howToPlayItems, rulesItems, playerConfig, ruleFields, onStartGame, ... })
 *    を呼ぶだけで、スタート画面・プレイヤー設定・CPU管理・ルール設定・遊び方・一時停止メニュー・結果ランキングが自動生成される。
 */
(function () {
    'use strict';

    function createElFromHtml(html) {
        const tpl = document.createElement('template');
        tpl.innerHTML = html.trim();
        return tpl.content.firstElementChild;
    }

    function ensureDomElement(id, html) {
        const existing = document.getElementById(id);
        if (existing) return existing;
        const el = createElFromHtml(html);
        const blackOverlay = document.getElementById('blackFadeOverlay');
        if (blackOverlay && blackOverlay.parentNode === document.body) {
            document.body.insertBefore(el, blackOverlay.nextSibling);
        } else {
            document.body.appendChild(el);
        }
        return el;
    }

    function coerceRuleValue(rawValue, valueType) {
        if (valueType === 'boolean') return rawValue === 'on' || rawValue === true || rawValue === 'true';
        if (valueType === 'number') return Number(rawValue);
        return rawValue;
    }

    function serializeRuleValue(value, valueType) {
        if (valueType === 'boolean') return value ? 'on' : 'off';
        return String(value);
    }

    function mount(config) {
        const Portal = window.PortalCommon;
        if (!Portal) {
            throw new Error('PortalCommon must be loaded before PortalGameShell.');
        }

        const catalogEntry = config.gameId ? Portal.getGameById(config.gameId) : null;
        const gameTitle = config.title || catalogEntry?.name || 'テーブルゲーム';
        const scoreUnit = config.scoreUnit || catalogEntry?.unit || '点';
        const lowestScoreWins = typeof config.lowestScoreWins === 'boolean'
            ? config.lowestScoreWins
            : Boolean(catalogEntry?.lowestScoreWins);

        const pCfg = config.playerConfig || {};
        const maxPlayers = pCfg.maxPlayers ?? catalogEntry?.maxPlayers ?? 2;
        const enforceCpuWhenSingle = Boolean(pCfg.enforceCpuWhenSingle);
        const defaultCpuLevel = pCfg.defaultCpuLevel ?? 3;
        const capacityNote = pCfg.capacityNote || (maxPlayers === 2 ? '遊べる人数: 2人' : `遊べる人数: 1〜${maxPlayers}人`);
        const capacityTag = pCfg.capacityTag || (maxPlayers === 2 ? '固定' : '可変');
        const cpuLabelFormatter = typeof pCfg.cpuLabelFormatter === 'function'
            ? pCfg.cpuLabelFormatter
            : (lv, idx) => `CPU${idx + 1}(Lv.${lv})`;

        const ruleFields = Array.isArray(config.ruleFields) ? config.ruleFields : [];
        const hasRuleModal = config.hasRuleModal !== false && ruleFields.length > 0;
        const includeMenuAndEndRules = config.includeMenuAndEndRules !== false;

        const boardConfig = {
            registeredPlayers: Array.isArray(pCfg.initialRegisteredPlayers)
                ? pCfg.initialRegisteredPlayers.slice()
                : ['プレイヤー1'],
            cpuLevels: Array.isArray(pCfg.initialCpuLevels)
                ? pCfg.initialCpuLevels.slice()
                : []
        };
        if (config.initialRules && typeof config.initialRules === 'object') {
            Object.assign(boardConfig, config.initialRules);
        }
        ruleFields.forEach((field) => {
            if (boardConfig[field.key] === undefined && field.defaultValue !== undefined) {
                boardConfig[field.key] = field.defaultValue;
            }
        });

        const safeTitle = Portal.escapeHtml(gameTitle);
        const safeStartBtn = Portal.escapeHtml(config.startButtonText || 'ゲームスタート');
        const howToTitle = Portal.escapeHtml(config.howToPlayTitle || `${gameTitle}の遊び方`);
        const rulesTitle = Portal.escapeHtml(config.rulesTitle || `${gameTitle}のルール`);

        const howToListHtml = (config.howToPlayItems || []).map((item) => (
            `<li class="howto-item"><strong>${Portal.escapeHtml(item.heading)}</strong>${Portal.escapeHtml(item.body)}</li>`
        )).join('');

        const rulesListHtml = (config.rulesItems || []).map((item) => (
            `<li class="howto-item"><strong>${Portal.escapeHtml(item.heading)}</strong>${Portal.escapeHtml(item.body)}</li>`
        )).join('');

        const ruleButtonHtml = hasRuleModal
            ? `<button type="button" id="ruleSettingsButton" class="ui-btn ui-btn--secondary"><span>ルール設定</span></button>`
            : '';

        const ruleFieldsHtml = ruleFields.map((field) => {
            const optionsHtml = (field.options || []).map((opt) => {
                const selectedAttr = serializeRuleValue(boardConfig[field.key], field.valueType) === String(opt.value) ? ' selected' : '';
                return `<option value="${Portal.escapeHtml(opt.value)}"${selectedAttr}>${Portal.escapeHtml(opt.label)}</option>`;
            }).join('');
            return `
                <div class="start-form-field">
                    <div class="start-form-label-row"><label for="${Portal.escapeHtml(field.id)}">${Portal.escapeHtml(field.label)}</label></div>
                    <select id="${Portal.escapeHtml(field.id)}" class="start-form-select start-form-select--full">${optionsHtml}</select>
                </div>
            `;
        }).join('');

        const startScreenShell = ensureDomElement('startScreenShell', `
            <div id="startScreenShell" class="start-screen-shell is-open" aria-label="${safeTitle}初期画面">
                <div class="viewport-shell">
                    <header class="top-bar">
                        <button type="button" id="boardBackButton" class="back-btn" aria-label="もどる">
                            <span aria-hidden="true">←</span>
                            <span>もどる</span>
                        </button>
                    </header>
                    <main class="center-stage">
                        <section id="boardTitleView" class="view-panel is-active" aria-label="${safeTitle}タイトル画面">
                            <h1 class="game-title">${safeTitle}</h1>
                            <p class="game-description">${Portal.escapeHtml(config.description || '')}</p>
                            <div id="titleParticipantCount" class="participant-badge"></div>
                            <div id="titleMultiWaitBanner" class="multi-wait-banner" style="max-width:360px;margin:0 auto 14px;" hidden>
                                ホストの操作を待っています…
                            </div>
                            <div class="button-column">
                                <button type="button" id="startGameButton" class="ui-btn ui-btn--start-pink">
                                    <span>${safeStartBtn}</span>
                                </button>
                                <button type="button" id="howToPlayButton" class="ui-btn ui-btn--secondary">
                                    <span>遊び方</span>
                                </button>
                                <button type="button" id="openSettingsViewButton" class="ui-btn ui-btn--secondary">
                                    <span>設定変更</span>
                                </button>
                            </div>
                        </section>
                        <section id="boardSettingsView" class="view-panel" aria-label="${safeTitle}設定変更画面">
                            <h2 class="settings-heading">設定変更</h2>
                            <div id="settingsMultiWaitBanner" class="multi-wait-banner" style="max-width:360px;margin:0 auto 14px;" hidden>
                                ホストが設定を確認しています…
                            </div>
                            <div class="button-column">
                                <button type="button" id="playerSettingsButton" class="ui-btn ui-btn--secondary">
                                    <span>プレイヤー設定</span>
                                </button>
                                ${ruleButtonHtml}
                                <button type="button" id="confirmSettingsButton" class="ui-btn ui-btn--primary">
                                    <span>保存する</span>
                                </button>
                            </div>
                        </section>
                    </main>
                </div>
            </div>
        `);

        const hamburgerMenu = includeMenuAndEndRules ? ensureDomElement('hamburgerMenu', `
            <div id="hamburgerMenu" class="hamburger-menu-card" role="menu" aria-label="対局メニュー">
                <button id="btnMenuRules" type="button" role="menuitem" class="hamburger-menu-btn">ルール確認</button>
                <button id="btnMenuHowToPlay" type="button" role="menuitem" class="hamburger-menu-btn">遊び方</button>
                <button id="btnMenuQuit" type="button" role="menuitem" class="hamburger-menu-btn hamburger-menu-btn--danger">ゲーム終了</button>
            </div>
        `) : null;

        const endScreenShell = ensureDomElement('endScreenShell', `
            <div id="endScreenShell" class="end-screen-shell" role="dialog" aria-modal="true" aria-label="最終結果画面">
                <div id="confettiLayer" class="confetti-layer" aria-hidden="true"></div>
                <div class="end-viewport-shell">
                    <header class="top-bar"></header>
                    <main class="center-stage">
                        <h1 class="result-heading">最終結果</h1>
                        <section class="ranking-panel" aria-label="最終順位ランキング">
                            <div id="rankingList" class="ranking-list"></div>
                        </section>
                        <div class="button-column">
                            <button type="button" id="playAgainButton" class="ui-btn ui-btn--start-pink">
                                <span>もう一度遊ぶ</span>
                            </button>
                            <button type="button" id="returnTitleButton" class="ui-btn ui-btn--purple">
                                <span>ほかのゲームで遊ぶ</span>
                            </button>
                            <div id="endMultiWaitBanner" class="multi-wait-banner" hidden>
                                ホストの操作を待っています…
                            </div>
                        </div>
                    </main>
                </div>
            </div>
        `);

        const playerModal = ensureDomElement('playerModal', `
            <div id="playerModal" class="start-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="playerModalTitle">
                <div class="start-modal-dialog">
                    <div class="start-modal-head">
                        <h3 id="playerModalTitle" class="start-modal-heading">プレイヤー設定</h3>
                    </div>
                    <div class="start-form-field" style="margin-bottom: 0;">
                        <div class="start-form-label-row">
                            <span>メンバー一覧</span>
                            <span id="modalTotalParticipants" class="start-form-value-badge">合計: 2人</span>
                        </div>
                        <div id="rosterList" class="roster-list"></div>
                    </div>
                    <div class="cpu-action-row">
                        <button type="button" id="addCpuButton" class="cpu-adjust-btn">CPUを増やす</button>
                        <button type="button" id="removeCpuButton" class="cpu-adjust-btn">CPUを減らす</button>
                    </div>
                    <div class="start-modal-footer-actions">
                        <button type="button" id="cancelPlayerModal" class="start-modal-btn start-modal-btn--cancel">キャンセル</button>
                        <button type="button" id="savePlayerModal" class="start-modal-btn start-modal-btn--save">保存する</button>
                    </div>
                </div>
            </div>
        `);

        const ruleModal = hasRuleModal ? ensureDomElement('ruleModal', `
            <div id="ruleModal" class="start-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="ruleModalTitle">
                <div class="start-modal-dialog">
                    <div class="start-modal-head">
                        <h3 id="ruleModalTitle" class="start-modal-heading">ルール設定</h3>
                        <button type="button" id="closeRuleModal" class="start-modal-close-btn" aria-label="閉じる">✕</button>
                    </div>
                    ${ruleFieldsHtml}
                    <div class="start-modal-footer-actions">
                        <button type="button" id="cancelRuleModal" class="start-modal-btn start-modal-btn--cancel">キャンセル</button>
                        <button type="button" id="saveRuleModal" class="start-modal-btn start-modal-btn--save">保存する</button>
                    </div>
                </div>
            </div>
        `) : null;

        const howToPlayModal = ensureDomElement('howToPlayModal', `
            <div id="howToPlayModal" class="start-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="howToPlayModalTitle">
                <div class="start-modal-dialog">
                    <div class="start-modal-head">
                        <h3 id="howToPlayModalTitle" class="start-modal-heading">${howToTitle}</h3>
                        <button type="button" id="closeHowToPlayModal" class="start-modal-close-btn" aria-label="閉じる">✕</button>
                    </div>
                    <ul class="howto-list">${howToListHtml}</ul>
                    <div class="start-modal-footer-actions">
                        <button type="button" id="okHowToPlayModal" class="start-modal-btn start-modal-btn--save">閉じる</button>
                    </div>
                </div>
            </div>
        `);

        const rulesModal = includeMenuAndEndRules ? ensureDomElement('rulesModal', `
            <div id="rulesModal" class="start-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="rulesModalTitle">
                <div class="start-modal-dialog">
                    <div class="start-modal-head">
                        <h3 id="rulesModalTitle" class="start-modal-heading">${rulesTitle}</h3>
                        <button type="button" id="btnCloseRules" class="start-modal-close-btn" aria-label="閉じる">✕</button>
                    </div>
                    <ul class="howto-list">${rulesListHtml}</ul>
                    <div class="start-modal-footer-actions">
                        <button type="button" id="btnCloseRulesFooter" class="start-modal-btn start-modal-btn--save">閉じる</button>
                    </div>
                </div>
            </div>
        `) : null;

        const discardConfirmModal = ensureDomElement('discardConfirmModal', `
            <div id="discardConfirmModal" class="start-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="discardConfirmMessage">
                <div class="start-modal-dialog">
                    <p id="discardConfirmMessage" class="howto-item" style="margin-bottom: 0; color: var(--text-light); font-weight: 700; text-align: center;">
                        変更内容が破棄されます。よろしいですか？
                    </p>
                    <div class="start-modal-footer-actions">
                        <button type="button" id="confirmDiscardButton" class="start-modal-btn start-modal-btn--save">破棄</button>
                        <button type="button" id="cancelDiscardButton" class="start-modal-btn start-modal-btn--cancel">戻る</button>
                    </div>
                </div>
            </div>
        `);

        const quitGameConfirmModal = includeMenuAndEndRules ? ensureDomElement('quitGameConfirmModal', `
            <div id="quitGameConfirmModal" class="start-modal-overlay" role="dialog" aria-modal="true" aria-labelledby="quitGameConfirmMessage">
                <div class="start-modal-dialog">
                    <p id="quitGameConfirmMessage" class="howto-item" style="margin-bottom: 0; color: var(--text-light); font-weight: 700; text-align: center;">
                        ゲームを終了しますか？終了した場合、試合データは破棄されます。
                    </p>
                    <div class="start-modal-footer-actions">
                        <button type="button" id="confirmQuitGameButton" class="start-modal-btn start-modal-btn--save">終了する</button>
                        <button type="button" id="cancelQuitGameButton" class="start-modal-btn start-modal-btn--cancel">ゲームに戻る</button>
                    </div>
                </div>
            </div>
        `) : null;

        const gameplayShell = config.gameplayShellId ? document.getElementById(config.gameplayShellId) : null;
        const hamburgerButton = config.hamburgerButtonId ? document.getElementById(config.hamburgerButtonId) : null;

        const boardBackButton = document.getElementById('boardBackButton');
        const boardTitleView = document.getElementById('boardTitleView');
        const boardSettingsView = document.getElementById('boardSettingsView');
        const titleParticipantCount = document.getElementById('titleParticipantCount');
        const titleMultiWaitBanner = document.getElementById('titleMultiWaitBanner');
        const settingsMultiWaitBanner = document.getElementById('settingsMultiWaitBanner');
        const endMultiWaitBanner = document.getElementById('endMultiWaitBanner');
        const startGameButton = document.getElementById('startGameButton');
        const howToPlayButton = document.getElementById('howToPlayButton');
        const openSettingsViewButton = document.getElementById('openSettingsViewButton');
        const playerSettingsButton = document.getElementById('playerSettingsButton');
        const ruleSettingsButton = document.getElementById('ruleSettingsButton');
        const confirmSettingsButton = document.getElementById('confirmSettingsButton');

        const modalTotalParticipants = document.getElementById('modalTotalParticipants');
        const rosterList = document.getElementById('rosterList');
        const addCpuButton = document.getElementById('addCpuButton');
        const removeCpuButton = document.getElementById('removeCpuButton');
        const cancelPlayerModal = document.getElementById('cancelPlayerModal');
        const savePlayerModal = document.getElementById('savePlayerModal');

        const closeRuleModal = document.getElementById('closeRuleModal');
        const cancelRuleModal = document.getElementById('cancelRuleModal');
        const saveRuleModal = document.getElementById('saveRuleModal');

        const closeHowToPlayModal = document.getElementById('closeHowToPlayModal');
        const okHowToPlayModal = document.getElementById('okHowToPlayModal');
        const btnCloseRules = document.getElementById('btnCloseRules');
        const btnCloseRulesFooter = document.getElementById('btnCloseRulesFooter');
        const confirmDiscardButton = document.getElementById('confirmDiscardButton');
        const cancelDiscardButton = document.getElementById('cancelDiscardButton');
        const btnMenuRules = document.getElementById('btnMenuRules');
        const btnMenuHowToPlay = document.getElementById('btnMenuHowToPlay');
        const btnMenuQuit = document.getElementById('btnMenuQuit');
        const confirmQuitGameButton = document.getElementById('confirmQuitGameButton');
        const cancelQuitGameButton = document.getElementById('cancelQuitGameButton');

        const rankingList = document.getElementById('rankingList');
        const confettiLayer = document.getElementById('confettiLayer');
        const playAgainButton = document.getElementById('playAgainButton');
        const returnTitleButton = document.getElementById('returnTitleButton');

        let boardView = 'title';
        let draftCpuLevels = [];
        let pendingDiscardAction = null;
        let finishTimers = [];
        let lastFinishOpts = null;

        // Multiplayer tracking
        let activeMatchId = null;
        let finishedMatchId = null;
        let appliedMaxSeq = 0;

        function clearFinishTimers() {
            finishTimers.forEach((id) => window.clearTimeout(id));
            finishTimers = [];
        }

        function getTotalParticipants(humanList, cpuList) {
            return humanList.length + cpuList.length;
        }

        function buildMemberSummary(humanList, cpuList) {
            return humanList.concat(cpuList.map((lv, idx) => cpuLabelFormatter(lv, idx))).join('・');
        }

        function extractRulesObject() {
            const rules = {};
            if (config.initialRules && typeof config.initialRules === 'object') {
                Object.keys(config.initialRules).forEach((k) => {
                    rules[k] = boardConfig[k];
                });
            }
            ruleFields.forEach((field) => {
                rules[field.key] = boardConfig[field.key];
            });
            return rules;
        }

        function buildSyncConfigPayload(viewOverride) {
            return {
                registeredPlayers: boardConfig.registeredPlayers.slice(),
                cpuLevels: boardConfig.cpuLevels.slice(),
                rules: extractRulesObject(),
                boardView: viewOverride || boardView
            };
        }

        function pushMultiConfig(toastMessage, viewOverride) {
            if (!Portal.Multi.isActive() || !Portal.Multi.isHost()) return;
            Portal.Multi.send('update_game_config', {
                gameId: config.gameId,
                config: buildSyncConfigPayload(viewOverride),
                toast: toastMessage
            });
        }

        function syncMultiPermissionsUI() {
            const isMulti = Portal.Multi.isActive();
            const isHost = !isMulti || Portal.Multi.isHost();
            const isGuest = isMulti && !isHost;

            if (boardBackButton) boardBackButton.hidden = isGuest;
            if (startGameButton) startGameButton.hidden = isGuest;
            if (openSettingsViewButton) openSettingsViewButton.hidden = isGuest;
            if (playerSettingsButton) playerSettingsButton.hidden = isGuest;
            if (ruleSettingsButton) ruleSettingsButton.hidden = isGuest;
            if (confirmSettingsButton) confirmSettingsButton.hidden = isGuest;
            if (playAgainButton) playAgainButton.hidden = isGuest;
            if (returnTitleButton) returnTitleButton.hidden = isGuest;
            if (btnMenuQuit) btnMenuQuit.hidden = isGuest;

            if (titleMultiWaitBanner) titleMultiWaitBanner.hidden = !isGuest;
            if (settingsMultiWaitBanner) settingsMultiWaitBanner.hidden = !isGuest;
            if (endMultiWaitBanner) endMultiWaitBanner.hidden = !isGuest;
        }

        function syncTitleParticipantDisplay() {
            const total = getTotalParticipants(boardConfig.registeredPlayers, boardConfig.cpuLevels);
            const breakdown = buildMemberSummary(boardConfig.registeredPlayers, boardConfig.cpuLevels);
            titleParticipantCount.textContent = `参加人数: ${total}人（${breakdown}）`;
        }

        function switchBoardView(nextView) {
            boardView = nextView;
            boardTitleView.classList.toggle('is-active', nextView === 'title');
            boardSettingsView.classList.toggle('is-active', nextView === 'settings');
        }

        function openDiscardConfirm(onDiscard) {
            pendingDiscardAction = onDiscard;
            discardConfirmModal.classList.add('is-open');
        }

        function closeDiscardConfirm() {
            discardConfirmModal.classList.remove('is-open');
            pendingDiscardAction = null;
        }

        confirmDiscardButton.addEventListener('click', () => {
            const action = pendingDiscardAction;
            closeDiscardConfirm();
            if (typeof action === 'function') action();
            Portal.showToast('変更内容を破棄しました。');
        });
        cancelDiscardButton.addEventListener('click', closeDiscardConfirm);

        boardBackButton.addEventListener('click', () => {
            if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
            if (boardView === 'settings') {
                switchBoardView('title');
                pushMultiConfig(undefined, 'title');
            } else {
                if (typeof config.onBeforeReturnToLobby === 'function') config.onBeforeReturnToLobby();
                if (Portal.Multi.isActive()) {
                    Portal.Multi.send('back_to_game_select', { toast: config.returnToLobbyToast || 'ゲーム選択画面へ戻りました。' });
                } else {
                    Portal.returnToLobby();
                }
            }
        });

        openSettingsViewButton.addEventListener('click', () => {
            if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
            switchBoardView('settings');
            pushMultiConfig(undefined, 'settings');
        });

        confirmSettingsButton.addEventListener('click', () => {
            if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
            syncTitleParticipantDisplay();
            switchBoardView('title');
            const msg = typeof config.confirmSettingsToast === 'function'
                ? config.confirmSettingsToast(boardConfig)
                : `設定を保存しました（参加人数: ${getTotalParticipants(boardConfig.registeredPlayers, boardConfig.cpuLevels)}人）。`;
            if (Portal.Multi.isActive()) {
                pushMultiConfig(msg, 'title');
            } else {
                Portal.showToast(msg);
            }
        });

        function syncCpuButtons() {
            const total = getTotalParticipants(boardConfig.registeredPlayers, draftCpuLevels);
            const minCpus = (enforceCpuWhenSingle && boardConfig.registeredPlayers.length === 1) ? 1 : 0;
            addCpuButton.disabled = total >= maxPlayers;
            removeCpuButton.disabled = draftCpuLevels.length <= minCpus;
        }

        function renderRosterAndControls() {
            modalTotalParticipants.textContent = `合計: ${getTotalParticipants(boardConfig.registeredPlayers, draftCpuLevels)}人`;
            rosterList.innerHTML = '';

            const summaryRow = document.createElement('div');
            summaryRow.className = 'roster-row';
            summaryRow.innerHTML = `
                <span class="roster-name">定員</span>
                <span class="roster-center-note">${Portal.escapeHtml(capacityNote)}</span>
                <span class="roster-role-tag">${Portal.escapeHtml(capacityTag)}</span>
            `;
            rosterList.appendChild(summaryRow);

            boardConfig.registeredPlayers.forEach((playerName) => {
                const row = document.createElement('div');
                row.className = 'roster-row';
                row.innerHTML = `<span class="roster-name"></span><span class="roster-role-tag">プレイヤー</span>`;
                row.querySelector('.roster-name').textContent = playerName;
                rosterList.appendChild(row);
            });

            draftCpuLevels.forEach((level, idx) => {
                const row = document.createElement('div');
                row.className = 'roster-row';

                const nameEl = document.createElement('span');
                nameEl.className = 'roster-name';
                nameEl.textContent = `CPU${idx + 1}`;

                const controlWrap = document.createElement('div');
                controlWrap.className = 'roster-cpu-control';

                const select = document.createElement('select');
                select.className = 'start-form-select';
                select.setAttribute('aria-label', `CPU${idx + 1}の強さ`);
                for (let lv = 1; lv <= 5; lv++) {
                    const opt = document.createElement('option');
                    opt.value = String(lv);
                    opt.textContent = `Lv.${lv}`;
                    if (lv === level) opt.selected = true;
                    select.appendChild(opt);
                }
                select.addEventListener('change', (e) => {
                    draftCpuLevels[idx] = Number(e.target.value);
                });

                controlWrap.appendChild(select);
                row.appendChild(nameEl);
                row.appendChild(controlWrap);
                rosterList.appendChild(row);
            });

            syncCpuButtons();
        }

        function hasPlayerModalUnsavedChanges() {
            if (draftCpuLevels.length !== boardConfig.cpuLevels.length) return true;
            return draftCpuLevels.some((lv, idx) => lv !== boardConfig.cpuLevels[idx]);
        }

        function openPlayerModal() {
            if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
            draftCpuLevels = boardConfig.cpuLevels.slice();
            renderRosterAndControls();
            playerModal.classList.add('is-open');
        }

        function closePlayerModal() {
            playerModal.classList.remove('is-open');
        }

        function attemptClosePlayerModal() {
            if (hasPlayerModalUnsavedChanges()) openDiscardConfirm(closePlayerModal);
            else closePlayerModal();
        }

        playerSettingsButton.addEventListener('click', openPlayerModal);
        addCpuButton.addEventListener('click', () => {
            if (getTotalParticipants(boardConfig.registeredPlayers, draftCpuLevels) < maxPlayers) {
                draftCpuLevels.push(defaultCpuLevel);
                renderRosterAndControls();
            }
        });
        removeCpuButton.addEventListener('click', () => {
            const minCpus = (enforceCpuWhenSingle && boardConfig.registeredPlayers.length === 1) ? 1 : 0;
            if (draftCpuLevels.length > minCpus) {
                draftCpuLevels.pop();
                renderRosterAndControls();
            }
        });
        cancelPlayerModal.addEventListener('click', attemptClosePlayerModal);
        savePlayerModal.addEventListener('click', () => {
            if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
            boardConfig.cpuLevels = draftCpuLevels.slice();
            syncTitleParticipantDisplay();
            if (typeof pCfg.onRosterSave === 'function') {
                pCfg.onRosterSave(boardConfig.registeredPlayers, boardConfig.cpuLevels);
            }
            closePlayerModal();
            if (Portal.Multi.isActive()) {
                pushMultiConfig('プレイヤー設定を更新しました。');
            } else {
                Portal.showToast('プレイヤー設定を更新しました。');
            }
        });
        playerModal.addEventListener('click', (e) => {
            if (e.target === playerModal) attemptClosePlayerModal();
        });

        function openRuleModal() {
            if (!ruleModal) return;
            if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
            ruleFields.forEach((field) => {
                const el = document.getElementById(field.id);
                if (el) el.value = serializeRuleValue(boardConfig[field.key], field.valueType);
            });
            ruleModal.classList.add('is-open');
        }

        function closeRuleModalFn() {
            if (ruleModal) ruleModal.classList.remove('is-open');
        }

        function hasRuleModalUnsavedChanges() {
            return ruleFields.some((field) => {
                const el = document.getElementById(field.id);
                if (!el) return false;
                return el.value !== serializeRuleValue(boardConfig[field.key], field.valueType);
            });
        }

        function attemptCloseRuleModal() {
            if (hasRuleModalUnsavedChanges()) openDiscardConfirm(closeRuleModalFn);
            else closeRuleModalFn();
        }

        if (ruleSettingsButton && ruleModal) {
            ruleSettingsButton.addEventListener('click', openRuleModal);
            closeRuleModal?.addEventListener('click', attemptCloseRuleModal);
            cancelRuleModal?.addEventListener('click', attemptCloseRuleModal);
            saveRuleModal?.addEventListener('click', () => {
                if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
                ruleFields.forEach((field) => {
                    const el = document.getElementById(field.id);
                    if (el) boardConfig[field.key] = coerceRuleValue(el.value, field.valueType);
                });
                closeRuleModalFn();
                const msg = typeof config.ruleSaveToast === 'function'
                    ? config.ruleSaveToast(boardConfig)
                    : 'ルール設定を更新しました。';
                if (Portal.Multi.isActive()) {
                    pushMultiConfig(msg);
                } else {
                    Portal.showToast(msg);
                }
            });
            ruleModal.addEventListener('click', (e) => {
                if (e.target === ruleModal) attemptCloseRuleModal();
            });
        }

        function openHowToPlayModal() {
            howToPlayModal.classList.add('is-open');
        }

        function closeHowToPlayModalFn() {
            howToPlayModal.classList.remove('is-open');
        }

        howToPlayButton.addEventListener('click', openHowToPlayModal);
        closeHowToPlayModal.addEventListener('click', closeHowToPlayModalFn);
        okHowToPlayModal.addEventListener('click', closeHowToPlayModalFn);
        howToPlayModal.addEventListener('click', (e) => {
            if (e.target === howToPlayModal) closeHowToPlayModalFn();
        });

        function openRulesModal() {
            if (rulesModal) rulesModal.classList.add('is-open');
        }

        function closeRulesModal() {
            if (rulesModal) rulesModal.classList.remove('is-open');
        }

        if (rulesModal) {
            btnCloseRules?.addEventListener('click', closeRulesModal);
            btnCloseRulesFooter?.addEventListener('click', closeRulesModal);
            rulesModal.addEventListener('click', (e) => {
                if (e.target === rulesModal) closeRulesModal();
            });
        }

        function closeHamburger() {
            if (!hamburgerMenu) return;
            hamburgerMenu.classList.remove('is-open');
            if (hamburgerButton) hamburgerButton.setAttribute('aria-expanded', 'false');
        }

        function toggleHamburger() {
            if (!hamburgerMenu) return;
            syncMultiPermissionsUI();
            const willOpen = !hamburgerMenu.classList.contains('is-open');
            hamburgerMenu.classList.toggle('is-open', willOpen);
            if (hamburgerButton) hamburgerButton.setAttribute('aria-expanded', willOpen ? 'true' : 'false');
        }

        if (hamburgerButton && hamburgerMenu) {
            hamburgerButton.addEventListener('click', (e) => {
                e.stopPropagation();
                toggleHamburger();
            });
            document.addEventListener('click', (e) => {
                if (!hamburgerMenu.classList.contains('is-open')) return;
                if (hamburgerMenu.contains(e.target) || hamburgerButton.contains(e.target)) return;
                closeHamburger();
            });
        }

        if (btnMenuRules) {
            btnMenuRules.addEventListener('click', () => {
                closeHamburger();
                openRulesModal();
            });
        }
        if (btnMenuHowToPlay) {
            btnMenuHowToPlay.addEventListener('click', () => {
                closeHamburger();
                openHowToPlayModal();
            });
        }
        if (btnMenuQuit && quitGameConfirmModal) {
            btnMenuQuit.addEventListener('click', () => {
                if (Portal.Multi.isActive() && !Portal.Multi.isHost()) return;
                closeHamburger();
                quitGameConfirmModal.classList.add('is-open');
            });
        }

        function openStartScreen() {
            clearFinishTimers();
            closeHamburger();
            closeRulesModal();
            closeHowToPlayModalFn();
            quitGameConfirmModal?.classList.remove('is-open');
            Portal.runBlackFadeTransition(() => {
                Portal.notifyGameplayActive(false);
                if (typeof config.onQuitGame === 'function') config.onQuitGame();
                if (gameplayShell) gameplayShell.classList.remove('is-active');
                endScreenShell.classList.remove('is-open');
                if (confettiLayer) confettiLayer.innerHTML = '';
                startScreenShell.classList.add('is-open');
                switchBoardView('title');
                syncTitleParticipantDisplay();
                syncMultiPermissionsUI();
                if (typeof config.onAfterReturnToTitle === 'function') config.onAfterReturnToTitle();
            });
        }

        if (quitGameConfirmModal) {
            cancelQuitGameButton?.addEventListener('click', () => {
                quitGameConfirmModal.classList.remove('is-open');
            });
            confirmQuitGameButton?.addEventListener('click', () => {
                quitGameConfirmModal.classList.remove('is-open');
                if (Portal.Multi.isActive()) {
                    if (!Portal.Multi.isHost()) return;
                    const target = config.quitMode === 'title' ? 'gameLobby' : 'gameSelect';
                    Portal.Multi.send('quit_game', {
                        target,
                        toast: config.quitToast || 'ゲームを終了し、試合データを破棄しました。'
                    });
                    return;
                }
                clearFinishTimers();
                Portal.notifyGameplayActive(false);
                if (typeof config.onConfirmQuit === 'function') {
                    config.onConfirmQuit();
                    return;
                }
                if (config.quitMode === 'title') {
                    openStartScreen();
                    return;
                }
                if (typeof config.onQuitGame === 'function') config.onQuitGame();
                Portal.returnToLobby({ toast: config.quitToast || 'ゲームを終了し、試合データを破棄しました。' });
            });
        }

        startGameButton.addEventListener('click', () => {
            if (Portal.Multi.isActive()) {
                if (!Portal.Multi.isHost()) return;
                if (typeof config.isStartBlocked === 'function' && config.isStartBlocked()) return;
                Portal.Multi.send('start_game', {
                    gameId: config.gameId,
                    config: buildSyncConfigPayload('title')
                });
                return;
            }
            if (typeof config.isStartBlocked === 'function' && config.isStartBlocked()) return;
            clearFinishTimers();
            closeHamburger();
            Portal.runBlackFadeTransition(() => {
                startScreenShell.classList.remove('is-open');
                endScreenShell.classList.remove('is-open');
                if (gameplayShell) gameplayShell.classList.add('is-active');
                Portal.notifyGameplayActive(true);
                if (typeof config.onStartGame === 'function') config.onStartGame(boardConfig, { isMulti: false, match: null });
            });
        });

        function openEndScreen(scores, opts = {}) {
            clearFinishTimers();
            closeHamburger();
            closeRulesModal();
            closeHowToPlayModalFn();
            quitGameConfirmModal?.classList.remove('is-open');
            Portal.notifyGameplayActive(false);
            if (typeof config.onOpenEndScreen === 'function') config.onOpenEndScreen();
            if (gameplayShell) gameplayShell.classList.remove('is-active');
            startScreenShell.classList.remove('is-open');
            if (confettiLayer) confettiLayer.innerHTML = '';
            const normalizedScores = (Array.isArray(scores) ? scores : []).map((s) => ({
                name: s.name,
                points: Number(s.points) || 0,
                unit: s.unit || scoreUnit
            }));
            Portal.renderRanking(rankingList, confettiLayer, normalizedScores, {
                lowestScoreWins: typeof opts.lowestScoreWins === 'boolean' ? opts.lowestScoreWins : lowestScoreWins
            });
            syncMultiPermissionsUI();
            endScreenShell.classList.add('is-open');
        }

        function showFinishSequence(opts) {
            clearFinishTimers();
            lastFinishOpts = opts || {};

            if (Portal.Multi.isActive() && !opts._fromServer) {
                const currentMatch = Portal.Multi.getMatch();
                if (currentMatch) {
                    finishedMatchId = currentMatch.matchId;
                    Portal.Multi.finishMatch({
                        matchId: currentMatch.matchId,
                        scores: (opts.scores || []).map((s) => ({
                            name: s.name,
                            points: Number(s.points) || 0,
                            unit: s.unit || scoreUnit
                        })),
                        lowestScoreWins: typeof opts.lowestScoreWins === 'boolean' ? opts.lowestScoreWins : lowestScoreWins,
                        winnerMessage: opts.winnerMessage
                    });
                }
            }

            const delayMs = opts.delayMs ?? 0;
            const endNoticeDurationMs = opts.endNoticeDurationMs ?? 1000;
            const winnerDurationMs = opts.winnerDurationMs ?? 1650;
            const endNoticeOverlay = opts.endNoticeOverlayId ? document.getElementById(opts.endNoticeOverlayId) : null;
            const endNoticeBox = opts.endNoticeBoxId ? document.getElementById(opts.endNoticeBoxId) : null;
            const winnerOverlay = opts.winnerOverlayId ? document.getElementById(opts.winnerOverlayId) : null;
            const winnerBox = opts.winnerBoxId ? document.getElementById(opts.winnerBoxId) : null;
            const winnerText = opts.winnerTextId ? document.getElementById(opts.winnerTextId) : null;

            const isStillActive = () => {
                if (typeof opts.isCancelled === 'function' && opts.isCancelled()) return false;
                if (gameplayShell && !gameplayShell.classList.contains('is-active')) return false;
                return true;
            };

            const runNotice = () => {
                if (!isStillActive()) return;
                if (typeof opts.onBeforeNotice === 'function') opts.onBeforeNotice();
                if (endNoticeOverlay && endNoticeBox) {
                    endNoticeOverlay.classList.remove('hidden');
                    endNoticeBox.classList.remove('animate-game-end');
                    void endNoticeBox.offsetWidth;
                    endNoticeBox.classList.add('animate-game-end');
                }
                const t2 = window.setTimeout(() => {
                    if (!isStillActive()) return;
                    if (endNoticeOverlay && endNoticeBox) {
                        endNoticeOverlay.classList.add('hidden');
                        endNoticeBox.classList.remove('animate-game-end');
                    }
                    if (typeof opts.onBeforeWinner === 'function') opts.onBeforeWinner();
                    if (winnerOverlay && winnerBox) {
                        if (winnerText && opts.winnerMessage !== undefined) {
                            winnerText.textContent = opts.winnerMessage;
                        }
                        winnerOverlay.classList.remove('hidden');
                        winnerBox.classList.remove('animate-winner-banner');
                        void winnerBox.offsetWidth;
                        winnerBox.classList.add('animate-winner-banner');
                    }
                    const t3 = window.setTimeout(() => {
                        if (!isStillActive()) return;
                        if (typeof opts.onBeforeFade === 'function') opts.onBeforeFade();
                        Portal.runBlackFadeTransition(() => {
                            if (winnerOverlay && winnerBox) {
                                winnerOverlay.classList.add('hidden');
                                winnerBox.classList.remove('animate-winner-banner');
                            }
                            openEndScreen(opts.scores || [], { lowestScoreWins: opts.lowestScoreWins });
                        });
                    }, winnerDurationMs);
                    finishTimers.push(t3);
                }, endNoticeDurationMs);
                finishTimers.push(t2);
            };

            if (delayMs > 0) {
                const t1 = window.setTimeout(runNotice, delayMs);
                finishTimers.push(t1);
            } else {
                runNotice();
            }
        }

        playAgainButton.addEventListener('click', () => {
            if (!endScreenShell.classList.contains('is-open')) return;
            if (Portal.Multi.isActive()) {
                if (!Portal.Multi.isHost()) return;
                Portal.Multi.send('play_again', {
                    gameId: config.gameId,
                    config: buildSyncConfigPayload('title')
                });
                return;
            }
            clearFinishTimers();
            if (typeof config.onPlayAgain === 'function') {
                Portal.runBlackFadeTransition(() => {
                    endScreenShell.classList.remove('is-open');
                    if (confettiLayer) confettiLayer.innerHTML = '';
                    startScreenShell.classList.remove('is-open');
                    if (gameplayShell) gameplayShell.classList.add('is-active');
                    Portal.notifyGameplayActive(true);
                    config.onPlayAgain(boardConfig, { isMulti: false, match: null });
                });
                return;
            }
            Portal.runBlackFadeTransition(() => {
                endScreenShell.classList.remove('is-open');
                if (confettiLayer) confettiLayer.innerHTML = '';
                startScreenShell.classList.remove('is-open');
                if (gameplayShell) gameplayShell.classList.add('is-active');
                Portal.notifyGameplayActive(true);
                if (typeof config.onStartGame === 'function') config.onStartGame(boardConfig, { isMulti: false, match: null });
            });
        });

        returnTitleButton.addEventListener('click', () => {
            if (!endScreenShell.classList.contains('is-open')) return;
            if (Portal.Multi.isActive()) {
                if (!Portal.Multi.isHost()) return;
                clearFinishTimers();
                if (confettiLayer) confettiLayer.innerHTML = '';
                Portal.notifyGameplayActive(false);
                if (typeof config.onQuitGame === 'function') config.onQuitGame();
                Portal.Multi.send('back_to_game_select', { toast: config.returnToLobbyToast || 'ゲーム選択画面へ戻りました。' });
                return;
            }
            clearFinishTimers();
            if (confettiLayer) confettiLayer.innerHTML = '';
            Portal.notifyGameplayActive(false);
            if (typeof config.onQuitGame === 'function') config.onQuitGame();
            if (typeof config.onReturnToOtherGames === 'function') {
                config.onReturnToOtherGames();
            } else {
                Portal.returnToLobby({ toast: config.returnToLobbyToast || 'ゲーム選択画面へ戻りました。' });
            }
        });

        document.addEventListener('keydown', (e) => {
            if (e.key !== 'Escape') return;
            if (discardConfirmModal.classList.contains('is-open')) { closeDiscardConfirm(); return; }
            if (quitGameConfirmModal?.classList.contains('is-open')) { quitGameConfirmModal.classList.remove('is-open'); return; }
            if (rulesModal?.classList.contains('is-open')) { closeRulesModal(); return; }
            if (hamburgerMenu?.classList.contains('is-open')) { closeHamburger(); return; }
            if (playerModal.classList.contains('is-open')) { attemptClosePlayerModal(); return; }
            if (ruleModal?.classList.contains('is-open')) { attemptCloseRuleModal(); return; }
            if (howToPlayModal.classList.contains('is-open')) { closeHowToPlayModalFn(); return; }
            if (typeof config.onEscape === 'function') config.onEscape();
        });

        function applyRemoteGameConfig(remoteCfg) {
            if (!remoteCfg || typeof remoteCfg !== 'object') return;
            if (Array.isArray(remoteCfg.registeredPlayers) && remoteCfg.registeredPlayers.length) {
                boardConfig.registeredPlayers = remoteCfg.registeredPlayers.slice();
            }
            if (Array.isArray(remoteCfg.cpuLevels)) {
                boardConfig.cpuLevels = remoteCfg.cpuLevels.slice();
            }
            if (remoteCfg.rules && typeof remoteCfg.rules === 'object') {
                Object.entries(remoteCfg.rules).forEach(([k, v]) => {
                    boardConfig[k] = v;
                });
            }
            syncTitleParticipantDisplay();
            if (typeof pCfg.onRosterSave === 'function') {
                pCfg.onRosterSave(boardConfig.registeredPlayers, boardConfig.cpuLevels);
            }
            if (remoteCfg.boardView === 'settings' || remoteCfg.boardView === 'title') {
                switchBoardView(remoteCfg.boardView);
            }
        }

        Portal.Multi.on('state', ({ room, eventKind, resumed }) => {
            if (!room || !room.roomId) return;
            syncMultiPermissionsUI();

            if (room.activeGameId === config.gameId && room.gameConfig) {
                applyRemoteGameConfig(room.gameConfig);
            }

            if (typeof config.multiplayer?.onRoomState === 'function') {
                config.multiplayer.onRoomState(room, { eventKind, resumed });
            }

            if (eventKind === 'match_quit' || (room.status === 'gameLobby' && activeMatchId)) {
                activeMatchId = null;
                finishedMatchId = null;
                appliedMaxSeq = 0;
                openStartScreen();
                return;
            }

            if (room.status === 'playing' && room.match && room.match.gameId === config.gameId) {
                const match = room.match;
                if (activeMatchId !== match.matchId) {
                    activeMatchId = match.matchId;
                    finishedMatchId = null;
                    lastFinishOpts = null;
                    const hasPriorProgress = Boolean(match.snapshot) || (Array.isArray(match.actions) && match.actions.length > 0);

                    if (hasPriorProgress && typeof config.multiplayer?.applySnapshot === 'function') {
                        clearFinishTimers();
                        closeHamburger();
                        startScreenShell.classList.remove('is-open');
                        endScreenShell.classList.remove('is-open');
                        if (gameplayShell) gameplayShell.classList.add('is-active');
                        Portal.notifyGameplayActive(true);
                        appliedMaxSeq = match.snapshot ? Number(match.snapshot.seq) || 0 : 0;
                        config.multiplayer.applySnapshot(match, boardConfig);
                        if (Array.isArray(match.actions)) {
                            match.actions.forEach((act) => {
                                if (act && typeof act.seq === 'number' && act.seq > appliedMaxSeq) {
                                    appliedMaxSeq = act.seq;
                                    config.multiplayer?.onAction?.(act, { isReplay: true, match, boardConfig });
                                }
                            });
                        }
                    } else {
                        appliedMaxSeq = 0;
                        const runLaunch = () => {
                            startScreenShell.classList.remove('is-open');
                            endScreenShell.classList.remove('is-open');
                            if (gameplayShell) gameplayShell.classList.add('is-active');
                            Portal.notifyGameplayActive(true);
                            if (eventKind === 'match_restarted' && typeof config.onPlayAgain === 'function') {
                                config.onPlayAgain(boardConfig, { isMulti: true, match });
                            } else if (typeof config.onStartGame === 'function') {
                                config.onStartGame(boardConfig, { isMulti: true, match });
                            }
                        };
                        clearFinishTimers();
                        closeHamburger();
                        if (resumed) runLaunch();
                        else Portal.runBlackFadeTransition(runLaunch);
                    }
                }
                return;
            }

            if (room.status === 'result' && room.activeGameId === config.gameId && room.endScores) {
                const matchKey = room.match?.matchId || 'result';
                if (finishedMatchId !== matchKey) {
                    finishedMatchId = matchKey;
                    const scores = Array.isArray(room.endScores.scores) ? room.endScores.scores : [];
                    if (resumed || !gameplayShell?.classList.contains('is-active')) {
                        openEndScreen(scores, { lowestScoreWins: room.endScores.lowestScoreWins });
                    } else if (config.multiplayer?.finishOverlayIds) {
                        showFinishSequence({
                            ...config.multiplayer.finishOverlayIds,
                            _fromServer: true,
                            winnerMessage: room.endScores.winnerMessage || lastFinishOpts?.winnerMessage || '',
                            lowestScoreWins: room.endScores.lowestScoreWins,
                            scores
                        });
                    } else if (typeof config.multiplayer?.onMatchFinished === 'function') {
                        config.multiplayer.onMatchFinished(scores, room.endScores, { resumed });
                    } else {
                        openEndScreen(scores, { lowestScoreWins: room.endScores.lowestScoreWins });
                    }
                }
            }
        });

        Portal.Multi.on('action', (data) => {
            const match = Portal.Multi.getMatch();
            if (!match || data.matchId !== match.matchId) return;
            const act = data.action;
            if (!act || typeof act.seq !== 'number') return;
            if (act.seq <= appliedMaxSeq) return;
            appliedMaxSeq = act.seq;
            if (typeof config.multiplayer?.onAction === 'function') {
                config.multiplayer.onAction(act, {
                    isReplay: false,
                    match,
                    activeTurnSeat: data.activeTurnSeat,
                    boardConfig
                });
            }
        });

        Portal.Multi.on('turn_synced', () => {
            syncMultiPermissionsUI();
        });

        syncTitleParticipantDisplay();
        syncMultiPermissionsUI();
        Portal.Multi.requestState();

        return {
            getConfig: () => boardConfig,
            openStartScreen,
            openEndScreen,
            showFinishSequence,
            clearFinishTimers,
            toggleHamburger,
            closeHamburger,
            openHowToPlayModal,
            openRulesModal,
            openRuleModal,
            openPlayerModal,
            syncTitleParticipantDisplay,
            switchBoardView,
            isMulti: () => Portal.Multi.isActive(),
            isHost: () => !Portal.Multi.isActive() || Portal.Multi.isHost(),
            getMySeat: () => Portal.Multi.getMySeat(),
            canActSeat: (seat) => Portal.Multi.canAct(seat),
            shouldRunCpu: (seat) => Portal.Multi.shouldHostRunCpu(seat),
            sendAction: (actionType, payload, opts = {}) => Portal.Multi.sendAction({
                gameId: config.gameId,
                actionType,
                payload,
                isCpuAction: Boolean(opts.isCpuAction),
                nextActiveTurnSeat: opts.nextActiveTurnSeat
            }),
            syncSnapshot: (snapshot, activeTurnSeat) => Portal.Multi.syncSnapshot(snapshot, activeTurnSeat),
            finishMatch: (scores, opts = {}) => Portal.Multi.finishMatch({
                scores,
                lowestScoreWins: typeof opts.lowestScoreWins === 'boolean' ? opts.lowestScoreWins : lowestScoreWins,
                winnerMessage: opts.winnerMessage
            })
        };
    }

    window.PortalGameShell = {
        mount
    };
})();
