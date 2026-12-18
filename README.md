# Emberfall 0.2 · Kaldera

Otvor [Emberfall.html](Emberfall.html) v Chrome s WebGL 2. Hra beží priamo zo súboru aj bez pripojenia. Hudba a zvuky sa spustia po kliknutí na **Spustiť zjazd**. Najrýchlejší čas a najvyššie skóre štýlu z úspešných jázd sa ukladajú v lokálnom úložisku prehliadača, ak ho prehliadač povolí.

Na porovnanie môžeš spustiť aj [pôvodnú verziu 0.1](releases/Emberfall-0.1.html).

## Prvá jazda

Doska sa rozbehne sama a sleduje zákruty. Na prejdenie 2,36 km máš 86 sekúnd. Vyhýbaj sa čadičovým skalám a miestam označeným oranžovým kruhom. Pred lávou počkaj na pokyn **Skoč!** a stlač medzerník. Rampa ťa vymrští automaticky.

| Klávesy | Akcia |
| --- | --- |
| A / D alebo ← / → | Zatáčanie s náklonom dosky |
| Medzerník | Skok, opätovné stlačenie tesne pred pristátím pre presný dopad |
| Q / E vo vzduchu | Otočka o 360° doľava / doprava |
| X / C vo vzduchu | Salto vzad / vpred |
| Drž L | Pohľad na dosku a viazanie |
| V | Prepnutie medzi stabilnou kamerou a plnou rotáciou pri trikoch |
| Shift, W alebo ↑ | Turbo |
| S alebo ↓ | Brzdenie |
| Ťahanie myšou | Krátke rozhliadnutie |
| Esc alebo P | Pauza a pokračovanie |
| R | Nový pokus |
| F / M | Celá obrazovka / zvuk |

Prejazd bránou pridá 3 sekundy a 25 bodov energie. Kryštál pridá 13 bodov energie. Každých šesť kryštálov bez nárazu ti dá sekundu navyše. Náraz stojí 3 sekundy, prejazd lávou 4 sekundy.

## Prvý trik

Na voľnom úseku ťukni na medzerník a hneď po odraze stlač E. Keď biela značka vojde do tyrkysovej zóny, znova ťukni na medzerník. Za prvú otočku s presným dopadom dostaneš 450 bodov. Presný dopad pridá aj energiu a rýchlosť. Ak chceš iba bezpečne dôjsť do cieľa, triky aj načasovanie dopadu môžeš vynechať.

Na rampe skús otočku a potom salto. Druhý trik zadaj v druhej polovici prvého. Otočka má hodnotu 300 bodov, salto 450 a druhý trik v skoku sa počíta dvakrát. Za presný dopad získaš ďalších 150 bodov. Úspešná séria zvýši násobič až na 1,75×. Nedokončený trik ťa spomalí, preruší sériu a zruší body za daný skok. Za tesné minutie skaly získaš 100 bodov a 7 bodov energie.

## Vývoj

Použi Node.js 22 alebo novší. Spusti postupne `npm ci`, `npm test` a `npm run build`. Príkaz `npm run test:browser` potrebuje lokálny Chrome. Test prehrá jazdu pomocou klávesov so simulovaným časom, overí výsledok a uloží snímky v priečinku `artifacts`.

- `src/course.js` obsahuje definíciu trate, súradnice, kolízie a pravidlá pohybu. Vzdialenosť je v metroch, bočný posun sa meria od stredu trasy.
- `src/freestyle.js` riadi let, triky a bodovanie. `src/motion.js` riadi kameru a pohyb jazdca.
- `src/world.js`, `surfaces.js`, `rider.js`, `deck.js`, `trails.js`, `rescue.js` a `sky.js` vytvárajú scénu, materiály, modely a panorámu.
- `src/main.js` prepája vstupy s hrou. `src/sound.js` syntetizuje hudbu a efekty cez Web Audio.
- Ďalší level môže vychádzať z dát `caldera`. Pri rozšírení bude potrebné doplniť výber trate, názvy v menu, profily terénu, rozloženie kulís a označenie brán. Tie sú zatiaľ prispôsobené Kaldere.

Distribučný súbor obsahuje Three.js a písma Barlow a Barlow Condensed vrátane licencií. Herné modely, textúry, zvuky a efekty vznikajú pri spustení z kódu.
