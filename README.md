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

## Design

Kierunek: edytorski "house of chance" — grafitowa czerń, jeden kwaśny akcent (acid `#d4ff3a`), ember dla przegranych, hairline'y, ostre narożniki, numerowane sekcje. Zero gradientów fiolet-róż, zero glassmorphismu, zero emoji jako ikon.

- **Typografia:** Archivo Variable (oś szerokości 62–125% — litery nagłówków rozciągają się pod kursorem), Instrument Serif italic na akcenty, Martian Mono na liczby/etykiety, Noto Emoji (monochromatyczny) jako baza symboli slotów — renderowanych jako SVG z gradientem i "wybitą" głębią.
- **Jeden globalny canvas WebGL** (`src/three/Stage.tsx`) za całą stroną: nieskończone pole chromowanych monet, żetonów, kości i kart, przez które leci kamera (scroll = dolly, mysz = paralaksa + odpychanie obiektów, zmiana strony = skok "warp" z smugami). W tym samym kontekście renderują się obiekty 3D w kartach gier, menu, rankingu i scenach gier (drei `View`) — monety z lustrzaną podłogą, gemy, bomba, kurczak, rakieta, mini-plinko, koło, bębny.
- **Drugi canvas FX** nad interfejsem: fizyczny deszcz monet 3D przy wygranych.
- **Sloty:** bębny to prawdziwe cylindry 3D (16 ścian, nakręcenie, overshoot przy stopie, pionowy motion-blur SVG), linie wygranych rysowane na rzucie cylindra, cykliczne podświetlanie wygranych jak w automacie, kaskady dla slotów tumble.
- **Ruch:** kurtynowe przejścia stron (slaty + tytuł), custom kursor z etykietami (PLAY/SPIN/DRAG…), przyciski z "letter roll" i magnetyzmem, przypięta pozioma sekcja Originals (GSAP ScrollTrigger), karuzela 3D slotów do przeciągania, tablice split-flap, live tape zakładów, pełnoekranowe menu z podglądem 3D, takeover big-win.
- **Wydajność:** jeden kontekst WebGL na całą stronę, Lenis napędzany z pętli WebGL (DOM i 3D w tej samej klatce), adaptacyjny DPR (PerformanceMonitor), mniejsze pole obiektów na słabszych urządzeniach/mobile, three.js i wykresy ładowane leniwie, respektowanie `prefers-reduced-motion`.

## Stack

React 19 · Vite · Tailwind v4 · **reactbits.dev** (TextPressure, ScrollVelocity, SplitFlapText, DepthText, CountUp) · three.js + @react-three/fiber + drei · motion · GSAP ScrollTrigger · Lenis · NumberFlow · zustand · sonner · recharts · react-router · fontsource (self-hosted fonts).
Backend: Express 5 + wbudowane `node:sqlite` (Node ≥ 22.13), JWT, scrypt, rate-limit, SSE (live feed zakładów, licznik online).
