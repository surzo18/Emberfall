# Emberfall 0.9.1 · Skoky a triky

<p><img src="./docs/stack/javascript.svg" alt="JavaScript" height="32"> <img src="./docs/stack/threedotjs.svg" alt="Three.js" height="32"> <img src="./docs/stack/webgl.svg" alt="WebGL 2" height="32"> <img src="./docs/stack/esbuild.svg" alt="esbuild" height="32"> <img src="./docs/stack/playwright.svg" alt="Playwright" height="32"></p>

Otvor [Emberfall.html](Emberfall.html) v Chrome s WebGL 2. Hra funguje priamo zo súboru aj bez pripojenia. Hudba a zvuky sa spustia po kliknutí na **Spustiť zjazd**. Na porovnanie sú tu [verzia 0.9](releases/Emberfall-0.9.html), [verzia 0.8](releases/Emberfall-0.8.html), [verzia 0.7](releases/Emberfall-0.7.html), [verzia 0.6](releases/Emberfall-0.6.html), [verzia 0.5](releases/Emberfall-0.5.html), [verzia 0.4](releases/Emberfall-0.4.html), [verzia 0.3](releases/Emberfall-0.3.html), [verzia 0.2](releases/Emberfall-0.2.html) a [verzia 0.1](releases/Emberfall-0.1.html).

