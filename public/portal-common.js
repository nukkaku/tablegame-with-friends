(function () {
    'use strict';

    const BOARD_CARD_ICONS = [
        `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="8" y="8" width="48" height="48" rx="12" stroke="#e2e8f0" stroke-width="3" fill="rgba(226,232,240,0.08)"/><circle cx="21" cy="21" r="3.8" fill="#f8fafc"/><circle cx="43" cy="21" r="3.8" fill="#f8fafc"/><circle cx="32" cy="32" r="3.8" fill="#f8fafc"/><circle cx="21" cy="43" r="3.8" fill="#f8fafc"/><circle cx="43" cy="43" r="3.8" fill="#f8fafc"/></svg>`,
        `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="13" y="6" width="38" height="52" rx="6" stroke="#cbd5e1" stroke-width="2.8" fill="rgba(203,213,225,0.08)"/><path d="M32 17.5C24.5 26 18 30.8 18 37.2C18 41.5 21.3 44.2 25 44.2C27.8 44.2 30 42.8 31.2 40.8L28.5 48.8H35.5L32.8 40.8C34 42.8 36.2 44.2 39 44.2C42.7 44.2 46 41.5 46 37.2C46 30.8 39.5 26 32 17.5Z" fill="#e2e8f0"/></svg>`,
        `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="13" y="6" width="38" height="52" rx="6" stroke="#fda4af" stroke-width="2.8" fill="rgba(253,164,175,0.08)"/><path d="M32 46.5C32 46.5 18.5 37.4 18.5 27.6C18.5 23.4 21.8 20.5 25.6 20.5C28.4 20.5 30.8 22 32 24.3C33.2 22 35.6 20.5 38.4 20.5C42.2 20.5 45.5 23.4 45.5 27.6C45.5 37.4 32 46.5 32 46.5Z" fill="#fda4af"/></svg>`,
        `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="13" y="6" width="38" height="52" rx="6" stroke="#93c5fd" stroke-width="2.8" fill="rgba(147,197,253,0.08)"/><path d="M32 16.5L43.5 32L32 47.5L20.5 32L32 16.5Z" fill="#93c5fd"/></svg>`,
        `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="13" y="6" width="38" height="52" rx="6" stroke="#86efac" stroke-width="2.8" fill="rgba(134,239,172,0.08)"/><circle cx="32" cy="23.5" r="6.5" fill="#86efac"/><circle cx="23.5" cy="34.5" r="6.5" fill="#86efac"/><circle cx="40.5" cy="34.5" r="6.5" fill="#86efac"/><path d="M29.2 35H34.8L36.8 48H27.2L29.2 35Z" fill="#86efac"/></svg>`,
        `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg"><circle cx="32" cy="32" r="21" stroke="#fcd34d" stroke-width="2.9" fill="rgba(252,211,77,0.08)"/><circle cx="32" cy="32" r="12.5" stroke="#fcd34d" stroke-width="2.3" stroke-dasharray="5 5"/><circle cx="32" cy="32" r="4.2" fill="#fcd34d"/></svg>`
    ];

    const STREAM_VECTORS = [
        { dx: 1, dy: 0 }, { dx: -1, dy: 0 }, { dx: 0, dy: 1 }, { dx: 0, dy: -1 },
        { dx: 0.78, dy: 0.62 }, { dx: -0.78, dy: 0.62 }, { dx: 0.78, dy: -0.62 }, { dx: -0.78, dy: -0.62 }
    ];

    const GAME_CATALOG = [
        { id: 'blackjack', genre: 'trump', name: 'ブラックジャック', symbol: '♥', file: 'blackjack.html', minPlayers: 1, maxPlayers: 6, unit: '$' },
        { id: 'concentration', genre: 'trump', name: '神経衰弱', symbol: '♠', file: 'concentration.html', minPlayers: 2, maxPlayers: 4, unit: '組' },
        { id: 'pigstail', genre: 'trump', name: 'ぶたのしっぽ', symbol: '🐷', file: 'pigstail.html', minPlayers: 2, maxPlayers: 4, unit: '枚', lowestScoreWins: true },
        { id: 'reversi', genre: 'board', name: 'リバーシ', symbol: '●', file: 'reversi.html', minPlayers: 2, maxPlayers: 2, unit: '石' },
        { id: 'nip', genre: 'board', name: 'ニップ', symbol: '◈', file: 'nip.html', minPlayers: 2, maxPlayers: 2, unit: '石' },
        { id: 'checkers', genre: 'board', name: 'チェッカー', symbol: '♛', file: 'checkers.html', minPlayers: 2, maxPlayers: 2, unit: '駒' },
        { id: 'hasamishogi', genre: 'board', name: 'はさみ将棋', symbol: '歩', file: 'hasamishogi.html', minPlayers: 2, maxPlayers: 2, unit: '枚' },
        { id: 'yacht', genre: 'dice', name: 'ヨット', symbol: '🎲', file: 'yacht.html', minPlayers: 1, maxPlayers: 4, unit: '点', externalYacht: true },
        { id: 'shutbox', genre: 'dice', name: 'シャット・ザ・ロック', symbol: '🎲', file: 'shutbox.html', minPlayers: 1, maxPlayers: 4, unit: '点', lowestScoreWins: true },
        { id: 'dotsandboxes', genre: 'paper', name: 'ドットアンドボックス', symbol: '✎', file: 'dotsandboxes.html', minPlayers: 2, maxPlayers: 4, unit: '点' }
    ];

    const GENRE_LABELS = {
        trump: 'トランプゲーム',
        board: 'ボードゲーム',
        dice: 'ダイスゲーム',
        paper: 'ペーパーゲーム'
    };

    const isEmbedded = window.parent !== window;
    if (isEmbedded && document.documentElement) {
        document.documentElement.classList.add('is-embedded-frame');
    }

    let standaloneStream = null;
    let isGameplayActive = false;

    function randBetween(min, max) {
        return min + Math.random() * (max - min);
    }

    function escapeHtml(value) {
        return String(value == null ? '' : value)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    }

    function getGameById(id) {
        return GAME_CATALOG.find((game) => game.id === id) || null;
    }

    function getGamesByGenre(genre) {
        return GAME_CATALOG.filter((game) => game.genre === genre);
    }

    function initBackgroundStream(bgIconsLayer) {
        if (!bgIconsLayer) return null;
        const particles = [];
        let lastFrameTime = null;
        let rafId = null;
        let vw = window.innerWidth;
        let vh = window.innerHeight;
        let isPaused = false;
        let isDocHidden = typeof document !== 'undefined' ? Boolean(document.hidden) : false;

        function resetParticle(item, scatterInsideViewport) {
            const vec = STREAM_VECTORS[Math.floor(Math.random() * STREAM_VECTORS.length)];
            const size = Math.round(randBetween(56, 92));
            const speed = randBetween(26, 60);
            const opacity = randBetween(0.18, 0.32);
            const rotation = randBetween(0, 360);
            const rotationVel = randBetween(-20, 20);
            const wavePhase = randBetween(0, Math.PI * 2);
            const waveFreq = randBetween(1.1, 2.2);
            const waveAmp = randBetween(8, 16);
            const norm = Math.hypot(vec.dx, vec.dy) || 1;
            const dirX = vec.dx / norm;
            const dirY = vec.dy / norm;
            const vx = dirX * speed;
            const vy = dirY * speed;
            const pad = size + 48;

            let x = randBetween(-pad, vw + pad);
            let y = randBetween(-pad, vh + pad);
            if (vec.dx > 0.2) x = -pad;
            else if (vec.dx < -0.2) x = vw + pad;
            if (vec.dy > 0.2) y = -pad;
            else if (vec.dy < -0.2) y = vh + pad;

            if (scatterInsideViewport) {
                x = randBetween(-size * 0.4, vw + size * 0.4);
                y = randBetween(-size * 0.4, vh + size * 0.4);
            }

            item.size = size;
            item.x = x;
            item.y = y;
            item.vx = vx;
            item.vy = vy;
            item.perpNormX = -dirY;
            item.perpNormY = dirX;
            item.rotation = rotation;
            item.rotationVel = rotationVel;
            item.wavePhase = wavePhase;
            item.waveFreq = waveFreq;
            item.waveAmp = waveAmp;
            item.age = randBetween(0, 12);
            item.el.style.width = `${size}px`;
            item.el.style.height = `${size}px`;
            item.el.style.opacity = opacity.toFixed(3);
        }

        function renderParticle(item) {
            const offset = Math.sin(item.age * item.waveFreq + item.wavePhase) * item.waveAmp;
            const drawX = item.x + item.perpNormX * offset;
            const drawY = item.y + item.perpNormY * offset;
            item.el.style.transform = `translate3d(${drawX.toFixed(1)}px, ${drawY.toFixed(1)}px, 0) rotate(${item.rotation.toFixed(1)}deg)`;
        }

        function isOutside(item) {
            const bound = item.size + 120;
            return item.x < -bound || item.x > vw + bound || item.y < -bound || item.y > vh + bound;
        }

        function populate() {
            vw = window.innerWidth;
            vh = window.innerHeight;
            bgIconsLayer.innerHTML = '';
            particles.length = 0;
            const total = vw < 640 ? 14 : 20;
            for (let i = 0; i < total; i++) {
                const el = document.createElement('div');
                el.className = 'stream-icon';
                el.innerHTML = BOARD_CARD_ICONS[i % BOARD_CARD_ICONS.length];
                bgIconsLayer.appendChild(el);
                const item = { el };
                resetParticle(item, true);
                particles.push(item);
                renderParticle(item);
            }
        }

        function tickStream(now) {
            if (isPaused || isDocHidden) {
                rafId = null;
                return;
            }
            if (lastFrameTime === null) lastFrameTime = now;
            const dt = Math.min((now - lastFrameTime) / 1000, 0.05);
            lastFrameTime = now;
            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];
                p.age += dt;
                p.x += p.vx * dt;
                p.y += p.vy * dt;
                p.rotation += p.rotationVel * dt;
                if (isOutside(p)) resetParticle(p, false);
                renderParticle(p);
            }
            rafId = window.requestAnimationFrame(tickStream);
        }

        function syncRafState() {
            if (isPaused || isDocHidden) {
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
                lastFrameTime = null;
            } else if (rafId === null) {
                lastFrameTime = null;
                rafId = window.requestAnimationFrame(tickStream);
            }
        }

        function setPaused(paused) {
            const next = Boolean(paused);
            if (isPaused === next) return;
            isPaused = next;
            syncRafState();
        }

        function onVisibilityChange() {
            isDocHidden = Boolean(document.hidden);
            syncRafState();
        }

        function onResize() {
            populate();
        }

        populate();
        syncRafState();
        window.addEventListener('resize', onResize);
        if (typeof document !== 'undefined') {
            document.addEventListener('visibilitychange', onVisibilityChange);
        }

        return {
            populate,
            pause: () => setPaused(true),
            resume: () => setPaused(false),
            setPaused,
            stop: () => {
                isPaused = true;
                if (rafId !== null) {
                    window.cancelAnimationFrame(rafId);
                    rafId = null;
                }
                window.removeEventListener('resize', onResize);
                if (typeof document !== 'undefined') {
                    document.removeEventListener('visibilitychange', onVisibilityChange);
                }
            }
        };
    }

    function ensureStandaloneBackdrop() {
        if (document.body) {
            document.body.classList.toggle('is-embedded-frame', isEmbedded);
        }
        if (isEmbedded) return;
        if (document.getElementById('bgIconsLayer')) return;

        const grad = document.createElement('div');
        grad.className = 'bg-gradient-layer';
        grad.setAttribute('aria-hidden', 'true');

        const icons = document.createElement('div');
        icons.id = 'bgIconsLayer';
        icons.className = 'bg-icons-layer';
        icons.setAttribute('aria-hidden', 'true');

        const scrim = document.createElement('div');
        scrim.className = 'center-scrim';
        scrim.setAttribute('aria-hidden', 'true');

        document.body.insertBefore(scrim, document.body.firstChild);
        document.body.insertBefore(icons, scrim);
        document.body.insertBefore(grad, icons);
        standaloneStream = initBackgroundStream(icons);
        if (isGameplayActive && standaloneStream) {
            standaloneStream.setPaused(true);
        }
    }

    function notifyGameplayActive(active) {
        isGameplayActive = Boolean(active);
        if (standaloneStream) {
            standaloneStream.setPaused(isGameplayActive);
        }
        if (isEmbedded && window.parent) {
            window.parent.postMessage({
                type: 'portal:gameplay-state',
                active: isGameplayActive
            }, '*');
        }
    }

    function createFadeController() {
        let blackFadeTimer = null;
        let isBlackFading = false;

        function ensureBlackOverlay() {
            let el = document.getElementById('blackFadeOverlay');
            if (!el) {
                el = document.createElement('div');
                el.id = 'blackFadeOverlay';
                el.className = 'black-fade-overlay';
                el.setAttribute('aria-hidden', 'true');
                document.body.appendChild(el);
            }
            return el;
        }

        function runBlackFadeTransition(midCallback) {
            const overlay = ensureBlackOverlay();
            if (!overlay) {
                if (typeof midCallback === 'function') midCallback();
                return;
            }
            if (isBlackFading) return;
            isBlackFading = true;
            if (blackFadeTimer) {
                window.clearTimeout(blackFadeTimer);
                blackFadeTimer = null;
            }
            overlay.classList.add('is-active');

            blackFadeTimer = window.setTimeout(() => {
                try {
                    if (typeof midCallback === 'function') midCallback();
                } catch (err) {
                    console.error('画面遷移エラー:', err);
                }
                window.requestAnimationFrame(() => {
                    overlay.classList.remove('is-active');
                    blackFadeTimer = window.setTimeout(() => {
                        isBlackFading = false;
                        blackFadeTimer = null;
                    }, 360);
                });
            }, 340);
        }

        return { runBlackFadeTransition };
    }

    let localToastTimer = null;
    function showToast(message) {
        if (isEmbedded && window.parent) {
            window.parent.postMessage({ type: 'portal:toast', message }, '*');
            return;
        }
        let banner = document.getElementById('toastBanner');
        if (!banner) {
            banner = document.createElement('div');
            banner.id = 'toastBanner';
            banner.className = 'toast-banner';
            banner.setAttribute('role', 'status');
            banner.setAttribute('aria-live', 'polite');
            document.body.appendChild(banner);
        }
        banner.textContent = message;
        banner.classList.add('is-visible');
        if (localToastTimer) window.clearTimeout(localToastTimer);
        localToastTimer = window.setTimeout(() => {
            banner.classList.remove('is-visible');
        }, 3000);
    }

    let confettiCleanupTimer = null;
    let winnerConfettiTimer = null;

    function launchConfetti(confettiLayer) {
        if (!confettiLayer) return;
        if (confettiCleanupTimer) window.clearTimeout(confettiCleanupTimer);
        confettiLayer.innerHTML = '';
        const palette = ['#facc15', '#60a5fa', '#f472b6', '#34d399', '#c084fc', '#fb923c', '#f8fafc'];
        const vw = window.innerWidth;
        const pieceCount = vw < 640 ? 48 : 80;

        for (let i = 0; i < pieceCount; i++) {
            const piece = document.createElement('span');
            piece.className = 'confetti-piece';
            piece.style.left = `${randBetween(vw * 0.06, vw * 0.94).toFixed(1)}px`;
            piece.style.width = `${Math.round(randBetween(8, 13))}px`;
            piece.style.height = `${Math.round(randBetween(12, 20))}px`;
            piece.style.backgroundColor = palette[i % palette.length];
            piece.style.setProperty('--drift-x', `${randBetween(-120, 120).toFixed(1)}px`);
            piece.style.setProperty('--spin-rot', `${(Math.random() < 0.5 ? -1 : 1) * Math.round(randBetween(360, 820))}deg`);
            piece.style.setProperty('--fall-duration', `${randBetween(2.1, 3.4).toFixed(2)}s`);
            piece.style.setProperty('--fall-delay', `${randBetween(0, 0.38).toFixed(2)}s`);
            confettiLayer.appendChild(piece);
        }

        confettiCleanupTimer = window.setTimeout(() => {
            confettiLayer.innerHTML = '';
        }, 4200);
    }

    function renderRanking(rankingList, confettiLayer, playersList, options = {}) {
        if (!rankingList) return;
        const sorted = playersList.slice().sort((a, b) => (options.lowestScoreWins ? a.points - b.points : b.points - a.points));
        let currentRank = 1;
        const ranked = sorted.map((p, idx) => {
            if (idx > 0 && p.points !== sorted[idx - 1].points) currentRank = idx + 1;
            return { ...p, rank: currentRank, isWinner: currentRank === 1 };
        });

        rankingList.innerHTML = '';
        if (winnerConfettiTimer) {
            window.clearTimeout(winnerConfettiTimer);
            winnerConfettiTimer = null;
        }

        const nonWinnerIndices = [];
        const winnerIndices = [];
        ranked.forEach((entry, idx) => {
            if (entry.isWinner) winnerIndices.push(idx);
            else nonWinnerIndices.push(idx);
        });

        const lowerDescIndices = nonWinnerIndices.slice().sort((a, b) => b - a);
        const delayMap = new Map();
        const animClassMap = new Map();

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

        const winnerStartDelayMs = currentDelayMs + (lowerDescIndices.length > 0 ? 340 : 120);
        winnerIndices.forEach((cardIdx, wIdx) => {
            delayMap.set(cardIdx, winnerStartDelayMs + wIdx * 180);
            animClassMap.set(cardIdx, 'anim-winner-slow');
        });

        if (winnerIndices.length > 0) {
            const lastWinnerDelay = winnerStartDelayMs + (winnerIndices.length - 1) * 180;
            winnerConfettiTimer = window.setTimeout(() => launchConfetti(confettiLayer), lastWinnerDelay + 950);
        }

        ranked.forEach((entry, idx) => {
            const card = document.createElement('div');
            card.className = `rank-card${entry.isWinner ? ' is-winner' : ''} ${animClassMap.get(idx) || 'anim-bottom-fast'}`;
            card.style.setProperty('--anim-delay', `${delayMap.get(idx) || 0}ms`);

            const badgeTier = entry.rank <= 3 ? ` rank-badge--${entry.rank}` : '';
            const unitText = escapeHtml(entry.unit || '駒');
            const safeName = escapeHtml(entry.name);
            const scoreBoxHtml = unitText === '$'
                ? `<span class="score-unit">$</span><span class="score-value">${entry.points}</span>`
                : `<span class="score-value">${entry.points}</span><span class="score-unit">${unitText}</span>`;

            card.innerHTML = `
                <div class="rank-left">
                    <div class="rank-badge${badgeTier}">${entry.rank}位</div>
                    <span class="player-name">${safeName}</span>
                </div>
                <div class="score-box">
                    ${scoreBoxHtml}
                </div>
            `;
            rankingList.appendChild(card);
        });
    }

    function parsePortalParams() {
        const params = new URLSearchParams(window.location.search);
        let stored = null;
        try {
            stored = JSON.parse(sessionStorage.getItem('table-games:portal-state') || 'null');
        } catch (_) {}

        const rawMode = params.get('playMode') || stored?.playMode;
        const playMode = rawMode === 'multi' ? 'multi' : 'local';

        const countParam = Number(params.get('count') ?? stored?.playerCount);
        const playerCount = Number.isInteger(countParam) ? Math.min(4, Math.max(1, countParam)) : 1;

        const playerNames = Array.from({ length: 4 }, (_, index) => {
            const fromParam = params.get(`name${index + 1}`);
            if (fromParam && fromParam.trim()) return fromParam.trim();
            const fromStored = stored?.playerNames?.[index];
            if (fromStored && String(fromStored).trim()) return String(fromStored).trim();
            return `プレイヤー${index + 1}`;
        });

        const activeGenre = params.get('genre') || stored?.activeGenre || 'board';
        const step = params.get('step') || '';

        return {
            playMode,
            playerCount,
            playerNames,
            activeGenre: GENRE_LABELS[activeGenre] ? activeGenre : 'board',
            step,
            embedded: isEmbedded || params.get('embedded') === '1'
        };
    }

    function saveSessionState(state) {
        try {
            const current = JSON.parse(sessionStorage.getItem('table-games:portal-state') || '{}');
            const next = { ...current, ...state };
            sessionStorage.setItem('table-games:portal-state', JSON.stringify(next));
        } catch (_) {}
    }

    function buildPortalUrl(file, paramsObj = {}) {
        const url = new URL(file, window.location.href);
        Object.entries(paramsObj).forEach(([k, v]) => {
            if (v !== undefined && v !== null && v !== '') {
                url.searchParams.set(k, String(v));
            }
        });
        return url.href;
    }

    function navigatePortal(targetFile, options = {}) {
        notifyGameplayActive(false);
        const statePatch = options.state || {};
        saveSessionState(statePatch);
        if (isEmbedded && window.parent) {
            window.parent.postMessage({
                type: 'portal:navigate',
                target: targetFile,
                step: options.step || '',
                genre: options.genre || '',
                transition: options.transition || 'none',
                toast: options.toast || '',
                state: statePatch
            }, '*');
            return;
        }
        const ctx = parsePortalParams();
        const merged = { ...ctx, ...statePatch };
        const dest = buildPortalUrl(targetFile, {
            playMode: merged.playMode,
            count: merged.playerCount,
            name1: merged.playerNames[0],
            name2: merged.playerNames[1],
            name3: merged.playerNames[2],
            name4: merged.playerNames[3],
            genre: options.genre || merged.activeGenre,
            step: options.step || ''
        });
        if (options.transition === 'black') {
            window.runBlackFadeTransition(() => {
                window.location.href = dest;
            });
        } else {
            window.location.href = dest;
        }
    }

    function returnToLobby(options = {}) {
        notifyGameplayActive(false);
        if (isEmbedded && window.parent) {
            window.parent.postMessage({
                type: 'portal:return-to-lobby',
                toast: options.toast || ''
            }, '*');
            return;
        }
        navigatePortal('lobby.html', {
            step: 'gameSelect',
            transition: 'black'
        });
    }

    function createSeededRng(seed) {
        let a = (Number(seed) >>> 0) || 1;
        return function () {
            a = (a + 0x6d2b79f5) | 0;
            let t = Math.imul(a ^ (a >>> 15), 1 | a);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        };
    }

    function shuffleWithRng(list, rng = Math.random) {
        const copy = Array.isArray(list) ? list.slice() : [];
        for (let i = copy.length - 1; i > 0; i--) {
            const j = Math.floor(rng() * (i + 1));
            const tmp = copy[i];
            copy[i] = copy[j];
            copy[j] = tmp;
        }
        return copy;
    }

    function computeFirstIsP1(seed, selectedFirst) {
        if (selectedFirst === 'p2') return false;
        if (selectedFirst === 'rand') {
            const s = (Number(seed) >>> 0) || 1;
            const bit = ((s >>> 16) ^ s) & 1;
            return bit === 0;
        }
        return true;
    }

    const multiListeners = {
        state: new Set(),
        action: new Set(),
        turn_synced: new Set(),
        error: new Set(),
        closed: new Set(),
        left: new Set()
    };
    let currentMultiRoom = null;
    let currentMultiConnected = false;

    function emitMultiEvent(eventName, payload) {
        const set = multiListeners[eventName];
        if (!set) return;
        set.forEach((cb) => {
            try {
                cb(payload);
            } catch (err) {
                console.error('Multi event listener error:', err);
            }
        });
    }

    if (typeof window !== 'undefined') {
        window.addEventListener('message', (event) => {
            const data = event.data;
            if (!data || typeof data !== 'object') return;
            if (data.type === 'portal:multi-state') {
                currentMultiRoom = data.room || null;
                if (typeof data.connected === 'boolean') currentMultiConnected = data.connected;
                emitMultiEvent('state', {
                    room: currentMultiRoom,
                    connected: currentMultiConnected,
                    eventKind: data.eventKind || null,
                    resumed: Boolean(data.resumed)
                });
                return;
            }
            if (data.type === 'portal:multi-action') {
                if (currentMultiRoom && currentMultiRoom.match && data.matchId === currentMultiRoom.match.matchId) {
                    currentMultiRoom.match.seq = data.action?.seq ?? currentMultiRoom.match.seq;
                    if (typeof data.activeTurnSeat === 'number') {
                        currentMultiRoom.match.activeTurnSeat = data.activeTurnSeat;
                    }
                    if (!Array.isArray(currentMultiRoom.match.actions)) {
                        currentMultiRoom.match.actions = [];
                    }
                    currentMultiRoom.match.actions.push(data.action);
                }
                emitMultiEvent('action', data);
                return;
            }
            if (data.type === 'portal:multi-turn-synced') {
                if (currentMultiRoom && currentMultiRoom.match && data.matchId === currentMultiRoom.match.matchId) {
                    if (typeof data.seq === 'number') currentMultiRoom.match.seq = data.seq;
                    if (typeof data.activeTurnSeat === 'number') {
                        currentMultiRoom.match.activeTurnSeat = data.activeTurnSeat;
                    }
                }
                emitMultiEvent('turn_synced', data);
                return;
            }
            if (data.type === 'portal:multi-error') {
                emitMultiEvent('error', data);
                return;
            }
            if (data.type === 'portal:multi-closed') {
                currentMultiRoom = null;
                emitMultiEvent('closed', data);
                return;
            }
            if (data.type === 'portal:multi-left') {
                currentMultiRoom = null;
                emitMultiEvent('left', data);
            }
        });
    }

    const Multi = {
        createSeededRng,
        shuffleWithRng,
        computeFirstIsP1,
        isActive() {
            return Boolean(currentMultiRoom && currentMultiRoom.roomId);
        },
        isModeSelected() {
            return parsePortalParams().playMode === 'multi';
        },
        isConnected() {
            return currentMultiConnected;
        },
        getRoom() {
            return currentMultiRoom;
        },
        getMatch() {
            return currentMultiRoom?.match || null;
        },
        getMe() {
            return currentMultiRoom?.me || null;
        },
        getMySeat() {
            return currentMultiRoom?.me ? currentMultiRoom.me.seatIndex : -1;
        },
        isHost() {
            return Boolean(currentMultiRoom?.me?.isHost);
        },
        getHumanCount() {
            if (currentMultiRoom?.match?.config?.registeredPlayers) {
                return currentMultiRoom.match.config.registeredPlayers.length;
            }
            if (currentMultiRoom?.gameConfig?.registeredPlayers) {
                return currentMultiRoom.gameConfig.registeredPlayers.length;
            }
            return currentMultiRoom?.members?.length || 1;
        },
        getActiveTurnSeat() {
            return currentMultiRoom?.match?.activeTurnSeat ?? -1;
        },
        canAct(turnSeat) {
            if (!this.isActive()) return true;
            const mySeat = this.getMySeat();
            if (mySeat < 0) return false;
            const seatToCheck = typeof turnSeat === 'number' ? turnSeat : this.getActiveTurnSeat();
            return seatToCheck === mySeat;
        },
        shouldHostRunCpu(turnSeat) {
            if (!this.isActive()) return true;
            if (!this.isHost()) return false;
            const seatToCheck = typeof turnSeat === 'number' ? turnSeat : this.getActiveTurnSeat();
            return seatToCheck >= this.getHumanCount();
        },
        send(type, data = {}) {
            if (isEmbedded && window.parent) {
                window.parent.postMessage({
                    type: 'portal:ws-send',
                    payload: { type, ...data }
                }, '*');
                return true;
            }
            return false;
        },
        requestState() {
            if (isEmbedded && window.parent) {
                window.parent.postMessage({ type: 'portal:multi-get-state' }, '*');
            }
        },
        sendAction(opts = {}) {
            const match = this.getMatch();
            if (!match) return false;
            return this.send('game_action', {
                matchId: opts.matchId || match.matchId,
                gameId: opts.gameId || match.gameId,
                actionType: opts.actionType,
                payload: opts.payload ?? {},
                isCpuAction: Boolean(opts.isCpuAction),
                nextActiveTurnSeat: typeof opts.nextActiveTurnSeat === 'number' ? opts.nextActiveTurnSeat : undefined
            });
        },
        syncSnapshot(snapshotData, activeTurnSeat, seq) {
            const match = this.getMatch();
            if (!match) return false;
            if (!this.isHost() && this.getMySeat() !== match.activeTurnSeat) return false;
            return this.send('match_snapshot', {
                matchId: match.matchId,
                seq: typeof seq === 'number' ? seq : match.seq,
                activeTurnSeat: typeof activeTurnSeat === 'number' ? activeTurnSeat : match.activeTurnSeat,
                snapshot: snapshotData
            });
        },
        finishMatch(opts = {}) {
            const match = this.getMatch();
            if (!match) return false;
            return this.send('finish_match', {
                matchId: opts.matchId || match.matchId,
                scores: Array.isArray(opts.scores) ? opts.scores : [],
                lowestScoreWins: typeof opts.lowestScoreWins === 'boolean' ? opts.lowestScoreWins : undefined,
                winnerMessage: typeof opts.winnerMessage === 'string' ? opts.winnerMessage : undefined
            });
        },
        on(eventName, cb) {
            if (multiListeners[eventName] && typeof cb === 'function') {
                multiListeners[eventName].add(cb);
            }
            return () => this.off(eventName, cb);
        },
        off(eventName, cb) {
            multiListeners[eventName]?.delete(cb);
        },
        ensureTurnPill(containerEl, insertBeforeEl = null) {
            if (!containerEl) return null;
            let pill = containerEl.querySelector('.multi-turn-pill');
            if (!pill) {
                pill = document.createElement('span');
                pill.className = 'multi-turn-pill';
                pill.hidden = true;
                if (insertBeforeEl && insertBeforeEl.parentNode === containerEl) {
                    containerEl.insertBefore(pill, insertBeforeEl);
                } else {
                    containerEl.appendChild(pill);
                }
            }
            return pill;
        },
        renderTurnPill(pillEl, opts = {}) {
            if (!pillEl) return;
            if (!this.isActive() || opts.gameOver) {
                pillEl.hidden = true;
                return;
            }
            const activeSeat = typeof opts.activeSeat === 'number' ? opts.activeSeat : this.getActiveTurnSeat();
            const isCpu = Boolean(opts.isCpu) || activeSeat >= this.getHumanCount();
            const isMyTurn = !isCpu && activeSeat === this.getMySeat();
            const activeName = String(opts.activeName || (isCpu ? 'CPU' : `プレイヤー${activeSeat + 1}`));
            pillEl.hidden = false;
            pillEl.className = `multi-turn-pill${opts.lightTheme ? ' multi-turn-pill--light' : ''} ${isMyTurn ? 'is-my-turn' : 'is-other-turn'}`;
            pillEl.textContent = isMyTurn
                ? 'あなたのターン'
                : `${activeName}のターン（待機中）`;
        }
    };

    if (isEmbedded && window.parent) {
        try {
            window.parent.postMessage({ type: 'portal:multi-get-state' }, '*');
        } catch (_) {}
    }

    const fadeCtrl = createFadeController();
    window.runBlackFadeTransition = fadeCtrl.runBlackFadeTransition;
    window.showPortalToast = showToast;

    window.PortalCommon = {
        GAME_CATALOG,
        GENRE_LABELS,
        isEmbedded,
        randBetween,
        escapeHtml,
        getGameById,
        getGamesByGenre,
        notifyGameplayActive,
        initBackgroundStream,
        ensureStandaloneBackdrop,
        runBlackFadeTransition: fadeCtrl.runBlackFadeTransition,
        showToast,
        launchConfetti,
        renderRanking,
        parsePortalParams,
        saveSessionState,
        buildPortalUrl,
        navigatePortal,
        returnToLobby,
        Multi
    };
})();
