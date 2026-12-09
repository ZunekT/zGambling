# zGambling — neonowe kasyno (play-money)

Kasyno na wirtualne coiny: **80 gier — 44 Originals + 36 slotów**, klub VIP z 11 rangami, rakeback i cały hub nagród, jackpot, dzienny wyścig, czat z deszczem coinów i napiwkami, animacje 3D, panel admina.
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
- Port wystawiony bezpośrednio (bez Caddy/nginx przed aplikacją): ustaw `TRUST_PROXY=0`, inaczej limit logowań da się obejść podrabianym nagłówkiem `X-Forwarded-For`.
- Docker otwiera opublikowane porty z pominięciem `ufw`, więc żeby port aplikacji był dostępny tylko przez proxy, użyj `APP_PORT=127.0.0.1:6174` (samo `ufw deny` nie wystarczy).
- Backup bazy (najpewniejszy przy zatrzymanej aplikacji, kilka sekund przerwy):
  `docker compose stop app && docker compose cp app:/data ./backup-$(date +%F) && docker compose start app`
- Przywrócenie kopii (pliki muszą należeć do użytkownika `node`, stąd `chown`):
  `docker compose stop app && docker compose run --rm --no-deps --user root -v "$PWD/backup-2026-01-31:/backup" app sh -c 'cp -a /backup/. /data/ && chown -R node:node /data' && docker compose start app`

Zmienne środowiskowe (opcjonalne): `PORT` (3001), `DATA_DIR` (./data — plik SQLite), `JWT_SECRET` (domyślnie generowany i zapisywany w bazie).

## Gry (80)

Katalog wszystkich gier: **`/games`** — pokoje, wyszukiwarka (`/`), sortowanie, ulubione (gwiazdka) i „ostatnio grane”.

| Pokój | Gry |
|---|---|
| **Card room (11)** | Blackjack (3:2, dealer stoi na 17, double) · Hi-Lo (łańcuch typów, cash-out) · Video Poker (Jacks or Better 9/6) · Deuces Wild · Baccarat (punto banco + pary) · Dragon Tiger · Three Card Poker (ante/play + Pair Plus) · Casino Hold'em (flop, call/fold, kwalifikacja dealera) · Casino War · Red Dog · Andar Bahar |
| **Table games (9)** | Ruletka europejska (pełny stół) · Sic Bo · Craps (pass, field, hardways…) · Money Wheel (54 kieszenie, 6 progów) · Lucky Seven · Dice Poker (5 kości, przerzut) · Bingo (3 tryby) · Keno (do 10 z 40) · Wheel |
| **Cash-out (8)** | Mines · Neon Crossing · Crash (live mnożnik + auto cash-out) · Tower · Pump · Penalty · Kamień-papier-nożyce · Vault (sejf, tarcze z alarmami) |
| **Instant (16)** | Coinflip · Diamonds · Plinko · Limbo · Dice · Cases · Zdrapki · Darts · Kubki · Drone Derby · Oracle (karty wróżby) · Booster (paczki kart) · Glide · Hoops · Bowling · Deep Cast (łowienie z trzech głębokości) |
| **Sloty (36)** | 3×3 classic, 5×3 / 20 linii, 243 i 1024 ways, 6×5 pay-anywhere z mnożnikami, **7×7 connected clusters** z kaskadami. Mechaniki: **linie płacące w obie strony**, **symbole-niespodzianki** (wszystkie pudełka odsłaniają ten sam symbol, czasem wilda), **wędrujące wildy** (w free spinach przesuwają się o bęben w lewo), **rosnący mnożnik free spinów**, rozszerzające się wildy, wildy z mnożnikiem, sticky wildy, mnożnik kaskad, free spiny z retriggerami, **zakup bonusu** (32 maszyny), autoplay, turbo, paytable. |

Autobet (liczba zakładów, progresja na wygranej/przegranej, limit stawki, stop na zysku/stracie/pojedynczej dużej wygranej, presety, wykres serii) jest m.in. w Dice, Limbo, Keno, Darts, Bingo i nowych grach instant.

