# Emberfall 0.4 · Kaldera

Otvor [Emberfall.html](Emberfall.html) v Chrome s WebGL 2. Hra funguje priamo zo súboru aj bez pripojenia. Hudba a zvuky sa spustia po kliknutí na **Spustiť zjazd**. Na porovnanie sú tu [verzia 0.3](releases/Emberfall-0.3.html), [verzia 0.2](releases/Emberfall-0.2.html) a [verzia 0.1](releases/Emberfall-0.1.html).

## Prvá jazda

Doska sa rozbehne sama. Zíď 2,36 km, kým vyprší čas alebo ťa dobehne lávová vlna. Na začiatku máš 86 herných sekúnd. Vľavo hore vidíš svoj náskok v metroch. Vyhni sa skalám a oranžovým kruhom pod padajúcimi balvanmi. Na štyroch miestach sa prepadá polovica trate. Tyrkysové šípky ukazujú bezpečnú stranu. Pred lávovou riekou počkaj na pokyn **Skoč!** a stlač Enter.

| Ruka | Klávesy | Akcia |
| --- | --- | --- |
| Ľavá | A / D | Zatoč doľava / doprava |
| Ľavá | W / S | Turbo / brzda |
| Pravá | Enter | Skok alebo presný dopad |
| Pravá | ← / → | Otočka o 360° doľava / doprava |
| Pravá | ↓ / ↑ | Salto vzad / vpred |

V **Ako hrať** môžeš zapnúť pôvodné ovládanie z verzie 0.2. Vtedy šípky riadia smer, turbo a brzdu. Skratky Q/E pre otočky, X/C pre saltá, Shift pre turbo a medzerník pre skok či dopad fungujú v oboch rozloženiach.

| Ďalšie klávesy | Akcia |
| --- | --- |
| Podrž B / L | Pohľad dozadu / na dosku |
| V | Na zemi prepni medzi plnou rotáciou z očí a stabilným horizontom |
| Ťahanie myšou | Krátke rozhliadnutie |
| Esc alebo P | Pauza a pokračovanie |
| R | Nový pokus |
| F / M | Celá obrazovka / zvuk |

Prejazd bránou pridá 3 sekundy a 25 bodov energie. Kryštál pridá 13 bodov energie. Každých šesť kryštálov bez nárazu ti dá sekundu navyše. Náraz stojí 3 sekundy, prejazd lávou 4 sekundy.

## Prvý trik

Na voľnom úseku stlač šípku nadol. Jazdec vyskočí a spraví salto vzad. Celé salto prebehne z očí jazdca. Uvidíš oblohu, potom lávovú vlnu hore nohami a nakoniec miesto dopadu. Rukavice a doska zostávajú v zábere. Počas rotácie sa spoločne spomalia jazdec, vlna aj časomiera. Stabilný režim zachová bežné tempo a pohľad dopredu a vypne blesky.

Keď biela značka vojde do tyrkysovej zóny, stlač Enter. Za prvé salto s presným dopadom dostaneš 600 bodov. Presný dopad pridá aj energiu a rýchlosť. Na prejazd trate stačí bežné pristátie bez stlačenia.

Rampy ťa vymrštia automaticky. Po odraze skús otočku a počas nej pridaj salto. Otočka má hodnotu 300 bodov, salto 450 a druhý trik v skoku sa počíta dvakrát. Za presný dopad získaš ďalších 150 bodov. Úspešná séria zvýši násobič až na 1,75×. Nedokončený trik ťa spomalí, preruší sériu a zruší body za daný skok. Za tesné minutie skaly získaš 100 bodov a 7 bodov energie.

## Výzvy

Skús spojiť dva triky v jednom skoku, trikrát presne pristáť počas jednej jazdy alebo dosiahnuť čas pod 1 minútu a 15 sekúnd. Každú výzvu môžeš splniť v inej úspešnej jazde. Po prejazde cieľom sa splnené výzvy, najlepší čas a skóre štýlu uložia lokálne, ak to prehliadač povolí. Verzia 0.4 používa rovnaké úložisko rekordov ako 0.3.

## Vývoj

Použi Node.js 22 alebo novší. Spusti postupne `npm ci`, `npm test` a `npm run build`. Príkaz `npm run test:browser` potrebuje lokálny Chrome. Test prehrá jazdu pomocou klávesov so simulovaným časom, overí výsledok a uloží snímky v priečinku `artifacts`.

- `src/course.js` obsahuje definíciu trate, súradnice, kolízie a pravidlá pohybu. Vzdialenosť je v metroch, bočný posun sa meria od stredu trasy.
- `src/freestyle.js` riadi let, triky a bodovanie. `src/motion.js` riadi kameru a pohyb jazdca.
- `src/world.js`, `surfaces.js`, `rider.js`, `deck.js`, `trails.js`, `rescue.js` a `sky.js` vytvárajú scénu, materiály, modely a panorámu.
- `src/atmosphere.js` riadi osvetlenie, paru a sopečné blesky. Model pre staršiu externú kameru v `src/athlete.js` zostal v zdrojovom kóde pre ďalšie použitie a nie je súčasťou distribučného súboru 0.4. `src/eruption.js` vytvára lávovú vlnu a rozpadajúce sa časti trate.
- `src/main.js` prepája vstupy z `src/controls.js` s hrou. `src/sound.js` syntetizuje hudbu a efekty cez Web Audio.
- Ďalší level môže vychádzať z dát `caldera`. Pri rozšírení bude potrebné doplniť výber trate, názvy v menu, profily terénu, rozloženie kulís a označenie brán. Tie sú zatiaľ prispôsobené Kaldere.

Distribučný súbor obsahuje Three.js a písma Barlow a Barlow Condensed vrátane licencií. Herné modely, textúry, zvuky a efekty vznikajú pri spustení z kódu.
