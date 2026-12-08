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
