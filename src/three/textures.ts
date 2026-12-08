import * as THREE from 'three';

const cache = new Map<string, THREE.Texture>();
const DISPLAY = '"Archivo Variable", Archivo, system-ui, sans-serif';

function canvas(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!] as const;
}
function finish(key: string, c: HTMLCanvasElement, opts: { repeatX?: number; rotate?: number } = {}) {
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  if (opts.repeatX) {
    t.wrapS = THREE.RepeatWrapping;
    t.repeat.x = opts.repeatX;
  }
  if (opts.rotate) {
    t.center.set(0.5, 0.5);
    t.rotation = opts.rotate;
  }
  cache.set(key, t);
  return t;
}

export type CoinTone = 'gold' | 'steel' | 'black';
const TONES: Record<CoinTone, [string, string, string, string]> = {
  gold: ['#fff1cf', '#e6c27a', '#9a7232', '#5b3d12'],
  steel: ['#ffffff', '#c9cbd1', '#6f727c', '#26272c'],
  black: ['#6c6c74', '#2a2a30', '#141417', '#d4ff3a'],
};

/** Coin face: brushed radial gradient, reeded rim ring, engraved glyph and micro-text. */
export function coinFace(glyph: string, tone: CoinTone = 'gold') {
  const key = `coin:${glyph}:${tone}`;
  if (cache.has(key)) return cache.get(key)!;
  const s = 512;
  const [c, g] = canvas(s);
  const [hi, mid, lo, ink] = TONES[tone];
  const grad = g.createRadialGradient(s * 0.38, s * 0.32, 8, s / 2, s / 2, s * 0.55);
  grad.addColorStop(0, hi);
  grad.addColorStop(0.45, mid);
  grad.addColorStop(1, lo);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  // brushed rings
  for (let r = 20; r < s / 2; r += 3) {
    g.strokeStyle = `rgba(255,255,255,${0.015 + Math.random() * 0.03})`;
    g.lineWidth = 1;
    g.beginPath();
    g.arc(s / 2, s / 2, r, 0, Math.PI * 2);
    g.stroke();
  }
  g.strokeStyle = ink + 'aa';
  g.lineWidth = 6;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.405, 0, Math.PI * 2);
  g.stroke();
  // reeding ticks
  for (let i = 0; i < 120; i++) {
    const a = (i / 120) * Math.PI * 2;
    g.strokeStyle = i % 2 ? ink + '66' : hi + '55';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(s / 2 + Math.cos(a) * s * 0.43, s / 2 + Math.sin(a) * s * 0.43);
    g.lineTo(s / 2 + Math.cos(a) * s * 0.49, s / 2 + Math.sin(a) * s * 0.49);
    g.stroke();
  }
  // micro text around
  g.save();
  g.translate(s / 2, s / 2);
  g.fillStyle = ink + 'cc';
  g.font = `600 17px ${DISPLAY}`;
  const txt = 'ZGAMBLING · PLAY MONEY · PROVABLY FAIR · ';
  for (let i = 0; i < txt.length; i++) {
    g.save();
    g.rotate((i / txt.length) * Math.PI * 2);
    g.fillText(txt[i], -5, -s * 0.355);
    g.restore();
  }
  g.restore();
  // glyph
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${s * 0.46}px ${DISPLAY}`;
  (g as any).fontStretch = 'ultra-condensed';
  g.shadowColor = hi;
  g.shadowOffsetY = -3;
  g.shadowBlur = 0;
  g.fillText(glyph, s / 2, s / 2 + s * 0.025);
  return finish(key, c, { rotate: Math.PI / 2 });
}

export function coinEdge(tone: CoinTone = 'gold') {
  const key = `edge:${tone}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(64, 16);
  const [hi, mid, lo] = TONES[tone];
  const grad = g.createLinearGradient(0, 0, 64, 0);
  grad.addColorStop(0, lo);
  grad.addColorStop(0.5, hi);
  grad.addColorStop(1, mid);
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 16);
  return finish(key, c, { repeatX: 40 });
}