Originals mają RTP 99% (gry stołowe — swoje klasyczne RTP, np. ruletka 97,3%), sloty ~96,5%.
Cała logika gier jest **po stronie serwera** (klient tylko animuje wynik), a każdy wynik jest *provably fair*:
`HMAC_SHA256(serverSeed, clientSeed:nonce:round)` — użytkownik widzi hash seeda, może zmienić client seed i zrotować server seed, żeby zweryfikować stare zakłady. Karty są tasowane z tego samego RNG.

RTP slotów strojony symulacją Monte-Carlo: `node server/tools/rtp.js 200000 [slotId]`, cena zakupu bonusu tak, żeby kupiona funkcja też zwracała 96,5%: `node server/tools/rtp.js 40000 [slotId] --buy`.

## VIP i nagrody

- **Klub VIP (`/vip`):** 11 rang od Bronze przez Silver, Gold, Platinum I–III i Diamond I–III do Obsidian, zdobywanych łącznym wagerem (nie spadają). Każda ranga to wyższy rakeback, większe reloady, mocniejsze koło i jednorazowa nagroda za awans; ranga widoczna w górnym pasku, na czacie, w rankingu i na profilach.
- **Hub nagród (`/rewards`):** rakeback (5–25% przewagi kasyna z każdego zakładu, odbierany kiedy chcesz), nagrody za rangi, daily bonus (mnożnik rangi), weekly i monthly reload, weekly cashback od strat, codzienne koło fortuny, 3 dzienne misje, kody promo, program poleceń (link `?ref=KOD`, bonus dla znajomego i prowizja od jego zakładów), 41 osiągnięć.
- **Jackpot progresywny:** część każdej stawki zasila pulę, każdy zakład w dowolnej grze może ją trafić (provably fair, z seedów gracza).
- **Dzienny wyścig:** top 10 graczy z największym wagerem dnia (UTC) dzieli pulę; tabela, odliczanie i wyniki poprzedniego dnia w rankingu.
- **Społeczność:** napiwki (`/tip gracz kwota`), deszcz coinów na czacie (`/rain kwota` albo przycisk, łapie każdy kto zdąży), @wzmianki, publiczne karty graczy po kliknięciu nicku, powiadomienia (dzwonek).
- **Odpowiedzialna gra:** dzienny limit wageru i strat, samowykluczenie na 1/7/30 dni.

## Poziomy i czat

- **Poziomy:** XP = postawione coiny (każda gra się liczy). Awans wypłaca `25 × poziom` coinów, rangi Rookie → Regular → High roller → Shark → Whale → Legend. Odznaka z paskiem postępu w górnym pasku, animacja awansu, drabinka rang w profilu.
- **Czat na żywo** (SSE): emblemat rangi i poziom przy nicku, tag Staff dla adminów, karta deszczu coinów, narzędzia napiwku i deszczu, komendy `/tip` `/rain` `/help`, @wzmianki, automatyczne ogłoszenia dużych wygranych, awansów, jackpota i wyników wyścigu. Admin może usuwać wiadomości, czyścić czat i wyciszać graczy (10 min / 1 h / 24 h).

## Panel admina (`/admin`)

- Dashboard: profit kasyna, wagered, RTP realne, wykresy 14 dni, profit per gra (auto-refresh)
- Użytkownicy: wyszukiwanie/sortowanie, **dodawanie / odejmowanie / ustawianie coinów** (z powodem i historią), ban, nadanie admina, reset hasła, usunięcie, historia zakładów
- Zakłady i transakcje (log wszystkich zmian salda)
- Ustawienia: saldo startowe, daily bonus, min/max bet, baner ogłoszeń (live), **otwieranie/zamykanie każdej z 44 gier i każdego slotu osobno** (zmiana dociera do graczy na żywo), przełączniki czatu, nagród za poziomy, rakebacku, reloadów, misji, poleceń, jackpota, wyścigu, napiwków i deszczu, **giveaway coinów dla wszystkich** (toast na żywo u graczy)
- Promocje: kody promo (kwota, limit użyć, ważność, minimalna ranga), deszcz od kasyna i automatyczny deszcz, podgląd i ustawianie jackpota (pula startowa, zasilanie, szansa), pula dziennego wyścigu, bonus za polecenie
- Gracze: poziom i ranga, wyciszanie na czacie

