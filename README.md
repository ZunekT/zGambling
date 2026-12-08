# zGambling — neonowe kasyno (play-money)

Kasyno na wirtualne coiny: **8 gier Originals + 14 slotów**, animacje 3D, panel admina.
Coiny nie mają realnej wartości — to projekt rozrywkowy.

## Start

```bash
npm install
npm run dev        # API :3001 + Vite :5173  →  http://localhost:5173
```

Produkcja (API serwuje zbudowany frontend):

```bash
npm run build
npm start          # http://localhost:3001
```

**Pierwsze zarejestrowane konto automatycznie dostaje rolę admina.**

Zmienne środowiskowe (opcjonalne): `PORT` (3001), `DATA_DIR` (./data — plik SQLite), `JWT_SECRET` (domyślnie generowany i zapisywany w bazie).

## Gry

| Originals (RTP 99%) | Sloty (~96.5% RTP) |
|---|---|
| 🪙 Coinflip (moneta 3D) · 💣 Mines · 🐥 Neon Crossing · 💎 Diamonds (gemy 3D) · 🎲 Dice · 🚀 Limbo · 🔻 Plinko · 🎡 Wheel | 3×3 classic, 5×3 / 20 linii, 243 i 1024 ways, 6×5 tumble pay-anywhere z mnożnikami. Free spiny, retriggery, autoplay, turbo, paytable. |

Cała logika gier jest **po stronie serwera** (klient tylko animuje wynik), a każdy wynik jest *provably fair*:
`HMAC_SHA256(serverSeed, clientSeed:nonce:round)` — użytkownik widzi hash seeda, może zmienić client seed i zrotować server seed, żeby zweryfikować stare zakłady.

RTP slotów strojony symulacją Monte-Carlo: `node server/tools/rtp.js 200000 [slotId]`.

## Panel admina (`/admin`)

- Dashboard: profit kasyna, wagered, RTP realne, wykresy 14 dni, profit per gra (auto-refresh)
- Użytkownicy: wyszukiwanie/sortowanie, **dodawanie / odejmowanie / ustawianie coinów** (z powodem i historią), ban, nadanie admina, reset hasła, usunięcie, historia zakładów
- Zakłady i transakcje (log wszystkich zmian salda)
- Ustawienia: saldo startowe, daily bonus, min/max bet, baner ogłoszeń (live), włączanie/wyłączanie gier, **giveaway coinów dla wszystkich** (toast na żywo u graczy)

## Stack

React 19 · Vite · Tailwind v4 · **reactbits.dev** (Aurora, Galaxy, LightRays, SplitText, RotatingText, CountUp, ShinyText, GradientText, DecryptedText, BlurText, FuzzyText, SpotlightCard, StarBorder, ElectricBorder, ClickSpark…) · three.js + @react-three/fiber + drei · motion (Framer Motion) · GSAP · Lenis (smooth scroll) · canvas-confetti · NumberFlow · zustand · sonner · recharts · lucide · react-router.
Backend: Express 5 + wbudowane `node:sqlite` (Node ≥ 22.13), JWT, scrypt, rate-limit, SSE (live feed zakładów, licznik online).

Wydajność: code-splitting per strona, sceny WebGL pauzują się poza ekranem, DPR ograniczony, dźwięki syntezowane przez WebAudio (zero plików audio).
