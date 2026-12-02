import { useEffect, useRef } from 'react';

const BOARD_CARD_ICONS = [
  // サイコロ
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="8" y="8" width="48" height="48" rx="12" stroke="#e2e8f0" stroke-width="3" fill="rgba(226,232,240,0.09)"/>
    <circle cx="21" cy="21" r="3.8" fill="#f8fafc"/>
    <circle cx="43" cy="21" r="3.8" fill="#f8fafc"/>
    <circle cx="32" cy="32" r="3.8" fill="#f8fafc"/>
    <circle cx="21" cy="43" r="3.8" fill="#f8fafc"/>
    <circle cx="43" cy="43" r="3.8" fill="#f8fafc"/>
  </svg>`,
  // スペード
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="13" y="6" width="38" height="52" rx="6" stroke="#cbd5e1" stroke-width="2.8" fill="rgba(203,213,225,0.09)"/>
    <path d="M32 17.5C24.5 26 18 30.8 18 37.2C18 41.5 21.3 44.2 25 44.2C27.8 44.2 30 42.8 31.2 40.8L28.5 48.8H35.5L32.8 40.8C34 42.8 36.2 44.2 39 44.2C42.7 44.2 46 41.5 46 37.2C46 30.8 39.5 26 32 17.5Z" fill="#e2e8f0"/>
  </svg>`,
  // ハート
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="13" y="6" width="38" height="52" rx="6" stroke="#fda4af" stroke-width="2.8" fill="rgba(253,164,175,0.09)"/>
    <path d="M32 46.5C32 46.5 18.5 37.4 18.5 27.6C18.5 23.4 21.8 20.5 25.6 20.5C28.4 20.5 30.8 22 32 24.3C33.2 22 35.6 20.5 38.4 20.5C42.2 20.5 45.5 23.4 45.5 27.6C45.5 37.4 32 46.5 32 46.5Z" fill="#fda4af"/>
  </svg>`,
  // ダイヤ
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="13" y="6" width="38" height="52" rx="6" stroke="#93c5fd" stroke-width="2.8" fill="rgba(147,197,253,0.09)"/>
    <path d="M32 16.5L43.5 32L32 47.5L20.5 32L32 16.5Z" fill="#93c5fd"/>
  </svg>`,
  // クラブ
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="13" y="6" width="38" height="52" rx="6" stroke="#86efac" stroke-width="2.8" fill="rgba(134,239,172,0.09)"/>
    <circle cx="32" cy="23.5" r="6.5" fill="#86efac"/>
    <circle cx="23.5" cy="34.5" r="6.5" fill="#86efac"/>
    <circle cx="40.5" cy="34.5" r="6.5" fill="#86efac"/>
    <path d="M29.2 35H34.8L36.8 48H27.2L29.2 35Z" fill="#86efac"/>
  </svg>`,
  // チェスの駒
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <path d="M22 49H42L39.5 41H24.5L22 49Z" stroke="#e2e8f0" stroke-width="3" stroke-linejoin="round" fill="rgba(226,232,240,0.1)"/>
    <path d="M26 41L28.5 27C28.5 27 22.5 26.5 22.5 21.5C22.5 17.5 26.5 14 32.5 14C38.5 14 42.5 18 42.5 24C42.5 29.5 37.5 32.5 36.5 41" stroke="#e2e8f0" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="29" cy="20" r="1.8" fill="#f8fafc"/>
    <line x1="17" y1="53" x2="47" y2="53" stroke="#e2e8f0" stroke-width="3.2" stroke-linecap="round"/>
  </svg>`,
  // ボードタイル
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <rect x="10" y="10" width="44" height="44" rx="7" stroke="#cbd5e1" stroke-width="2.8" fill="rgba(203,213,225,0.08)"/>
    <rect x="10" y="10" width="14.6" height="14.6" fill="rgba(226,232,240,0.36)"/>
    <rect x="39.4" y="10" width="14.6" height="14.6" fill="rgba(226,232,240,0.36)"/>
    <rect x="24.7" y="24.7" width="14.6" height="14.6" fill="rgba(226,232,240,0.36)"/>
    <rect x="10" y="39.4" width="14.6" height="14.6" fill="rgba(226,232,240,0.36)"/>
    <rect x="39.4" y="39.4" width="14.6" height="14.6" fill="rgba(226,232,240,0.36)"/>
  </svg>`,
  // トークン
  `<svg viewBox="0 0 64 64" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="32" cy="32" r="21" stroke="#fcd34d" stroke-width="2.9" fill="rgba(252,211,77,0.09)"/>
    <circle cx="32" cy="32" r="12.5" stroke="#fcd34d" stroke-width="2.3" stroke-dasharray="5 5"/>
    <circle cx="32" cy="32" r="4.2" fill="#fcd34d"/>
  </svg>`,
];

const STREAM_VECTORS = [
  { dx: 1, dy: 0 },
  { dx: -1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: 0, dy: -1 },
  { dx: 0.78, dy: 0.62 },
  { dx: -0.78, dy: 0.62 },
  { dx: 0.78, dy: -0.62 },
  { dx: -0.78, dy: -0.62 },
];

interface Particle {
  el: HTMLDivElement;
  size: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  perpNormX: number;
  perpNormY: number;
  rotation: number;
  rotationVel: number;
  wavePhase: number;
  waveFreq: number;
  waveAmp: number;
  age: number;
}

function randBetween(min: number, max: number) {
  return min + Math.random() * (max - min);
}

interface BackgroundIconsLayerProps {
  variant?: 'start' | 'result';
}

export function BackgroundIconsLayer({ variant = 'start' }: BackgroundIconsLayerProps) {
  const layerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const layer = layerRef.current;
    if (!layer) return;

    const minSize = variant === 'start' ? 64 : 56;
    const maxSize = variant === 'start' ? 104 : 92;
    const minOpacity = variant === 'start' ? 0.28 : 0.16;
    const maxOpacity = variant === 'start' ? 0.44 : 0.28;

    const particles: Particle[] = [];
    let lastFrameTime: number | null = null;
    let rafId = 0;
    let vw = window.innerWidth;
    let vh = window.innerHeight;
    let isDocHidden = Boolean(document.hidden);

    const resetParticle = (item: Particle, scatterInsideViewport: boolean) => {
      const vec = STREAM_VECTORS[Math.floor(Math.random() * STREAM_VECTORS.length)];
      const size = Math.round(randBetween(minSize, maxSize));
      const speed = randBetween(26, 62);
      const opacity = randBetween(minOpacity, maxOpacity);
      const rotation = randBetween(0, 360);
      const rotationVel = randBetween(-22, 22);
      const wavePhase = randBetween(0, Math.PI * 2);
      const waveFreq = randBetween(1.1, 2.2);
      const waveAmp = randBetween(8, 18);

      const norm = Math.hypot(vec.dx, vec.dy) || 1;
      const dirX = vec.dx / norm;
      const dirY = vec.dy / norm;
      const vx = dirX * speed;
      const vy = dirY * speed;

      const pad = size + 52;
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
    };

    const renderParticle = (item: Particle) => {
      const offset = Math.sin(item.age * item.waveFreq + item.wavePhase) * item.waveAmp;
      const drawX = item.x + item.perpNormX * offset;
      const drawY = item.y + item.perpNormY * offset;

      item.el.style.transform = `translate3d(${drawX.toFixed(1)}px, ${drawY.toFixed(1)}px, 0) rotate(${item.rotation.toFixed(1)}deg)`;
    };

    const isOutside = (item: Particle) => {
      const bound = item.size + 120;
      return item.x < -bound || item.x > vw + bound || item.y < -bound || item.y > vh + bound;
    };

    layer.innerHTML = '';
    const total = vw < 640 ? 14 : 22;
    for (let i = 0; i < total; i++) {
      const el = document.createElement('div');
      el.className = 'stream-icon';
      el.innerHTML = BOARD_CARD_ICONS[i % BOARD_CARD_ICONS.length];
      layer.appendChild(el);

      const item: Particle = {
        el,
        size: 64,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        perpNormX: 0,
        perpNormY: 1,
        rotation: 0,
        rotationVel: 0,
        wavePhase: 0,
        waveFreq: 1.5,
        waveAmp: 12,
        age: 0,
      };
      resetParticle(item, true);
      particles.push(item);
      renderParticle(item);
    }

    const tick = (now: number) => {
      if (isDocHidden) {
        rafId = 0;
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

        if (isOutside(p)) {
          resetParticle(p, false);
        }
        renderParticle(p);
      }
      rafId = window.requestAnimationFrame(tick);
    };

    const handleResize = () => {
      vw = window.innerWidth;
      vh = window.innerHeight;
      for (let i = 0; i < particles.length; i++) {
        renderParticle(particles[i]);
      }
    };

    const handleVisibilityChange = () => {
      isDocHidden = Boolean(document.hidden);
      if (isDocHidden) {
        if (rafId) {
          window.cancelAnimationFrame(rafId);
          rafId = 0;
        }
        lastFrameTime = null;
      } else if (!rafId) {
        lastFrameTime = null;
        rafId = window.requestAnimationFrame(tick);
      }
    };

    window.addEventListener('resize', handleResize);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    if (!isDocHidden) {
      rafId = window.requestAnimationFrame(tick);
    }

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', handleResize);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [variant]);

  return (
    <>
      <div className="arcane-bg-gradient" aria-hidden="true" />
      <div ref={layerRef} className="arcane-bg-icons" aria-hidden="true" />
      <div className="arcane-center-scrim" aria-hidden="true" />
    </>
  );
}
