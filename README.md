# zGambling — neonowe kasyno (play-money)

Kasyno na wirtualne coiny: **50 gier — 26 Originals + 24 sloty**, poziomy graczy, czat na żywo, animacje 3D, panel admina.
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

### Docker (VPS)

Wymaga tylko Dockera z pluginem compose (`curl -fsSL https://get.docker.com | sh`).

```bash
git clone https://github.com/ZunekT/zGambling.git zgambling
cd zgambling
docker compose up -d --build          # → http://IP-serwera:6174
```

- Baza SQLite leży w wolumenie `zgambling_data` (przetrwa restart, aktualizację i przebudowę obrazu).
- Aktualizacja: `git pull && docker compose up -d --build`.
- Logi: `docker compose logs -f app` · stop: `docker compose down` (dane zostają; `down -v` je kasuje).
- Domyślny port na serwerze to **6174** (wolny? `ss -ltn | grep :6174` — brak wyniku = wolny). Inny ustawisz przez `APP_PORT` w `.env`.
- Ustawienia w pliku `.env` obok `docker-compose.yml` (wzór: `deploy/env.example`): port (`APP_PORT`), `TRUST_PROXY`, `JWT_SECRET`, `DOMAIN`.
- **Domena + HTTPS (Caddy, automatyczny certyfikat):** rekord A domeny na IP serwera, wolne porty 80/443, w `.env` ustaw
  `COMPOSE_PROFILES=https`, `DOMAIN=casino.example.com` i `APP_PORT=127.0.0.1:6174`, potem `docker compose up -d --build`.
- Budowanie obrazu potrzebuje ok. 1 GB RAM — na VPS z 1 GB dodaj swap.
- Jeśli na serwerze działa już nginx: `APP_PORT=127.0.0.1:6174 docker compose up -d --build` i konfiguracja z `deploy/nginx.conf` (+ `certbot --nginx`).
- Backup bazy: `docker compose cp app:/data ./backup-data`.

Zmienne środowiskowe (opcjonalne): `PORT` (3001), `DATA_DIR` (./data — plik SQLite), `JWT_SECRET` (domyślnie generowany i zapisywany w bazie).

## Gry (50)

Katalog wszystkich gier: **`/games`** — pokoje, wyszukiwarka (`/`), sortowanie, ulubione (gwiazdka) i „ostatnio grane”.

| Pokój | Gry |
|---|---|
| **Card room** | Blackjack (3:2, dealer stoi na 17, double) · Hi-Lo (łańcuch typów, cash-out) · Video Poker (Jacks or Better 9/6) · Baccarat (punto banco + pary) · Dragon Tiger |
| **Table games** | Ruletka europejska (pełny stół: numery, kolory, tuziny, kolumny) · Sic Bo (big/small, sumy, dublety, triple) · Keno (do 10 z 40, 3 profile ryzyka, auto-bet) · Wheel |
| **Cash-out** | Mines · Neon Crossing · Crash (live mnożnik + auto cash-out) · Tower (9 pięter, 5 trudności) · Pump (balon) · Penalty (karne vs bramkarz) · Kamień-papier-nożyce (podwajanie serii) |
| **Instant** | Coinflip · Diamonds · Plinko · Limbo · Dice · Cases (4 skrzynki, rzadkości) · Zdrapki (zdrapywanie kursorem) · Darts (auto-bet) · Kubki · Drone Derby |
| **Sloty (24)** | 3×3 classic, 5×3 / 20 linii, 243 i 1024 ways, 6×5 pay-anywhere z mnożnikami, **7×7 connected clusters** z kaskadami. Mechaniki: **rozszerzające się wildy**, **wildy z mnożnikiem ×2–×5**, **sticky wildy w free spinach**, **mnożnik kaskad**, free spiny z retriggerami, autoplay, turbo, paytable. |

Originals mają RTP 99% (gry stołowe — swoje klasyczne RTP, np. ruletka 97,3%), sloty ~96,5%.
Cała logika gier jest **po stronie serwera** (klient tylko animuje wynik), a każdy wynik jest *provably fair*:
`HMAC_SHA256(serverSeed, clientSeed:nonce:round)` — użytkownik widzi hash seeda, może zmienić client seed i zrotować server seed, żeby zweryfikować stare zakłady. Karty są tasowane z tego samego RNG.

RTP slotów strojony symulacją Monte-Carlo: `node server/tools/rtp.js 200000 [slotId]`.

## Poziomy i czat

