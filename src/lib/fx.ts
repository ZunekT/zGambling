import confetti from 'canvas-confetti';

const colors = ['#ff2bd6', '#8b5cf6', '#22d3ee', '#ffd34d', '#3dffa2'];

export function burst(x = 0.5, y = 0.6, power = 1) {
  confetti({ particleCount: Math.round(80 * power), spread: 70 + 30 * power, startVelocity: 35 + 15 * power, origin: { x, y }, colors, scalar: 1.1, ticks: 220, disableForReducedMotion: true });
}

export function bigBurst() {
  const end = Date.now() + 1600;
  (function frame() {
    confetti({ particleCount: 6, angle: 60, spread: 70, origin: { x: 0, y: 0.75 }, colors, disableForReducedMotion: true });
    confetti({ particleCount: 6, angle: 120, spread: 70, origin: { x: 1, y: 0.75 }, colors, disableForReducedMotion: true });
    if (Date.now() < end) requestAnimationFrame(frame);
  })();
  const coin = confetti.shapeFromText({ text: '🪙', scalar: 2 });
  confetti({ particleCount: 40, spread: 160, startVelocity: 45, origin: { y: 0.4 }, shapes: [coin], scalar: 2, ticks: 260, disableForReducedMotion: true });
}

export function burstFrom(el: Element | null, power = 1) {
  if (!el) return burst(0.5, 0.5, power);
  const r = el.getBoundingClientRect();
  burst((r.left + r.width / 2) / innerWidth, (r.top + r.height / 2) / innerHeight, power);
}
