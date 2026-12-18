# Emberfall · Kaldera

Otvor [Emberfall.html](Emberfall.html) v Chrome s WebGL 2. Hra beží priamo zo súboru aj bez pripojenia. Hudba a zvuky sa spustia po kliknutí na **Spustiť zjazd**. Najrýchlejší čas úspešnej jazdy sa ukladá v lokálnom úložisku prehliadača, ak ho prehliadač povolí.

## Prvá jazda

Doska sa rozbehne sama a sleduje zákruty. Na prejdenie 2,36 km máš 86 sekúnd. Vyhýbaj sa čadičovým skalám a miestam označeným oranžovým kruhom. Pred lávou počkaj na pokyn **Skoč!** a stlač medzerník. Rampa ťa vymrští automaticky.

| Klávesy | Akcia |
| --- | --- |
| A / D alebo ← / → | Presun do strán |
| Medzerník | Skok |
| Shift, W alebo ↑ | Turbo |
| S alebo ↓ | Brzdenie |
| Ťahanie myšou | Krátke rozhliadnutie |
| Esc alebo P | Pauza a pokračovanie |
| R | Nový pokus |
| F / M | Celá obrazovka / zvuk |

Prejazd bránou pridá 3 sekundy a 25 bodov energie. Kryštál pridá 13 bodov energie. Každých šesť kryštálov bez nárazu ti dá sekundu navyše. Náraz stojí 3 sekundy, prejazd lávou 4 sekundy.

## Vývoj

Použi Node.js 22 alebo novší. Spusti postupne `npm ci`, `npm test` a `npm run build`. Príkaz `npm run test:browser` potrebuje lokálny Chrome. Test prehrá jazdu pomocou klávesov so simulovaným časom, overí výsledok a uloží snímky v priečinku `artifacts`.

- `src/course.js` obsahuje definíciu trate, súradnice, kolízie a pravidlá pohybu. Vzdialenosť je v metroch, bočný posun sa meria od stredu trasy.
- `src/world.js`, `surfaces.js`, `rider.js`, `rescue.js` a `sky.js` vytvárajú scénu, materiály, modely a panorámu.
- `src/main.js` prepája vstupy s hrou. `src/sound.js` syntetizuje hudbu a efekty cez Web Audio.
- Ďalší level môže vychádzať z dát `caldera`. Pri rozšírení bude potrebné doplniť výber trate, názvy v menu, profily terénu, rozloženie kulís a označenie brán. Tie sú zatiaľ prispôsobené Kaldere.

Distribučný súbor obsahuje Three.js a písma Barlow a Barlow Condensed vrátane licencií. Herné modely, textúry, zvuky a efekty vznikajú pri spustení z kódu.