## Design

Kierunek: edytorski "house of chance" — grafitowa czerń, jeden kwaśny akcent (acid `#d4ff3a`), ember dla przegranych, hairline'y, ostre narożniki, numerowane sekcje. Zero gradientów fiolet-róż, zero glassmorphismu, zero emoji jako ikon.

- **Typografia:** Archivo Variable (oś szerokości 62–125% — litery nagłówków rozciągają się pod kursorem), Instrument Serif italic na akcenty, Martian Mono na liczby/etykiety, Noto Emoji (monochromatyczny) jako baza symboli slotów — renderowanych jako SVG z gradientem i "wybitą" głębią.
- **Jeden globalny canvas WebGL** (`src/three/Stage.tsx`) za całą stroną: nieskończone pole chromowanych monet, żetonów, kości i kart, przez które leci kamera (scroll = dolly, mysz = paralaksa + odpychanie obiektów, zmiana strony = skok "warp" z smugami). W tym samym kontekście renderują się obiekty 3D w kartach gier, menu, rankingu i scenach gier (drei `View`) — monety z lustrzaną podłogą, gemy, bomba, kurczak, rakieta, mini-plinko, koło, bębny.
- **Drugi canvas FX** nad interfejsem: fizyczny deszcz monet 3D przy wygranych.
- **Sloty:** bębny to prawdziwe cylindry 3D (16 ścian, nakręcenie, overshoot przy stopie, pionowy motion-blur SVG), linie wygranych rysowane na rzucie cylindra, cykliczne podświetlanie wygranych jak w automacie, kaskady dla slotów tumble.
- **Ruch:** kurtynowe przejścia stron (slaty + tytuł), custom kursor z etykietami (PLAY/SPIN/DRAG…), przyciski z "letter roll" i magnetyzmem, przypięta pozioma sekcja Originals (GSAP ScrollTrigger), lista „Card room & tables” z podglądem 3D podążającym za kursorem, karuzela 3D slotów do przeciągania, tablice split-flap, live tape zakładów, pełnoekranowe menu z indeksem wszystkich gier i podglądem 3D, takeover big-win, pasy wyniku zwijające się w znacznik.
- **Gry stołowe i karciane:** wspólne komponenty kart (odwracanie 3D), żetonów (rack, undo, 2×) i rund wieloetapowych z wznawianiem po odświeżeniu; ruletka z przechylonym kołem SVG i kulką, crash z wykresem na żywo i przyspieszającym światem 3D w tle.
- **Nowe w tej wersji:** sekcja „The club” na stronie głównej (drabinka rang, jackpot na żywo, dzisiejszy wyścig), dolna nawigacja na telefonach, sukno na stołach (zielone, granatowe, bordowe), licznik sesji z wykresem zysku, preloader przy pierwszej wizycie, przejścia nagłówków sekcji naprawione na wszystkich stronach.
- **Wydajność:** jeden kontekst WebGL na całą stronę, Lenis napędzany z pętli WebGL (DOM i 3D w tej samej klatce), adaptacyjny DPR (PerformanceMonitor), mniejsze pole obiektów na słabszych urządzeniach/mobile, three.js i wykresy ładowane leniwie, respektowanie `prefers-reduced-motion`.

## Stack

React 19 · Vite · Tailwind v4 · **reactbits.dev** (TextPressure, ScrollVelocity, SplitFlapText, DepthText, CountUp) · three.js + @react-three/fiber + drei · motion · GSAP ScrollTrigger · Lenis · NumberFlow · zustand · sonner · recharts · react-router · fontsource (self-hosted fonts).
Backend: Express 5 + wbudowane `node:sqlite` (Node ≥ 22.13), JWT, scrypt, rate-limit, SSE (live feed zakładów, licznik online).