- **Poziomy:** XP = postawione coiny (każda gra się liczy). Awans wypłaca `25 × poziom` coinów, rangi Rookie → Regular → High roller → Shark → Whale → Legend. Odznaka z paskiem postępu w górnym pasku, animacja awansu, drabinka rang w profilu.
- **Czat na żywo** (SSE): poziom przy nicku, tag Staff dla adminów, automatyczne ogłoszenia dużych wygranych (≥50×) i co 5 poziomów. Admin może usuwać wiadomości, czyścić czat i wyciszać graczy (10 min / 1 h / 24 h).

## Panel admina (`/admin`)

- Dashboard: profit kasyna, wagered, RTP realne, wykresy 14 dni, profit per gra (auto-refresh)
- Użytkownicy: wyszukiwanie/sortowanie, **dodawanie / odejmowanie / ustawianie coinów** (z powodem i historią), ban, nadanie admina, reset hasła, usunięcie, historia zakładów
- Zakłady i transakcje (log wszystkich zmian salda)
- Ustawienia: saldo startowe, daily bonus, min/max bet, baner ogłoszeń (live), **otwieranie/zamykanie każdej z 26 gier i każdego slotu osobno** (zmiana dociera do graczy na żywo), przełączniki czatu i nagród za poziomy, **giveaway coinów dla wszystkich** (toast na żywo u graczy)
- Gracze: poziom i ranga, wyciszanie na czacie

## Design

Kierunek: edytorski "house of chance" — grafitowa czerń, jeden kwaśny akcent (acid `#d4ff3a`), ember dla przegranych, hairline'y, ostre narożniki, numerowane sekcje. Zero gradientów fiolet-róż, zero glassmorphismu, zero emoji jako ikon.

- **Typografia:** Archivo Variable (oś szerokości 62–125% — litery nagłówków rozciągają się pod kursorem), Instrument Serif italic na akcenty, Martian Mono na liczby/etykiety, Noto Emoji (monochromatyczny) jako baza symboli slotów — renderowanych jako SVG z gradientem i "wybitą" głębią.
- **Jeden globalny canvas WebGL** (`src/three/Stage.tsx`) za całą stroną: nieskończone pole chromowanych monet, żetonów, kości i kart, przez które leci kamera (scroll = dolly, mysz = paralaksa + odpychanie obiektów, zmiana strony = skok "warp" z smugami). W tym samym kontekście renderują się obiekty 3D w kartach gier, menu, rankingu i scenach gier (drei `View`) — monety z lustrzaną podłogą, gemy, bomba, kurczak, rakieta, mini-plinko, koło, bębny.
- **Drugi canvas FX** nad interfejsem: fizyczny deszcz monet 3D przy wygranych.
- **Sloty:** bębny to prawdziwe cylindry 3D (16 ścian, nakręcenie, overshoot przy stopie, pionowy motion-blur SVG), linie wygranych rysowane na rzucie cylindra, cykliczne podświetlanie wygranych jak w automacie, kaskady dla slotów tumble.
- **Ruch:** kurtynowe przejścia stron (slaty + tytuł), custom kursor z etykietami (PLAY/SPIN/DRAG…), przyciski z "letter roll" i magnetyzmem, przypięta pozioma sekcja Originals (GSAP ScrollTrigger), lista „Card room & tables” z podglądem 3D podążającym za kursorem, karuzela 3D slotów do przeciągania, tablice split-flap, live tape zakładów, pełnoekranowe menu z indeksem wszystkich gier i podglądem 3D, takeover big-win, pasy wyniku zwijające się w znacznik.
- **Gry stołowe i karciane:** wspólne komponenty kart (odwracanie 3D), żetonów (rack, undo, 2×) i rund wieloetapowych z wznawianiem po odświeżeniu; ruletka z przechylonym kołem SVG i kulką, crash z wykresem na żywo i przyspieszającym światem 3D w tle.
- **Wydajność:** jeden kontekst WebGL na całą stronę, Lenis napędzany z pętli WebGL (DOM i 3D w tej samej klatce), adaptacyjny DPR (PerformanceMonitor), mniejsze pole obiektów na słabszych urządzeniach/mobile, three.js i wykresy ładowane leniwie, respektowanie `prefers-reduced-motion`.

## Stack

React 19 · Vite · Tailwind v4 · **reactbits.dev** (TextPressure, ScrollVelocity, SplitFlapText, DepthText, CountUp) · three.js + @react-three/fiber + drei · motion · GSAP ScrollTrigger · Lenis · NumberFlow · zustand · sonner · recharts · react-router · fontsource (self-hosted fonts).
Backend: Express 5 + wbudowane `node:sqlite` (Node ≥ 22.13), JWT, scrypt, rate-limit, SSE (live feed zakładów, licznik online).
