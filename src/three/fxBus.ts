/* Imperative FX bus with no three.js dependency — safe to import anywhere, no-op until the FX canvas mounts. */
export const fx = {
  coins: (_x: number, _y: number, _n = 24, _power = 1) => {},
  rain: (_n = 120) => {},
  coinsFrom(el: Element | null, n = 24, power = 1) {
    if (!el) return fx.coins(innerWidth / 2, innerHeight / 2, n, power);
    const r = el.getBoundingClientRect();
    fx.coins(r.left + r.width / 2, r.top + r.height / 2, n, power);
  },
};
