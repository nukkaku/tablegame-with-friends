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
        { id: 'blackjack', genre: 'trump', name: 'ブラックジャック', symbol: '♥', file: 'blackjack.html' },
        { id: 'reversi', genre: 'board', name: 'リバーシ', symbol: '●', file: 'reversi.html' },
        { id: 'nip', genre: 'board', name: 'ニップ', symbol: '◈', file: 'nip.html' },
        { id: 'checkers', genre: 'board', name: 'チェッカー', symbol: '♛', file: 'checkers.html' },
        { id: 'yacht', genre: 'dice', name: 'ヨット', symbol: '🎲', file: 'yacht.html', externalYacht: true },
        { id: 'shutbox', genre: 'dice', name: 'シャット・ザ・ロック', symbol: '🎲', file: 'shutbox.html' }
    ];

    const GENRE_LABELS = {
        trump: 'トランプゲーム',
        board: 'ボードゲーム',
        dice: 'ダイスゲーム'
    };

    const isEmbedded = window.parent !== window;
    if (isEmbedded && document.documentElement) {
        document.documentElement.classList.add('is-embedded-frame');
    }

    function randBetween(min, max) {
        return min + Math.random() * (max - min);
    }

    function initBackgroundStream(bgIconsLayer) {
        if (!bgIconsLayer) return null;
        const particles = [];
        let lastFrameTime = null;
        let rafId = null;

        function resetParticle(item, scatterInsideViewport) {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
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
            const vx = (vec.dx / norm) * speed;
            const vy = (vec.dy / norm) * speed;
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
            const perpX = -item.vy;
            const perpY = item.vx;
            const perpLen = Math.hypot(perpX, perpY) || 1;
            const offset = Math.sin(item.age * item.waveFreq + item.wavePhase) * item.waveAmp;
            const drawX = item.x + (perpX / perpLen) * offset;
            const drawY = item.y + (perpY / perpLen) * offset;
            item.el.style.transform = `translate3d(${drawX.toFixed(1)}px, ${drawY.toFixed(1)}px, 0) rotate(${item.rotation.toFixed(1)}deg)`;
        }

        function isOutside(item) {
            const vw = window.innerWidth;
            const vh = window.innerHeight;
            const bound = item.size + 120;
            return item.x < -bound || item.x > vw + bound || item.y < -bound || item.y > vh + bound;
        }

        function populate() {
            bgIconsLayer.innerHTML = '';
            particles.length = 0;
            const total = window.innerWidth < 640 ? 14 : 20;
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

        populate();
        rafId = window.requestAnimationFrame(tickStream);
        window.addEventListener('resize', populate);
        return { populate, stop: () => rafId && window.cancelAnimationFrame(rafId) };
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
        initBackgroundStream(icons);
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
        const pieceCount = window.innerWidth < 640 ? 48 : 80;
        const vw = window.innerWidth;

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
            const unitText = entry.unit || '駒';
            const scoreBoxHtml = unitText === '$'
                ? `<span class="score-unit">$</span><span class="score-value">${entry.points}</span>`
                : `<span class="score-value">${entry.points}</span><span class="score-unit">${unitText}</span>`;

            card.innerHTML = `
                <div class="rank-left">
                    <div class="rank-badge${badgeTier}">${entry.rank}位</div>
                    <span class="player-name">${entry.name}</span>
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

    const fadeCtrl = createFadeController();
    window.runBlackFadeTransition = fadeCtrl.runBlackFadeTransition;
    window.showPortalToast = showToast;

    window.PortalCommon = {
        GAME_CATALOG,
        GENRE_LABELS,
        isEmbedded,
        randBetween,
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
        returnToLobby
    };
})();