/** Casino chip face (pre-coloured). */
export function chipFace(base: string, spot: string, ink: string, label = '') {
  const key = `chip:${base}:${spot}:${label}`;
  if (cache.has(key)) return cache.get(key)!;
  const s = 512;
  const [c, g] = canvas(s);
  g.fillStyle = base;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 6; i++) {
    g.save();
    g.translate(s / 2, s / 2);
    g.rotate((i / 6) * Math.PI * 2);
    g.fillStyle = spot;
    g.fillRect(-30, -s / 2, 60, 84);
    g.fillStyle = base;
    g.fillRect(-10, -s / 2, 20, 84);
    g.restore();
  }
  g.fillStyle = 'rgba(0,0,0,.18)';
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.33, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = spot;
  g.lineWidth = 5;
  g.setLineDash([16, 10]);
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.3, 0, Math.PI * 2);
  g.stroke();
  g.setLineDash([]);
  g.fillStyle = ink;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.font = `900 ${label.length > 3 ? 70 : 104}px ${DISPLAY}`;
  g.fillText(label || 'z', s / 2, s / 2 + 6);
  return finish(key, c);
}

export function chipEdge(base: string, spot: string) {
  const key = `chipedge:${base}:${spot}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(128, 16);
  g.fillStyle = base;
  g.fillRect(0, 0, 128, 16);
  g.fillStyle = spot;
  g.fillRect(0, 0, 32, 16);
  g.fillRect(64, 0, 32, 16);
  return finish(key, c, { repeatX: 6 });
}

/** 3×2 atlas with die faces 1..6. */
export function diceAtlas(face = '#efebe2', pip = '#111114') {
  const key = `dice:${face}:${pip}`;
  if (cache.has(key)) return cache.get(key)!;
  const cell = 256;
  const [c, g] = canvas(cell * 3, cell * 2);
  const P: Record<number, [number, number][]> = {
    1: [[0.5, 0.5]],
    2: [[0.27, 0.27], [0.73, 0.73]],
    3: [[0.27, 0.27], [0.5, 0.5], [0.73, 0.73]],
    4: [[0.27, 0.27], [0.73, 0.27], [0.27, 0.73], [0.73, 0.73]],
    5: [[0.27, 0.27], [0.73, 0.27], [0.5, 0.5], [0.27, 0.73], [0.73, 0.73]],
    6: [[0.27, 0.25], [0.73, 0.25], [0.27, 0.5], [0.73, 0.5], [0.27, 0.75], [0.73, 0.75]],
  };
  for (let v = 1; v <= 6; v++) {
    const ox = ((v - 1) % 3) * cell;
    const oy = Math.floor((v - 1) / 3) * cell;
    g.fillStyle = face;
    g.fillRect(ox, oy, cell, cell);
    for (const [x, y] of P[v]) {
      const r = v === 1 ? 30 : 22;
      const gr = g.createRadialGradient(ox + x * cell - 4, oy + y * cell - 4, 2, ox + x * cell, oy + y * cell, r);
      gr.addColorStop(0, pip + 'cc');
      gr.addColorStop(1, pip);
      g.fillStyle = v === 1 && pip === '#111114' ? '#ff4d2d' : gr;
      g.beginPath();
      g.arc(ox + x * cell, oy + y * cell, r, 0, Math.PI * 2);
      g.fill();
    }
  }
  return finish(key, c);
}

const SUITS = ['♠', '♥', '♦', '♣'];
export function cardFace(i: number) {
  const key = `card:${i}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(256, 360);
  const red = i % 4 === 1 || i % 4 === 2;
  const rank = ['A', 'K', 'Q', 'J', '7'][i % 5];
  g.fillStyle = '#efebe2';
  g.fillRect(0, 0, 256, 360);
  g.strokeStyle = 'rgba(0,0,0,.15)';
  g.strokeRect(10, 10, 236, 340);
  g.fillStyle = red ? '#d63a1f' : '#111114';
  g.font = `italic 400 64px "Instrument Serif", serif`;
  g.fillText(rank, 22, 70);
  g.font = '40px serif';
  g.fillText(SUITS[i % 4], 26, 112);
  g.font = '150px serif';
  g.textAlign = 'center';
  g.fillText(SUITS[i % 4], 128, 240);
  return finish(key, c);
}
export function cardBack() {
  const key = 'card:back';
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(256, 360);
  g.fillStyle = '#121215';
  g.fillRect(0, 0, 256, 360);
  g.strokeStyle = '#d4ff3a';
  g.lineWidth = 2;
  g.strokeRect(14, 14, 228, 332);
  g.globalAlpha = 0.5;
  for (let y = 30; y < 340; y += 22) for (let x = 30; x < 240; x += 22) {
    g.fillStyle = (x + y) % 44 ? '#d4ff3a' : '#3a3a42';
    g.fillRect(x, y, 3, 3);
  }
  g.globalAlpha = 1;
  g.fillStyle = '#d4ff3a';
  g.font = `900 120px ${DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Z', 128, 186);
  return finish(key, c);
}

/** Top face of the mini wheel. */
export function wheelFace(colors: string[]) {
  const key = `wheel:${colors.join()}`;
  if (cache.has(key)) return cache.get(key)!;
  const s = 512;
  const [c, g] = canvas(s);
  g.fillStyle = '#0d0d10';
  g.fillRect(0, 0, s, s);
  const n = colors.length;
  for (let i = 0; i < n; i++) {
    g.fillStyle = colors[i];
    g.beginPath();
    g.moveTo(s / 2, s / 2);
    g.arc(s / 2, s / 2, s * 0.48, (i / n) * Math.PI * 2, ((i + 1) / n) * Math.PI * 2 - 0.015);
    g.closePath();
    g.fill();
  }
  g.fillStyle = '#0d0d10';
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.3, 0, Math.PI * 2);
  g.fill();
  return finish(key, c);
}

/** Classic reel strip for the mini slot model. */
export function reelStrip() {
  const key = 'reelstrip';
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(256, 1024);
  const syms = ['7', 'BAR', 'Z', '◆', '7', 'BAR', 'Z', '◆'];
  syms.forEach((sym, i) => {
    g.fillStyle = i % 2 ? '#efebe2' : '#e5e0d4';
    g.fillRect(0, i * 128, 256, 128);
    g.fillStyle = sym === '7' ? '#ff4d2d' : sym === 'Z' ? '#111114' : sym === '◆' ? '#6a8a10' : '#111114';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `900 ${sym === 'BAR' ? 56 : 96}px ${DISPLAY}`;
    g.fillText(sym, 128, i * 128 + 68);
  });
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.center.set(0.5, 0.5);
  t.rotation = Math.PI / 2;
  cache.set(key, t);
  return t;
}

const ROULETTE_ORDER = [0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12, 35, 3, 26];
const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);
export { ROULETTE_ORDER };

/** Roulette wheel top: 37 pockets in European order with numbers. */
export function rouletteFace() {
  const key = 'roulette';
  if (cache.has(key)) return cache.get(key)!;
  const s = 1024;
  const [c, g] = canvas(s);
  g.fillStyle = '#0d0d10';
  g.fillRect(0, 0, s, s);
  const n = ROULETTE_ORDER.length;
  const R = s * 0.49, r = s * 0.3;
  for (let i = 0; i < n; i++) {
    const a0 = (i / n) * Math.PI * 2 - Math.PI / 2, a1 = ((i + 1) / n) * Math.PI * 2 - Math.PI / 2;
    const num = ROULETTE_ORDER[i];
    g.fillStyle = num === 0 ? '#3f7d20' : RED.has(num) ? '#c8321c' : '#141417';
    g.beginPath();
    g.arc(s / 2, s / 2, R, a0, a1);
    g.arc(s / 2, s / 2, r, a1, a0, true);
    g.closePath();
    g.fill();
    g.strokeStyle = '#c9b48a';
    g.lineWidth = 2;
    g.stroke();
    g.save();
    g.translate(s / 2, s / 2);
    g.rotate((a0 + a1) / 2 + Math.PI / 2);
    g.fillStyle = '#ece8df';
    g.font = `800 34px ${DISPLAY}`;
    g.textAlign = 'center';
    g.fillText(String(num), 0, -R + 46);
    g.restore();
  }
  g.fillStyle = '#1b1b20';
  g.beginPath();
  g.arc(s / 2, s / 2, r - 4, 0, Math.PI * 2);
  g.fill();
  return finish(key, c);
}

/** Dartboard face: alternating sectors with rings. */
export function dartFace() {
  const key = 'dart';
  if (cache.has(key)) return cache.get(key)!;
  const s = 1024;
  const [c, g] = canvas(s);
  g.fillStyle = '#0d0d10';
  g.fillRect(0, 0, s, s);
  const cx = s / 2;
  const ring = (r0: number, r1: number, a: string, b: string) => {
    for (let i = 0; i < 20; i++) {
      const a0 = (i / 20) * Math.PI * 2 - Math.PI / 20, a1 = a0 + Math.PI / 10;
      g.fillStyle = i % 2 ? a : b;
      g.beginPath();
      g.arc(cx, cx, r1 * s, a0, a1);
      g.arc(cx, cx, r0 * s, a1, a0, true);
      g.closePath();
      g.fill();
    }
  };
  ring(0.04, 0.47, '#ece8df', '#141417');
  ring(0.29, 0.32, '#d4ff3a', '#ff4d2d');
  ring(0.44, 0.47, '#d4ff3a', '#ff4d2d');
  g.fillStyle = '#d4ff3a';
  g.beginPath();
  g.arc(cx, cx, 0.045 * s, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#ff4d2d';
  g.beginPath();
  g.arc(cx, cx, 0.02 * s, 0, Math.PI * 2);
  g.fill();
  return finish(key, c);
}

/** Lottery / keno ball with a number band. */
export function ballFace(n: number, color = '#d4ff3a') {
  const key = `ball:${n}:${color}`;
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(256, 128);
  g.fillStyle = '#ece8df';
  g.fillRect(0, 0, 256, 128);
  g.fillStyle = color;
  g.fillRect(0, 34, 256, 60);
  g.fillStyle = '#ece8df';
  g.beginPath();
  g.arc(64, 64, 26, 0, Math.PI * 2);
  g.arc(192, 64, 26, 0, Math.PI * 2);
  g.fill();
  g.fillStyle = '#08080a';
  g.font = `850 30px ${DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(String(n), 64, 66);
  g.fillText(String(n), 192, 66);
  return finish(key, c);
}

/** Football panel texture (equirectangular-ish pentagons). */
export function footballFace() {
  const key = 'football';
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(512, 256);
  g.fillStyle = '#efebe2';
  g.fillRect(0, 0, 512, 256);
  g.fillStyle = '#121215';
  const pent = (x: number, y: number, r: number) => {
    g.beginPath();
    for (let i = 0; i < 5; i++) {
      const a = (i / 5) * Math.PI * 2 - Math.PI / 2;
      g[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
  };
  for (let i = 0; i < 5; i++) {
    pent(51 + i * 102, 64, 24);
    pent(102 + i * 102, 192, 24);
  }
  pent(256, 128, 22);
  return finish(key, c);
}

/** Scratch ticket face: foil band with a few revealed tokens. */
export function ticketFace() {
  const key = 'ticket';
  if (cache.has(key)) return cache.get(key)!;
  const [c, g] = canvas(512, 320);
  g.fillStyle = '#d4ff3a';
  g.fillRect(0, 0, 512, 320);
  g.fillStyle = '#08080a';
  g.font = `850 46px ${DISPLAY}`;
  g.fillText('SCRATCH', 26, 62);
  g.font = `500 18px ${DISPLAY}`;
  g.fillText('MATCH THREE · WIN UP TO 500×', 28, 92);
  for (let i = 0; i < 9; i++) {
    const x = 28 + (i % 3) * 156, y = 112 + Math.floor(i / 3) * 66;
    const grad = g.createLinearGradient(x, y, x + 140, y + 56);
    grad.addColorStop(0, '#c9cbd1');
    grad.addColorStop(0.5, '#f4f4f6');
    grad.addColorStop(1, '#8d8f96');
    g.fillStyle = i === 1 || i === 5 ? '#08080a' : grad;
    g.fillRect(x, y, 140, 56);
    if (i === 1 || i === 5) {
      g.fillStyle = '#d4ff3a';
      g.font = `850 30px ${DISPLAY}`;
      g.fillText(i === 1 ? '25×' : '100×', x + 34, y + 40);
    }
  }
  return finish(key, c);
}

/** Crate side with metal corners and the Z mark. */
export function crateFace(color = '#e6c27a') {
  const key = `crate:${color}`;
  if (cache.has(key)) return cache.get(key)!;
  const s = 256;
  const [c, g] = canvas(s);
  g.fillStyle = '#17171b';
  g.fillRect(0, 0, s, s);
  g.strokeStyle = color;
  g.lineWidth = 10;
  g.strokeRect(10, 10, s - 20, s - 20);
  g.fillStyle = color;
  [[0, 0], [s - 44, 0], [0, s - 44], [s - 44, s - 44]].forEach(([x, y]) => g.fillRect(x, y, 44, 44));
  g.font = `900 120px ${DISPLAY}`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('Z', s / 2, s / 2 + 6);
  return finish(key, c);
}
