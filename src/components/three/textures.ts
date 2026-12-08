import * as THREE from 'three';

const cache = new Map<string, THREE.CanvasTexture>();

/** Gold coin face texture with a glyph. */
export function coinFace(glyph: string, colors = ['#fff6c9', '#ffd34d', '#b45309'], ink = '#7c2d12') {
  const key = `coin:${glyph}:${colors.join()}`;
  if (cache.has(key)) return cache.get(key)!;
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(s * 0.35, s * 0.3, 10, s / 2, s / 2, s / 2);
  grad.addColorStop(0, colors[0]);
  grad.addColorStop(0.5, colors[1]);
  grad.addColorStop(1, colors[2]);
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  g.strokeStyle = ink + '88';
  g.lineWidth = 14;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.42, 0, Math.PI * 2);
  g.stroke();
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    g.fillStyle = ink + '55';
    g.beginPath();
    g.arc(s / 2 + Math.cos(a) * s * 0.465, s / 2 + Math.sin(a) * s * 0.465, 6, 0, Math.PI * 2);
    g.fill();
  }
  g.fillStyle = ink;
  g.font = `900 ${s * 0.48}px Unbounded, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.shadowColor = '#fff8';
  g.shadowOffsetY = -4;
  g.fillText(glyph, s / 2, s / 2 + s * 0.03);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  t.center.set(0.5, 0.5);
  t.rotation = Math.PI / 2;
  cache.set(key, t);
  return t;
}

/** Casino chip texture. */
export function chipFace(color: string, label: string) {
  const key = `chip:${color}:${label}`;
  if (cache.has(key)) return cache.get(key)!;
  const s = 512;
  const c = document.createElement('canvas');
  c.width = c.height = s;
  const g = c.getContext('2d')!;
  g.fillStyle = color;
  g.fillRect(0, 0, s, s);
  for (let i = 0; i < 8; i++) {
    g.save();
    g.translate(s / 2, s / 2);
    g.rotate((i / 8) * Math.PI * 2);
    g.fillStyle = '#fff';
    g.fillRect(-28, -s / 2, 56, 70);
    g.restore();
  }
  g.fillStyle = '#ffffff22';
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.32, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#fff';
  g.setLineDash([18, 12]);
  g.lineWidth = 6;
  g.beginPath();
  g.arc(s / 2, s / 2, s * 0.32, 0, Math.PI * 2);
  g.stroke();
  g.fillStyle = '#fff';
  g.font = `900 ${s * 0.2}px Unbounded, system-ui, sans-serif`;
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText(label, s / 2, s / 2 + 6);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  cache.set(key, t);
  return t;
}
