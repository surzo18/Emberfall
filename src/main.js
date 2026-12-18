import { shaft } from './lines.js';
import { inShaft } from './routes.js';
import { workouts, practiceAt, summit } from './highland.js';
import { localCue, nearbyThreat } from './guidance.js';
import { goldRun, capture, replay, rank, gearLevel, validRecord } from './record.js';
import { duration, resultTime } from './flow.js';
import { approach, arch, collapseAt, lastLanding } from './routes.js';
import { action, controls } from './controls.js';
import { moves, perfectWindow, timeScale } from './freestyle.js';
import { caldera, startRun, step, sectionAt, boundaries } from './course.js';
import { world } from './world.js';
import { createSound } from './sound.js';
const touch = matchMedia('(pointer:coarse)').matches;
const $ = (id) => document.getElementById(id);
const show = (id, t) => {
  const el = $(id);
  if (el.textContent !== t) el.textContent = t;
};
const sound = createSound(),
  held = new Set(),
  look = { x: 0, y: 0 };
let run = 0,
  p = startRun(),
  muted = false,
  flash = 0,
  stamp = 0,
  frameTime = 0,
  down = false,
  scene,
  jump = false,
  best = 0,
  styleBest = 0,
  trick = null,
  cameraMode = 'eyes',
  classic = false,
  medals = 0;
const cameras = { eyes: 'Z očí · 360°', steady: 'Stabilná' };
const goals = [
  ['2× FLOW', (p) => p.bursts >= 2],
  ['Oba mosty', (p) => p.mines === 2],
  ['Čas pod 1:20', (p) => resultTime(p) < 80],
  ['Zlatá žila', goldRun],
];
const points = (n) => n.toLocaleString('sk-SK');
let path = [],
  recordPath = null,
  ghostOn = true,
  clears = 0,
  ace = false,
  unlocked = 0,
  kit = 0;
const kits = ['Magma', 'Ľadovec', 'Polárna žiara', 'Zlatá žila'];
const owns = (i) => (i === 3 ? !!(medals & 8) : i <= unlocked);
const records = 'emberfall-09-' + caldera.id;
try {
  let savedRun;
  try {
    savedRun = JSON.parse(localStorage.getItem(records));
  } catch {
    // A damaged replay must not reset preferences or earned equipment.
  }
  if (validRecord(savedRun, caldera.length, summit)) {
    best = savedRun.time;
    recordPath = savedRun.path;
  }
  ghostOn = localStorage.getItem(records + '-ghost') !== 'false';
  clears = Number(localStorage.getItem(records + '-eruptions')) & 15;
  ace = localStorage.getItem(records + '-ace') === 'true';
  run = Number(localStorage.getItem(records + '-next')) & 3;
  const earned = Number(localStorage.getItem(records + '-earned'));
  unlocked = earned === 2 ? 2 : best || earned === 1 ? 1 : 0;
  medals = Number(localStorage.getItem(records + '-medals')) || 0;
  const chosen = Number(localStorage.getItem(records + '-kit'));
  if (Number.isInteger(chosen) && chosen >= 0 && owns(chosen)) kit = chosen;
  styleBest = Number(localStorage.getItem(records + '-style')) || 0;
  const saved = localStorage.getItem('ef-camera-04');
  if (Object.hasOwn(cameras, saved)) cameraMode = saved;
  classic = localStorage.getItem('ef-classic') === 'true';
} catch {}
const format = (t) =>
  Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + (Math.floor(t * 10) % 10);
const bestText = () =>
  best ? 'Najlepší čas  ' + format(best) + '   ·   Štýl  ' + points(styleBest) + ' b.' : '';