[Spustiť hru v prehliadači](https://surzo18.github.io/Emberfall/Emberfall.html) · [Ako funguje pristátie](README.md#how-to-review-a-landing) · [Výsledky testov](https://github.com/surzo18/Emberfall/actions/workflows/check.yml)

## Ako skočiť

Skús **Tréning → Voľná jazda**. Najprv ťukni do **Enteru** a nechaj jazdca pristáť. Potom na zemi stlač iba **→** na otočku alebo **↓** na salto vzad. Tréning ťa prevedie týmito tromi krokmi bez prekážok. Počas triku sleduj svah. Názov a body sa zobrazia po dopade.

## Prvá jazda

Doska sa rozbehne sama. Zíď 3,24 km, kým vyprší čas alebo ťa dobehne lávová vlna. Na začiatku máš 90 herných sekúnd. Vľavo hore vidíš svoj náskok v metroch. Vyhni sa skalám a oranžovým kruhom pod padajúcimi balvanmi. Počas zjazdu sa na trať valia balvany a z puklín vystrekujú gejzíry lávy. Na štyroch miestach sa prepadá polovica trate. Na hornom svahu obíď horiaci vrak vrtuľníka. Pri závale sleduj pukliny a počúvaj, z ktorej strany sa valí skala. Výstraha označuje polohu prekážky. Keď sa zobrazí **Preskoč lávu** alebo **Skoč z útesu**, stlač raz Enter alebo medzerník. Na dotykovej obrazovke ťukni na ↑. Hra si pokyn zapamätá a načasuje odraz podľa rýchlosti. Bez odrazu z útesu jazdu nedokončíš.

| Ruka | Klávesy | Akcia |
| --- | --- | --- |
| Ľavá | A / D | Zatoč doľava / doprava |
| Ľavá | W / S | Turbo / brzda |
| Pravá | Enter | Skok, grab pri podržaní alebo postavenie po páde |
| Pravá | ← / → | Otočka o 360° doľava / doprava |
| Pravá | ↓ / ↑ | Salto vzad / vpred |

V **Ako hrať** môžeš zapnúť pôvodné ovládanie z verzie 0.2. Vtedy šípky riadia smer, turbo a brzdu. Skratky Q/E pre otočky, X/C pre saltá, Shift pre turbo a medzerník pre skok fungujú v oboch rozloženiach.

| Ďalšie klávesy | Akcia |
| --- | --- |
| Podrž B / L | Pohľad dozadu / na dosku |
| V | Na zemi prepni medzi plnou rotáciou z očí a stabilným horizontom |
| Ťahanie myšou | Krátke rozhliadnutie |
| Esc alebo P | Pauza a pokračovanie |
| R | Nový pokus |
| G | Zapnúť alebo vypnúť ducha najlepšej jazdy |
| F / M | Celá obrazovka / zvuk |

Prejazd bránou pridá 3 sekundy a 25 bodov energie. Kryštál pridá 13 bodov energie. Každých šesť kryštálov bez nárazu ti dá sekundu navyše. Náraz stojí 3 sekundy, prejazd lávou 4 sekundy.

## Ako zvládnuť horný svah

V ponuke **Tréning → Voľná jazda** máš prvých 640 metrov pre seba bez prekážok, vlny a časomiery. Svah má miestami šírku až 110 metrov. Sleduj, ako sklon terénu mení smer a rýchlosť dosky. V úzkych pasážach ti hra so smerom čiastočne pomáha.

- **Drift** skús nad 58 km/h. Podrž S spolu s A alebo D. Keď sa objaví **DRIFT · PUSŤ BRZDU**, uvoľni S. Čistý výjazd pridá 175 bodov, 10 energie a rýchlosť.
- **Skratky** v ostrom zjazde vedú cez tri tyrkysové bránky pri skalách. Každá pridá 500 bodov a 24 energie a v cieli odráta sekundu. Ak ostaneš v strede svahu, približne na 446. metri ťa prúd pary vymrští do vzduchu. Skús vo výskoku salto.
- **Po páde** stlač Enter alebo medzerník pri výzve **Postav sa**. Zdvihneš sa skôr a získaš 12 energie. Ak nič nestlačíš, jazdec vstane sám. Pád z mosta alebo do priepasti môže ukončiť pokus.

Na výber máš štyri erupcie. Líšia sa stranou závalov, prepadmi a rozložením kruhov. Klávesom **R** zopakuješ rovnakú jazdu. Po neúspechu môžeš zvoliť **Trénovať** a precvičiť si konkrétny úsek. Tréning ponúka šesť úsekov okrem voľnej jazdy a nemení rekordy ani výbavu. Tlačidlom **Iná erupcia** spustíš ďalší variant trate.

## Výzva Zlatá žila

Na odomknutie zlatej dosky a rukavíc zvládni nasledujúce štyri úlohy v jednom zjazde až do cieľa. Na odmenu stačí aj prvá erupcia.

1. **Wallride.** Za prvou dvojicou tyrkysových brán vyjdi na strmý bok horného svahu. Pri rýchlosti nad 58 km/h prejdi po stene aspoň 24 metrov. Získaš 450 bodov a 15 energie.
2. **Grab.** Vo výskoku podrž Enter alebo medzerník, kým rukou nechytíš dosku. Môžeš pridať otočku alebo salto. Jazdec dosku pred dopadom pustí sám. Za grab získaš 250 bodov po úspešnom pristátí.
3. **Grind.** Na prvom rázcestí zvoľ ľavý most. Pri rýchlosti nad 58 km/h pusť smer aj brzdu nad zlatou koľajnicou. Za 26 metrov získaš 300 bodov a 10 energie. Pred debnou zahni alebo skoč.
4. **Čistá štôlňa.** Po zemetrasení na druhom rázcestí prejdi stredom medzi červenými čiarami. Za každou padajúcou mrežou zmeň stranu podľa tyrkysovej šípky. Za prejazd bez nárazu získaš 1 200 bodov a v cieli odpočet 5 sekúnd.

Poradie trikov je ľubovoľné. V tréningu si ich môžeš nacvičiť samostatne. Na vyskúšanie skratky vyber **Baňa**, na posledný skok **Útes a pobrežie**.

## Ako využiť FLOW

Pri vysokej rýchlosti má doska väčšiu zotrvačnosť. Po prudkej zmene smeru alebo tvrdom dopade na chvíľu stratí priľnavosť. Ak sa na okraji rozsvieti ukazovateľ rovnováhy, pusť smer, pribrzdi alebo zatoč späť. Ak budeš ďalej tlačiť dosku za okraj, spadneš.

Adrenalín získavaš za tesné prejazdy, triky a prelety cez kruhy. Extra adrenalín získaš za trik nad lávou alebo tesný prelet ponad vežu či spodnou časťou skalného oblúka. Pri 100 % sa automaticky spustí **FLOW**. Obraz sa na okamih spomalí a hudba zrýchli. Na štyri herné sekundy získaš silnejší ťah a turbo na doske nemíňa energiu. Náraz alebo tvrdé pristátie po lete preruší FLOW.

## Z vrcholu na pobrežie

| Úsek | Čo sa deje |
| --- | --- |
| 0 – 640 m · Horný svah | Erupcia zasiahne vrtuľník. Vyber si stopu okolo vraku a vyhni sa prvému závalu. |
| 640 – 1 120 m · Kráter | Na prvom rázcestí si zvoľ most alebo let. |
| 1 120 – 1 440 m · Voľný svah | Trať sa rozšíri až na 57 m. Po bokoch sa dá obísť láva. Na oboch stranách sú tri bránky s vlajkami. Každá pridá 350 bodov a 15 energie. Mimo FLOW a zotavovania po náraze pridá aj 35 adrenalínu. |
| 1 440 – 2 000 m · Opustená baňa | V tuneli sa rúcajú trámy. Za východom sa otvárajú tri cesty cez priepasť. |
| 2 000 – 2 560 m · Horiaci les | Popol zakryje slnko a tlaková vlna láme stromy. Vyhni sa balvanom a poslednému závalu. |
| 2 560 – 3 240 m · Pobrežie | Preleť 400 m ponad more a na doske sa dostaň na pristávaciu plošinu pred vlnou. |

## Ktorou cestou pôjdeš?

Pri prvých dvoch priepastiach rozhoduje poloha dosky vo chvíli, keď prejdeš popod tabuľu. Zvýraznená možnosť hore na obrazovke ukazuje, kam práve smeruješ. Na prvom rázcestí otvoríš v strede wingsuit. Na druhom rázcestí ťa stred zavedie do štôlne.

| Miesto | Vľavo | Stred | Vpravo |
| --- | --- | --- | --- |
| 800 m · Zuby kaldery | Banský most | Let | Let |
| 1 680 m · Čierna štrbina | Let | Štôlňa | Banský most |
| 2 560 m · Pobrežie | Skok a let | Skok a let | Skok a let |

Most sa za tebou rozpadá. Kryštály ťa prevedú pomedzi debny. Pred koncom je rampa na dvojitý trik. Za prejazd dostaneš 20 bodov energie navyše.

**Wingsuit sa otvorí automaticky.** Pusť turbo a leť šípkami. Doľava a doprava zatáčaš, hore stúpaš, dole klesáš. Môžeš použiť aj A/D, S na stúpanie a W na klesanie. Krátkymi stlačeniami nasmeruj malý zameriavač do kruhu. Tyrkysová farba znamená, že máš dobrý smer. Za každý ďalší kruh v sérii dostaneš o 200 bodov viac. Podľa erupcie sa používa jedno z dvoch rozložení kruhov.

Vyhni sa skalným vežiam a preleť cez otvor v skalnom oblúku. Prvý náraz do skaly poškodí krídlo a stojí tri sekundy. Druhý náraz počas toho istého letu ukončí pokus. Pri poslednom, oranžovom kruhu sa drž v strede a uvoľni výškové ovládanie. Čisté pristátie pridá 350 bodov a 15 bodov energie. Tvrdé pristátie stojí 2 sekundy. Ak minieš okraj trate alebo si pri pristátí príliš nízko, spadneš.

Pri tretej priepasti sa most rozpadne pred tebou. Stlač Enter alebo medzerník pri výzve **Skoč z útesu**. Hra si odraz zapamätá až po hranu útesu. Veľké letiace úlomky po bokoch, padajúce stromy a lávové bomby vysoko na oblohe sú kulisy. V lete sa vyhni skalným vežiam a preleť oblúkom. Po pristátí sa vlna zrýchli. Nechaj si turbo na posledných 280 metrov.

## Prvý trik

Na voľnom úseku stlač šípku nadol. Jazdec vyskočí a spraví salto vzad. Celé salto prebehne z očí jazdca. Uvidíš oblohu, potom lávovú vlnu hore nohami a nakoniec miesto dopadu. Rukavice a doska zostávajú v zábere. Počas rotácie sa spoločne spomalia jazdec, vlna aj časomiera. Stabilný režim zachová bežné tempo a pohľad dopredu a vypne blesky.

Dopad na doske je automatický. Stlačenie Enteru tesne pred pristátím už nemá vplyv na body ani rýchlosť. Vo wingsuite stále riadiš smer aj výšku až po pristátie.

Rampy ťa vymrštia automaticky. Po odraze skús otočku a počas nej pridaj salto. Otočka má hodnotu 300 bodov, salto 450 a druhý trik v skoku sa počíta dvakrát. Úspešná séria zvýši násobič až na 1,75×. Ak na ďalšiu rotáciu nezostáva čas, jazdec ju vynechá a dokončí pristátie. Náraz počas triku zruší body za daný skok. Za tesné minutie skaly získaš 100 bodov a 7 bodov energie.

## Výzvy

Výsledný čas je čas jazdy s pripočítanými trestnými sekundami a odpočítanou odmenou za presnosť. Za každú priepasť prekonanú mostom alebo letom môžeš získať odpočet dvoch sekúnd. V štôlni platí samostatný päťsekundový bonus. Pri lete traf všetkých päť kruhov bez nárazu a čisto pristaň. Na moste pozbieraj aspoň desať z dvanástich kryštálov bez nárazu. Odmena za presnosť upravuje výsledok až v cieli. Brány a série kryštálov ti predlžujú čas na prežitie počas jazdy.

Aktivuj FLOW dvakrát počas jednej jazdy, prejdi cez oba mosty alebo dosiahni čas pod 1 minútu a 20 sekúnd. Každú z týchto troch výziev môžeš splniť v inej úspešnej jazde. Štvrtá výzva **Zlatá žila** vyžaduje všetky štyri úlohy naraz. Po prejazde cieľom sa splnené výzvy, najlepší čas a skóre štýlu uložia lokálne, ak to prehliadač povolí. Verzia 0.9.1 používa rovnaké úložisko rekordov, výziev a výbavy ako 0.9.

## Duch a výbava

Po prvom úspešnom zjazde získaš farbu **Ľadovec** a môžeš pretekať s duchom svojho najlepšieho výsledku. Záznam sleduje pôvodnú stopu aj pri zmene rozloženia prekážok. Odstup vľavo porovnáva čas jazdy v rovnakom mieste bez trestov a odmien. Mínus znamená náskok. Ducha môžeš vypnúť v ponuke **Výbava** alebo klávesom **G**. Záznam a nastavenia ostávajú v úložisku prehliadača. Pri zakázanom ukladaní ostanú dostupné len do zatvorenia alebo obnovenia stránky.

Po úspešnom zjazde získaš najvyššiu splnenú známku. Farbu **Polárna žiara** odomkneš, keď dokončíš dve rôzne erupcie a aspoň raz získaš **A** alebo **S**. Zmena farby dosky a rukavíc neovplyvní výkon.

| Známka | Výsledný čas | Ďalšie podmienky |
| --- | --- | --- |
| S | pod 1:20 | Aspoň 6 000 bodov, jeden úspešný trik a žiadny časový trest |
| A | pod 1:28 | Aspoň 3 000 bodov |
| B | pod 1:35 | — |
| C | pod 1:40 | — |
| D | 1:40 a viac | Dokončený zjazd |

## Vývoj

Použi Node.js 22 alebo novší. Spusti postupne `npm ci`, `npm test` a `npm run build`. Príkaz `npm run test:browser` potrebuje lokálny Chrome. Test prehrá jazdu pomocou klávesov so simulovaným časom, overí výsledok a uloží snímky v priečinku `artifacts`.

- `src/course.js` obsahuje definíciu trate, súradnice, kolízie a pravidlá pohybu. Funkcia `startRun(pattern, workout)` nastaví variant trate a prípadný tréning. Súradnica `s` sa meria v metroch od okraja krátera. Vrchol je na −640 m, cieľ na 2 600 m. Bočný posun sa meria od stredu trasy.
- `src/highland.js` definuje horný svah a tréningy. `src/powder.js` rieši závaly, pády a skratky, `src/guidance.js` určuje výstrahy. `src/bowl.js`, `src/vent.js` a `src/rockslide.js` vykresľujú svah, výduch a závaly.
- `src/routes.js` určuje rázcestia, pohyb vo wingsuite, kruhy a pristátie. `src/chasm.js`, `mine.js`, `aircourse.js` a `wings.js` vykresľujú priepasti, mosty, kruhy a kombinézu.
- `src/carve.js` riadi priľnavosť dosky, `src/flow.js` adrenalín, presnosť a pády. Balvany a gejzíry patria do `src/hazards.js` a `src/hazardArt.js`. Skalné oblúky vytvára `src/archway.js`, sopečný oblak `src/ashcloud.js`.
- `src/lines.js` určuje profil stien, kontakt s koľajnicou, vrak a kolízie v štôlni. `src/shaft.js` vykresľuje štôlňu, `src/blast.js` tlakovú vlnu a úlomky pri útese. Popol na výbave vykresľuje `src/ashcoat.js`.
- `src/freestyle.js` riadi let, triky a bodovanie. `src/motion.js` riadi kameru a pohyb jazdca.
- `src/world.js`, `surfaces.js`, `rider.js`, `deck.js`, `trails.js`, `rescue.js` a `sky.js` vytvárajú scénu, materiály, modely a panorámu.
- `src/atmosphere.js` riadi osvetlenie, paru a sopečné blesky. `src/eruption.js` vytvára lávovú vlnu a rozpadajúce sa časti trate.
- `src/prologue.js`, `tunnel.js`, `woods.js` a `coast.js` vytvárajú jednotlivé prostredia.
- `src/record.js` ukladá stopu a vyhodnocuje jazdu. `src/ghost.js` prehráva záznam s modelom jazdca z `src/athlete.js`.
- `src/main.js` prepája vstupy z `src/controls.js` s hrou. `src/sound.js` syntetizuje hudbu a efekty cez Web Audio.
- Ďalší level môže vychádzať z dát `caldera`. Pri rozšírení bude potrebné doplniť výber trate, názvy v menu, profily terénu, rozloženie kulís a označenie brán. Tie sú zatiaľ prispôsobené Kaldere.

Distribučný súbor obsahuje Three.js a písma Barlow a Barlow Condensed vrátane licencií. Herné modely, textúry, zvuky a efekty vznikajú pri spustení z kódu.
