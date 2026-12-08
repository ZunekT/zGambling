// Tiny WebAudio synth — no audio files needed.
import { useStore } from './store';

let ctx: AudioContext | null = null;
const ac = () => {
  if (!ctx) ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
};

function tone(freq: number, dur = 0.08, type: OscillatorType = 'sine', vol = 0.08, slide = 0, delay = 0) {
  if (useStore.getState().muted) return;
  try {
    const c = ac();
    const t = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(c.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  } catch {
    /* ignore */
  }
}

function noise(dur = 0.2, vol = 0.1, filterFreq = 1200) {
  if (useStore.getState().muted) return;
  try {
    const c = ac();
    const buf = c.createBuffer(1, c.sampleRate * dur, c.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2;
    const src = c.createBufferSource();
    const f = c.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filterFreq;
    const g = c.createGain();
    g.gain.value = vol;
    src.buffer = buf;
    src.connect(f).connect(g).connect(c.destination);
    src.start();
  } catch {
    /* ignore */
  }
}

export const sfx = {
  click: () => tone(520, 0.05, 'triangle', 0.05),
  hover: () => tone(880, 0.03, 'sine', 0.015),
  bet: () => { tone(300, 0.07, 'square', 0.035); tone(600, 0.06, 'triangle', 0.04, 0, 0.04); },
  tick: () => tone(1200 + Math.random() * 200, 0.025, 'square', 0.02),
  reelStop: () => { tone(160, 0.09, 'triangle', 0.09, -60); noise(0.06, 0.05, 800); },
  reveal: () => tone(740, 0.12, 'sine', 0.07, 400),
  gem: () => { tone(1320, 0.1, 'sine', 0.06); tone(1760, 0.14, 'sine', 0.04, 0, 0.05); },
  lose: () => { tone(220, 0.25, 'sawtooth', 0.05, -140); noise(0.3, 0.08, 500); },
  explode: () => { noise(0.5, 0.25, 900); tone(90, 0.4, 'sawtooth', 0.08, -60); },
  hop: () => tone(420, 0.08, 'triangle', 0.06, 380),
  win: () => [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.16, 'triangle', 0.07, 0, i * 0.07)),
  bigWin: () => [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => { tone(f, 0.25, 'triangle', 0.08, 0, i * 0.09); tone(f / 2, 0.25, 'sine', 0.05, 0, i * 0.09); }),
  coin: () => { tone(1975, 0.06, 'square', 0.03); tone(2637, 0.12, 'square', 0.03, 0, 0.05); },
  whoosh: () => noise(0.35, 0.08, 2400),
  peg: () => tone(900 + Math.random() * 600, 0.04, 'sine', 0.03),
};