function applyMode() {
  p.kit = kit;
  p.stable = cameraMode === 'steady';
  p.cameraMode = cameraMode;
  $('mode').setAttribute('aria-label', 'Kamera pri trikoch · ' + cameras[cameraMode]);
  $('mode').dataset.camera = cameraMode;
  $('mode').querySelector('span').textContent = cameras[cameraMode];
}
applyMode();
$('mode').onclick = () => {
  if ((p.hang || p.gliding) && (p.status === 'ride' || p.status === 'pause')) {
    $('mode').blur();
    return;
  }
  const options = Object.keys(cameras);
  cameraMode = options[(options.indexOf(cameraMode) + 1) % options.length];
  applyMode();
  try {
    localStorage.setItem('ef-camera-04', cameraMode);
  } catch {}
  if (p.status === 'ride') toast(cameras[cameraMode], 1);
  $('mode').blur();
};
function setControls() {
  document.body.dataset.layout = classic ? 'classic' : 'split';
  $('classic').checked = classic;
  show('steerGuide', classic ? 'A / D alebo ← / →' : 'A / D');
  show('trickGuide', classic ? 'Q E · X C' : '← → · ↓ ↑');
  show(
    'trickText',
    classic
      ? 'Q a E robia otočky. X je salto vzad, C vpred.'
      : 'Šípky do strán robia otočky. Šípka nadol je salto vzad, nahor vpred.',
  );
}
setControls();
$('classic').onchange = () => {
  classic = $('classic').checked;
  setControls();
  try {
    localStorage.setItem('ef-classic', String(classic));
  } catch {}
};
function updateGear() {
  $('ghostOn').checked = ghostOn;
  show(
    'ghostInfo',
    recordPath ? 'Porovnaj tempo so svojou najlepšou jazdou.' : 'Duch sa objaví po prvom úspešnom zjazde.',
  );
  for (const [i, el] of [...$('kits').children].entries()) {
    el.disabled = !owns(i);
    el.setAttribute('aria-pressed', String(i === kit));
    el.querySelector('small').textContent =
      i === kit
        ? 'Vybrané'
        : owns(i)
          ? 'Vybrať'
          : i === 3
            ? 'Splň výzvu v jednej jazde'
            : i === 1
              ? 'Dokonči zjazd'
              : '2 erupcie a A alebo S';
    el.onclick = () => {
      if (!owns(i)) return;
      p.kit = kit = i;
      try {
        localStorage.setItem(records + '-kit', String(i));
      } catch {}
      updateGear();
    };
  }
}
function setGhost(on) {
  ghostOn = on;
  if (!on) {
    p.ghost = null;
    show('pace', '');
  }
  try {
    localStorage.setItem(records + '-ghost', String(on));
  } catch {}
}
$('gear').onclick = () => {
  updateGear();
  $('locker').showModal();
};
$('ghostOn').onchange = () => setGhost($('ghostOn').checked);
$('done').onclick = () => $('locker').close();
function showGoals(success) {
  const before = medals;
  const list = goals.map(([label, completed], i) => {
    const bit = 1 << i;
    const earned = success && completed(p);
    if (earned) medals |= bit;
    const el = document.createElement('span');
    el.classList.toggle('earned', !!(medals & bit));
    el.classList.toggle('new', earned && !(before & bit));
    el.textContent = label;
    return el;
  });
  $('goals').replaceChildren(...list);
  if (before !== medals) {
    try {
      localStorage.setItem(records + '-medals', String(medals));
    } catch {}
  }
}
function paintRoute() {
  $('line').replaceChildren($('fill'));
  for (const s of [0, ...boundaries]) {
    if (s <= p.from || s >= p.to) continue;
    let i = document.createElement('i');
    i.style.left = (100 * (s - p.from)) / (p.to - p.from) + '%';
    $('line').append(i);
  }
}
paintRoute();
function release() {
  held.clear();
  trick = null;
  jump = down = false;
  look.x = look.y = 0;
}
function failureTip(p) {
  if (p.cause === 'drop') return 'Keď sa posledný most začne rúcať, skoč klávesom Enter alebo medzerníkom.';
  if (p.cause === 'spire') return 'Druhý náraz do skaly. Šípkami mier do stredu kruhu.';
  if (p.cause === 'cliff')
    return p.missReason === 'wide'
      ? 'Príliš ďaleko nabok. Pred dopadom mier do stredu.'
      : 'Príliš nízko. Pred dopadom stúpaj šípkou hore.';
  return 'Pri hrane pusť smer a pribrzdi.';
}
function change(status) {
  p.status = document.body.dataset.mode = status;
  if (status === 'ride') return;
  release();
  const race = !p.training;
  const hadGold = owns(3);
  showGoals(race && status === 'win');
  $('switchRun').hidden = !race || status === 'pause';
  show('switchRun', 'Iná erupcia ›');
  $('trainHere').hidden = !(race && status === 'lose');
  $('race').hidden = race;
  if (!$('trainHere').hidden) show('trainHere', 'Trénovať · ' + workouts[practiceAt(p.s)][0]);
  sound.update({ active: false });
  if (status === 'ready') {
    show('level', 'ŽIVÁ HORA   /   ERUPCIA 0' + (run + 1) + '   /   KALDERA');
    show('record', bestText());
    return;
  }
  const pause = status === 'pause',
    success = status === 'win';
  if (p.training) {
    show('level', p.free ? 'VOĽNÁ JAZDA' : 'TRÉNING  /  ' + workouts[p.workout][0].toUpperCase());
    show('title', pause ? 'Pauza' : success ? 'Hotovo!' : 'Pád!');
    show(
      'desc',
      pause
        ? 'Pokračuj, keď budeš pripravený.'
        : success
          ? 'Úsek zvládnutý. Tréning sa nepočíta do rekordov.'
          : failureTip(p),
    );
    show(
      'stats',
      'Triky ' +
        p.landed +
        '   ·   Drifty ' +
        p.drifts +
        '   ·   Pády ' +
        p.spills +
        (p.free ? '' : '   ·   Kruhy ' + p.ringCount),
    );
    show('record', '');
    show('earned', '');
    $('start').querySelector('span').textContent = pause ? 'Pokračovať' : 'Ešte raz';
    return;
  }
  const total = resultTime(p);
  const grade = rank(p),
    before = unlocked;
  if (success) {
    clears |= 1 << p.pattern;
    ace ||= gearLevel(grade) === 2;
    const two = !!(clears & (clears - 1));
    unlocked = Math.max(unlocked, ace && two ? 2 : 1);
    try {
      localStorage.setItem(records + '-eruptions', String(clears));
      localStorage.setItem(records + '-ace', String(ace));
      localStorage.setItem(records + '-next', String((run + 1) % 4));
    } catch {}
  }
  const gained = kits.slice(before + 1, unlocked + 1);
  if (!hadGold && owns(3)) gained.push(kits[3]);
  show('earned', gained.length ? 'Odomknutá výbava  ·  ' + gained.join(' + ') : '');
  if (unlocked !== before)
    try {
      localStorage.setItem(records + '-earned', String(unlocked));
    } catch {}
  let record = success && (!best || total < best);
  if (record) {
    if (!p.training) capture(path, p);
    recordPath = path;
    best = total;
    try {
      localStorage.setItem(records, JSON.stringify({ time: best, path: recordPath }));
    } catch {}
  }
  const styleRecord = success && p.score > styleBest;
  if (styleRecord) {
    styleBest = p.score;
    try {
      localStorage.setItem(records + '-style', String(styleBest));
    } catch {}
  }
  show(
    'stats',
    points(p.score) +
      ' b.   ·   FLOW ×' +
      p.bursts +
      '   ·   Triky ' +
      p.landed +
      (p.cleanShaft ? '   ·   Čistá štôlňa' : '') +
      (p.grabs ? '   ·   Grab ×' + p.grabs : '') +
      (p.grinds ? '   ·   Grind ×' + p.grinds : '') +
      (p.walls ? '   ·   Wallride ×' + p.walls : '') +
      (p.drifts ? '   ·   Drifty ' + p.drifts : '') +
      (p.lines ? '   ·   Skratky ' + p.lines + '/3' : '') +
      '   ·   Kruhy ' +
      p.ringCount +
      ' / ' +
      p.flights * 5 +
      (p.choices.length ? '   ·   ' + p.choices.join(' → ') : ''),
  );
  const failure = {
    wave: ['DOBEHLA ŤA LÁVA', 'V láve!', 'Zbieraj kryštály a drž turbo na rovinkách.'],
    time: ['ČAS VYPRŠAL', 'Nestihol si!', 'Každá brána pridá tri sekundy.'],
    edge: ['MIMO TRATE', 'Pád!', 'Pri varovaní pusť smer alebo pribrzdi.'],
    spire: ['DRUHÝ NÁRAZ', 'Pád!', 'Leť šípkami. Tyrkysový zameriavač znamená dobrý smer.'],
    drop: ['ZRÚTENÝ MOST', 'Priepasť!', failureTip(p)],
    cliff: ['MINUL SI TRAŤ', 'Pád!', failureTip(p)],
  }[p.cause];
  show(
    'level',
    pause
      ? 'TRAŤ 01  /  ' + sectionAt(p.s).toUpperCase()
      : 'KALDERA   /   ' + (success ? 'ERUPCIA 0' + (run + 1) + '   /   HODNOTENIE  ' + grade : failure[0]),
  );
  show('title', pause ? 'Pauza' : success ? 'Unikol si!' : failure[1]);
  show(
    'desc',
    success
      ? 'Výsledok ' +
          format(total) +
          '   ·   Jazda ' +
          format(p.elapsed) +
          '   +   ' +
          p.penalty +
          ' s   −   ' +
          p.precision +
          ' s za presnosť'
      : Math.floor(p.s - p.from) +
          ' m z ' +
          (p.to - p.from) +
          ' m   ·   ' +
          (pause ? 'Zostáva ' + format(p.remaining) : failure[2]),
  );
  show(
    'record',
    record && styleRecord
      ? 'Nový rekord v čase aj štýle!'
      : record
        ? 'Nový časový rekord!'
        : styleRecord
          ? 'Nový rekord v štýle!'
          : bestText(),
  );
  $('start').querySelector('span').textContent = pause
    ? 'Pokračovať'
    : success
      ? 'Ďalšia erupcia'
      : 'Skúsiť znova';
  $('switchRun').hidden = success || pause;
}
function start(reset = false, workout = p.workout) {
  if (!scene || $('guide').open || $('locker').open || $('training').open) return;
  if (reset || p.status !== 'pause') {
    if (!reset && p.status === 'win' && !p.training && workout < 0) run = (run + 1) % 4;
    p = startRun(run, workout);
    document.body.dataset.training = p.free ? 'free' : p.training ? 'practice' : 'race';
    paintRoute();
    applyMode();
    path = [];
    if (!p.training) capture(path, p);
    show('pace', '');
    show('radio', '');
    flash = 0;
    show('feedback', '');
    show('warning', '');
    release();
  }
  sound.start();
  sound.play('click');
  change('ride');
  stamp = performance.now();
  $('start').blur();
}
function pause() {
  if (p.status === 'ride') change('pause');
  else if (p.status === 'pause') start();
}
function choose(workout) {
  $('training').close();
  start(true, workout);
}
for (const [i, [label, from, to, desc]] of workouts.entries()) {
  const b = document.createElement('button');
  b.dataset.workout = i;
  const title = document.createElement('strong'),
    meta = document.createElement('small');
  title.textContent = label;
  meta.textContent = i ? to - from + ' m · ' + desc : desc;
  b.append(title, meta);
  b.onclick = () => choose(i);
  $('lessons').append(b);
}
$('train').onclick = () => $('training').showModal();
$('quitTraining').onclick = () => $('training').close();
$('trainHere').onclick = () => choose(practiceAt(p.s));
$('race').onclick = () => choose(-1);
$('switchRun').onclick = () => {
  run = (run + 1) % 4;
  start(true, -1);
};
$('pause').onclick = pause;
$('start').onclick = () => start();
$('retry').onclick = () => start(true);
$('help').onclick = () => $('guide').showModal();
$('close').onclick = $('ok').onclick = () => $('guide').close();
$('sound').onclick = () => {
  muted = !muted;
  sound.setMuted(muted);
  $('sound').classList.toggle('muted', muted);
  $('sound').setAttribute('aria-label', muted ? 'Zapnúť zvuk' : 'Vypnúť zvuk');
  sound.play('click');
  $('sound').blur();
};
if (!document.fullscreenEnabled) $('fullscreen').style.display = 'none';
$('fullscreen').onclick = async () => {
  try {
    if (document.fullscreenElement) await document.exitFullscreen();
    else await document.documentElement.requestFullscreen();
  } catch {}
  $('fullscreen').blur();
};
function press(code) {
  if (held.has(code)) return;
  const input = p.gliding && code.startsWith('Arrow') ? null : action(code, classic);
  if (input === 'jump') jump = true;
  else if (input) trick = input;
  held.add(code);
}
addEventListener('keydown', (e) => {
  if ($('guide').open || $('locker').open || $('training').open || e.metaKey || e.ctrlKey || e.altKey) return;
  const code = e.code;
  if (code === 'Enter' && document.activeElement?.tagName === 'BUTTON' && p.status !== 'ride') return;
  if (code === 'Enter' && p.status === 'ride') e.preventDefault();
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(code)) e.preventDefault();
  if (e.repeat) return;
  if (code === 'Escape' || code === 'KeyP') pause();
  else if (code === 'KeyG') {
    setGhost(!ghostOn);
    if (p.status === 'ride')
      toast(!ghostOn ? 'Duch vypnutý' : recordPath ? 'Duch zapnutý' : 'Najprv dokonči zjazd');
  } else if (code === 'KeyV') $('mode').click();
  else if (code === 'KeyF') $('fullscreen').click();
  else if (code === 'KeyM') $('sound').click();
  else if (code === 'KeyR' && p.status !== 'ready') start(true);
  else if ((code === 'Enter' || code === 'Space') && p.status !== 'ride') start();
  else if (p.status === 'ride') press(code);
});
addEventListener('keyup', (e) => held.delete(e.code));
function onBlur() {
  release();
  if (p.status === 'ride') change('pause');
}
addEventListener('blur', onBlur);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) onBlur();
});
for (let el of document.querySelectorAll('[data-key]')) {
  el.onpointerdown = (e) => {
    e.preventDefault();
    el.setPointerCapture(e.pointerId);
    press(el.dataset.key);
  };
  el.onlostpointercapture = () => held.delete(el.dataset.key);
}
$('view').onpointerdown = (e) => {
  if (e.button === 0 && p.status === 'ride') {
    down = true;
    $('view').setPointerCapture(e.pointerId);
  }
};
$('view').onlostpointercapture = () => (down = false);
$('view').onpointermove = (e) => {
  if (down) {
    look.x = Math.max(-0.95, Math.min(0.95, look.x - e.movementX * 0.003));
    look.y = Math.max(-0.39, Math.min(0.55, look.y - e.movementY * 0.003));
  }
};
function toast(text, sec = 1.1, tint = '#94fffc') {
  flash = sec;
  show('feedback', text);
  $('feedback').style.color = tint;
}
function emit(name, o, value) {
  const pan =
    name === 'shutter' || name === 'crack' || name === 'quake'
      ? (o?.side || 0) * 0.8
      : name === 'spill'
        ? p.spillSide * 0.7
        : name === 'fracture'
          ? o.x * 0.7
          : name === 'near'
            ? Math.sign(o.x - p.x)
            : o
              ? (o.x - p.x) / 12
              : name === 'spin' || name === 'edge'
                ? value
                : 0;
  if (name !== 'lose' || !['spire', 'edge', 'cliff', 'drop'].includes(p.cause))
    sound.play(name, pan, p.ringStreak);
  if (name === 'wall') toast('Wallride   +450 b.');
  if (name === 'grind') toast('Grind   +300 b.');
  if (name === 'shaft') toast('Štôlňa   •   Prejdi bez nárazu', 1.25, '#ffb295');
  if (name === 'shaftExit')
    toast(p.cleanShaft ? 'Čistá štôlňa   ·   −5 s   +1 200 b.' : 'Von zo štôlne   +20 ϟ', 1.7);
  if (name === 'line') toast('Skratka ' + p.lines + ' / 3  ·  −1 s', 1.22, '#fff093');
  if (name === 'drift') toast('Drift   +175 b.', 0.85);
  if (name === 'recover') toast('Späť na doske   +12 ϟ', 0.88);
  if (name === 'vent') flash = 0;
  if (name === 'flag') toast('Vlajka ' + p.flags + ' / 3   +350 b.', 0.93, '#fff2a1');
  if (name === 'precision') toast('Presnosť   •   −2 s z výsledku', 1.3, '#fff2a1');
  if (name === 'flow') toast('FLOW   •   4 s', 0.93, '#fff2a1');
  if (name === 'skim') toast(value ? 'Nízky let   +250 b.' : 'Tesne nad lávou', 0.85, '#ffe491');
  if (name === 'collapse') {
    flash = 0;
    sound.play('quake');
  }
  if (name === 'mine') toast('Baňa   •   Získaj 10 kryštálov', 1.25, '#ffc386');
  if (name === 'mineExit') toast('Most za tebou   +20 ϟ', 0.95);
  if (name === 'spread') {
    // A held ground turbo must not send a new pilot into an unintentional dive.
    for (const code of ['KeyW', 'ShiftLeft', 'ShiftRight']) held.delete(code);
    toast(touch ? 'Wingsuit' : 'Wingsuit   •   Leť šípkami', 1);
  }
  if (name === 'hoop') toast('Kruh ×' + p.ringStreak + '   +' + value + ' b.', 0.65);
  if (name === 'missRing') toast('Mimo kruhu', 0.52, '#ffb87c');
  if (name === 'strike') toast('Pozor na ďalší náraz   −3 s', 1.25, '#ff9878');
  if (name === 'flare') toast('Čisté pristátie   +350 b.', 1.08);
  if (p.s >= lastLanding && (name === 'flare' || name === 'rough')) sound.play('eruption');
  if (name === 'rough') toast('Tvrdé pristátie   −2 s', 1.05, '#ff9878');
  if (name === 'trick' || name === 'perfect')
    toast(
      (name === 'perfect'
        ? 'Presný dopad'
        : p.combo
            .map((key) => moves[key].label)
            .concat(p.grabbed ? ['Grab'] : [])
            .join(' + ')) +
        '  +' +
        points(value) +
        ' b.',
      1.22,
    );
  if (name === 'bail') toast('Nedokončený trik', 1.05, '#ff9878');
  if (name === 'near') toast('Tesne!   +100 b.', 0.72);
  if (name === 'hit')
    toast(
      (o.kind === 'wreck'
        ? 'Vrak'
        : o.kind === 'girder'
          ? 'Mreža'
          : o.kind === 'slide'
            ? 'Zával'
            : o.kind === 'jet'
              ? 'Gejzír'
              : o.kind === 'roller'
                ? 'Balvan'
                : o.kind === 'river'
                  ? 'Láva'
                  : o.kind === 'break'
                    ? 'Prepad'
                    : 'Náraz') +
        '  −' +
        value +
        ' s',
      1.14,
      '#ff9b72',
    );
  if (name === 'crystal' && flash < 0.32) toast('+13 ϟ', 0.42);
  if (name === 'chain') toast('6 v rade   +1 s');
  if (name === 'ramp') flash = 0;
  if (name === 'safe' && flash <= 0)
    toast('Prepad za tebou   ' + p.ruptures + ' / ' + caldera.breaks.length, 0.8);
  if (name === 'gate') toast('Brána 0' + p.section + '   +3 s', 1.5);
  if (name === 'win' || name === 'lose') change(name);
}
const transmissions = [
  [-615, -548, 'Stratili sme stroj. Mier na pobrežie!'],
  [-548, -477, 'Tyrkysové brány na bokoch skrátia výsledný čas.'],
  [-476, -390, 'Na strmých bokoch udržíš wallride.'],
  [-318, -219, 'Na drift podrž brzdu a smer. Potom brzdu pusť.'],
  [-218, -136, 'Podrž skok vo vzduchu a chyť dosku.'],
  [60, 155, 'Po odraze leť šípkami. Hore stúpaš, dole klesáš.'],
  [475, 556, 'Prejdi bočnými bránkami a nabi FLOW.'],
  [747, 832, 'Pozor, baňa sa rúca!'],
  [947, 1037, 'Štôlňa je otvorená! Čistý prejazd ti ušetrí 5 s.'],
  [1360, 1450, 'Les je v plameňoch. Drž smer!'],
  [1815, 1918, 'Útes sa láme. Na výzvu skoč!'],
  [2490, 2600, 'Vidíme ťa. Pristávacia plošina je voľná.'],
];
function hud(dt) {
  const cue = !p.free && transmissions.find(([a, b]) => p.s >= a && p.s < b);
  if (cue && cue !== p.radio) sound.play('radio');
  p.radio = cue;
  show(
    'radio',
    p.rift && !p.gliding && !p.secret && !p.rear && p.s - p.rift.start < 62
      ? 'Pusť smer na zlatej koľajnici. Pred debnou zahni.'
      : cue && !p.trick && !p.rear && !p.grabbed && (!p.committed || p.s >= 1920)
        ? cue[2]
        : '',
  );
  if (!p.training && ghostOn && recordPath && p.status === 'ride') {
    const { gap, pose } = replay(recordPath, p);
    p.ghost = pose;
    show(
      'pace',
      'DUCH  ' +
        (gap < -0.005 ? '−' : gap > 0.005 ? '+' : '') +
        Math.abs(gap).toFixed(2).replace('.', ',') +
        ' s',
    );
    $('pace').classList.toggle('slower', gap > 0.005);
  } else {
    p.ghost = null;
    show('pace', '');
  }

  const lead = Math.max(0, Math.ceil(p.s - p.wave));
  show('gap', lead + ' m');
  $('chase').classList.toggle('danger', lead < 30);
  $('hud').classList.toggle('rotating', !!p.trick && !p.stable);
  $('hud').classList.toggle('airborne', !!p.hang);
  const flowing = p.flow > 0;
  $('adrenaline').classList.toggle('charged', flowing);
  $('adrenaline').classList.toggle('unstable', p.balance > 0.28);
  $('damage').hidden = !p.gliding || !p.wingHits;
  show('stateLabel', p.balance > 0.28 ? 'ROVNOVÁHA' : flowing ? 'FLOW' : 'ADRENALÍN');
  const fill = p.balance > 0.28 ? 1 - p.balance : flowing ? p.flow / duration : p.adrenaline / 100;
  show(
    'meterValue',
    flowing && p.balance <= 0.28 ? p.flow.toFixed(1).replace('.', ',') + ' s' : Math.round(fill * 100) + ' %',
  );
  $('adFill').style.transform = 'scaleX(' + fill + ')';
  show('points', points(p.score));
  const streak = Math.min(p.styleStreak, 3);
  show(
    'mult',
    p.gliding
      ? p.ringStreak
        ? '×' + p.ringStreak
        : ''
      : streak
        ? '×' + (1 + streak * 0.25).toLocaleString('sk-SK')
        : '',
  );
  $('hud').classList.toggle('grabbing', p.grab > 0.08 || p.grabbed);
  $('flight').hidden = !p.hang || p.spoiled || p.gliding || (p.committed && p.s < 1920);
  if (p.hang && !p.spoiled) {
    const names = p.combo.map((key) => moves[key].label);
    if (p.trick) names.push(moves[p.trick].label);
    if (p.next) names.push(moves[p.next].label);
    if (p.grabbed) names.push('Grab +250');
    show('trickname', names.join(' + ') || (p.hang > 1 ? 'Rampa' : 'Skok'));
    $('zone').style.width = (100 * perfectWindow) / p.hang + '%';
    $('cursor').style.left = (100 * p.flight) / p.hang + '%';
    const ready = p.airLeft <= perfectWindow;
    const landKey = touch ? '↑' : 'ENTER / SPACE';
    show(
      'cue',
      p.brace === true
        ? 'Pripravený'
        : p.grabHold > 0 && !p.grabbed
          ? 'DRŽ   •   GRAB'
          : p.grabbed && p.grabHold > 0 && !ready
            ? 'PUSŤ A PRIPRAV SA NA DOPAD'
            : p.brace === false
              ? 'Priskoro'
              : ready
                ? landKey + '   •   DOPAD!'
                : p.hang > 1 &&
                    p.trick &&
                    !p.next &&
                    !p.combo.length &&
                    p.airLeft + p.spinTime - moves[p.trick].duration >= 0.59
                  ? 'PRIDAJ DRUHÝ TRIK'
                  : p.airLeft > 0.5 && !p.trick && !p.combo.length
                    ? touch
                      ? '360°   /   SALTO'
                      : classic
                        ? 'Q E  •  OTOČKA    /    X C  •  SALTO'
                        : '← →  OTOČKA    /    ↓ ↑  SALTO'
                    : landKey + '   •   DOPAD',
    );
    $('flight').classList.toggle('perfect', p.brace === true || (ready && p.brace === null));
  }
  show('clock', format(Math.max(0, p.remaining)));
  $('clock').style.color = p.remaining < 12 ? '#ff6431' : '';
  show('stage', p.rift ? (p.gliding ? p.rift.name : p.secret ? 'Štôlňa' : 'Banský most') : sectionAt(p.s));
  show('distance', Math.max(0, Math.ceil(p.to - p.s)) + (p.training ? ' m do konca' : ' m do cieľa'));
  if (p.training) show('stage', p.free ? 'Voľná jazda' : 'Tréning · ' + sectionAt(p.s));
  show(
    'slideCue',
    p.railRun > 2
      ? 'GRIND   ·   ' + Math.floor(p.railRun) + ' m'
      : p.bankRun > 2
        ? 'WALLRIDE   ·   ' + Math.floor(p.bankRun) + ' m'
        : p.drift > 0.4 && !p.spill && !p.hang
          ? p.slideTime >= 0.34 && p.slideTime < 1.6
            ? 'DRIFT   ·   PUSŤ BRZDU'
            : 'DRIFT'
          : '',
  );
  $('fill').style.width = p.progress * 100 + '%';
  show('speed', String(Math.round(p.speed * 3.6)));
  $('charge').style.width = p.energy + '%';
  show(
    'count',
    p.gliding
      ? '◎ ' + p.ringCount
      : p.secret
        ? p.shaftHits
          ? 'NÁRAZ'
          : '−5 s'
        : p.rift
          ? '◆ ' + (p.cells - p.mineCells) + ' / 12'
          : '◆ ' + p.cells,
  );
  show('powerLabel', p.gliding ? (touch ? 'WINGSUIT' : 'ŠÍPKY') : 'ϟ TURBO');

  document.body.classList.toggle('glide', p.gliding);
  show('throttle', p.gliding ? '↓' : 'ϟ');
  flash -= dt;
  $('feedback').style.opacity = p.hang && !p.spoiled ? 0 : Math.min(1, Math.max(0, flash * 6));
  let river = Math.abs(p.x) > 9.5 ? null : p.items.find((o) => o.kind === 'river' && !o.done && o.s >= p.s);
  let d = river?.s - p.s,
    secs = d / p.speed;
  const safeLead = river ? Math.min(0.5, Math.max(0.15, 0.85 - river.r / p.speed)) : 0;
  const now = secs < safeLead && !p.hang;
  let bomb = p.items.find((o) => o.kind === 'bomb' && !o.done && o.warned && o.s > p.s);
  const rupture = p.items.find((o) => o.kind === 'break' && o.warned && !o.done && o.s - p.s > -o.r);
  const avoid =
    Math.abs(p.x) <= 9.5 && rupture && rupture.s - p.s > 0 && (rupture.s - p.s > 12 || p.x * rupture.x > 0);
  let warning = avoid
    ? rupture.x > 0
      ? touch
        ? '←  Drž sa vľavo'
        : 'A  •  Drž sa vľavo'
      : touch
        ? 'Drž sa vpravo  →'
        : 'D  •  Drž sa vpravo'
    : secs < 1.53
      ? now
        ? 'Skoč!'
        : p.air > 0
          ? ''
          : secs < 0.92 && p.speed < 16
            ? 'Pusť brzdu!'
            : 'Láva   ' + Math.ceil(d) + ' m'
      : bomb
        ? 'Padajúci balvan'
        : '';
  if (!warning && p.s > lastLanding + 67 && lead < 36 && !p.hang && p.energy >= 5 && !p.pressingBoost)
    warning = touch ? 'Vlna!   •   ϟ' : 'Vlna!   •   W  turbo';
  if (p.rear && !p.hang) warning = lead > 165 ? 'Vlna ďaleko za tebou' : 'Pohľad dozadu';
  else if (!warning && lead < 23 && !p.hang) warning = p.energy > 3 ? 'Vlna!  •  Turbo' : 'Vlna za tebou!';
  if (Math.abs(p.x) <= 9.5 && p.threat && !avoid && !now && !(secs < 1 && !p.hang) && !p.rear)
    warning = nearbyThreat(p) || warning;
  if (p.balance > 0.28 && !p.gliding) warning = p.x > 0 ? '←   Od okraja!' : 'Od okraja!   →';
  const fork = approach(p.s);
  $('fork').hidden = !fork || fork.final || p.rear || !!p.trick;
  $('middleRoute').hidden = fork?.id !== 1;
  const centre = fork && inShaft(fork, p.x);
  $('middleRoute').classList.toggle('chosen', !!centre);
  if (fork && !p.rear) {
    if (fork.final)
      warning =
        p.s < collapseAt
          ? 'Priprav sa na skok'
          : p.committed
            ? 'Odraz   •   Leť šípkami'
            : (touch ? '↑' : 'ENTER') + '   •   SKOČ!';
    else
      for (const side of [-1, 1]) {
        const id = side < 0 ? 'leftRoute' : 'rightRoute';
        const mine = fork.side === side;
        show(
          id,
          (side < 0 ? (touch ? '‹  ' : 'A   ') : '') +
            (mine ? 'BAŇA' : 'WINGSUIT') +
            (side > 0 ? (touch ? '  ›' : '   D') : ''),
        );
        $(id).classList.toggle('mine', mine);
        $(id).classList.toggle('chosen', !centre && mine === p.x * fork.side > 0);
      }
  }
  if (p.gliding) {
    const target = p.paths[p.rift.id].rings.find((o) => o.s > p.s);
    warning = '';
    if (p.rift.end - p.s < 91 && (p.altitude < -8 || Math.abs(p.flightX) > 12)) {
      warning = p.altitude < -8 ? '↑   Vytiahni to!' : p.flightX > 0 ? '←   Do stredu!' : 'Do stredu!   →';
    } else if (!target) {
      warning =
        Math.abs(p.flightX) >= 10
          ? p.flightX > 0
            ? '←   Do stredu'
            : 'Do stredu   →'
          : Math.abs(p.altitude) >= 8
            ? 'Vyrovnaj let'
            : 'Pristátie';
    } else {
      const diff = target.y - arch(p.rift, target.s) - p.altitude - p.lift * 0.2;
      if (Math.abs(diff) > 4) warning = diff > 0 ? '↑   Stúpaj' : '↓   Klesaj';
    }
  }
  $('warning').classList.toggle('collapse', !!fork?.final);
  const cueText = localCue(p, touch);
  if (cueText && (!avoid || p.spill || cueText.startsWith('Zával'))) warning = cueText;
  if (!p.free && !p.rear && !p.spill && p.s >= -501 && p.s < -419)
    warning = p.pattern & 1 ? 'Vrak vľavo' : 'Vrak vpravo';
  if (p.secret && !p.rear) {
    const gate = shaft.find((o) => o.s >= p.s);
    warning = gate && gate.s - p.s < 68 ? (gate.side === 1 ? '←   Doľava' : 'Doprava   →') : '';
  }
  if (p.spill) flash = 0;
  show('warning', warning);
  $('warning').classList.toggle('now', now || !!(fork?.final && p.s >= collapseAt && !p.committed));
}
function tick(t) {
  if ((p.status === 'ready' || p.status === 'win' || p.status === 'lose') && t - stamp < 30) {
    requestAnimationFrame(tick);
    return;
  }
  const dt = Math.max(0, Math.min(0.12, (t - stamp) / 1000));
  stamp = t;
  let simTime = dt;
  if (p.status === 'ride') {
    const k = {
      ...controls(held, classic, p.gliding),
      grip: held.has('Space') || held.has('Enter') || held.has('NumpadEnter'),
      jump,
      trick,
    };
    simTime = 0;
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) {
      const substep = (dt / n) * timeScale(p);
      simTime += substep;
      const before = p.s;
      step(p, k, substep, emit);
      if (!p.free && before < summit + 22 && p.s >= summit + 22) sound.play('eruption', 0.45);
      if (!p.training && p.status === 'ride') capture(path, p);
      jump = k.jump = false;
      trick = k.trick = null;
    }
    if (!down) {
      look.x *= Math.exp(-dt * 5);
      look.y *= Math.exp(-dt * 5);
    }
    hud(simTime);
    sound.update({ ...p, active: p.status === 'ride' });
  }
  if (p.status === 'win') p.rescueTime += dt;
  if (p.status !== 'pause') frameTime += simTime;
  // The result is fixed on impact. Ease the helmet into the fall while
  // keeping restart immediate, even halfway through the animation.
  if (p.status === 'lose' && p.fall !== undefined) {
    p.fall = Math.min(0.68, p.fall + dt);
    p.shake = Math.max(0, p.shake - 2 * dt);
    p.hit = Math.max(0, p.hit - 1.6 * dt);
  }
  if (!p.training && p.status === 'ride' && Math.min(p.remaining, (p.s - p.wave) / 3) < 14) {
    const closing = 1 - Math.min(p.remaining, (p.s - p.wave) / 3) / 14;
    $('shade').style.boxShadow =
      'inset 0 0 ' +
      closing * 25 +
      'vw ' +
      closing * 4 +
      'vw rgba(230,64,5,' +
      closing * (0.46 + 0.085 * Math.cos(7 * t * 0.001)) +
      ')';
  } else $('shade').style.boxShadow = '';
  $('impact').style.opacity = p.hit * p.hit * 0.76;
  $('rush').style.opacity = Math.max(p.boost, p.flowPower);
  scene.render(frameTime, p, look);
  requestAnimationFrame(tick);
}
async function boot() {
  await document.fonts.load('italic 900 48px Condensed');
  scene = world($('view'), caldera);
  change('ready');
  requestAnimationFrame(tick);
}
boot().catch((err) => {
  console.error(err);
  show('load', 'Nedá sa načítať 3D grafika. Skús Chrome so zapnutým WebGL 2.');
});
