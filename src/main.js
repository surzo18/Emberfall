import { approach, arch, collapseAt, lastLanding } from './routes.js';
import { action, controls } from './controls.js';
import { moves, perfectWindow, timeScale } from './freestyle.js';
import { caldera, fresh, step } from './course.js';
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
  p = fresh(),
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
  ['3 kruhy v rade', (p) => p.ringBest >= 3],
  ['Oba mosty', (p) => p.mines === 2],
  ['Čas pod 1:07', (p) => p.elapsed < 67],
];
const points = (n) => n.toLocaleString('sk-SK');
const records = 'emberfall-05-' + caldera.id;
try {
  best = Number(localStorage.getItem(records)) || 0;
  styleBest = Number(localStorage.getItem(records + '-style')) || 0;
  const saved = localStorage.getItem('ef-camera-04');
  if (Object.hasOwn(cameras, saved)) cameraMode = saved;
  classic = localStorage.getItem('ef-classic') === 'true';
  medals = Number(localStorage.getItem(records + '-medals')) || 0;
} catch {}
const format = (t) =>
  Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + (Math.floor(t * 10) % 10);
const bestText = () =>
  best ? 'Najlepší čas  ' + format(best) + '   ·   Štýl  ' + points(styleBest) + ' b.' : '';
function applyMode() {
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
for (let s of caldera.gates) {
  let i = document.createElement('i');
  i.style.left = (100 * s) / caldera.length + '%';
  $('line').append(i);
}
function release() {
  held.clear();
  trick = null;
  jump = down = false;
  look.x = look.y = 0;
}
function change(status) {
  p.status = document.body.dataset.mode = status;
  if (status === 'ride') return;
  release();
  showGoals(status === 'win');
  sound.update({ active: false });
  if (status === 'ready') {
    show('record', bestText());
    return;
  }
  const pause = status === 'pause',
    success = status === 'win';
  let record = success && (!best || p.elapsed < best);
  if (record) {
    best = p.elapsed;
    try {
      localStorage.setItem(records, String(best));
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
      ' b.   ·   Triky ' +
      p.landed +
      '   ·   Kruhy ' +
      p.ringCount +
      ' / ' +
      p.flights * 5 +
      (p.choices.length ? '   ·   ' + p.choices.join(' → ') : ''),
  );
  show(
    'level',
    pause
      ? 'TRAŤ 01  /  ' + caldera.sections[p.section].toUpperCase()
      : success
        ? 'KALDERA   /   CIEĽ'
        : p.cause === 'wave'
          ? 'KALDERA   /   DOBEHLA ŤA LÁVA'
          : 'KALDERA   /   ČAS VYPRŠAL',
  );
  show('title', pause ? 'Pauza' : success ? 'Unikol si!' : p.cause === 'wave' ? 'V láve!' : 'Nestihol si!');
  show(
    'desc',
    (success ? 'Čas ' + format(p.elapsed) : Math.floor(p.s) + ' m z ' + caldera.length + ' m') +
      '   ·   ' +
      p.cells +
      ' ' +
      (p.cells === 1 ? 'kryštál' : p.cells >= 2 && p.cells <= 4 ? 'kryštály' : 'kryštálov') +
      '   ·   +' +
      p.bonus +
      ' s   /   −' +
      p.penalty +
      ' s',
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
  $('start').querySelector('span').textContent = pause ? 'Pokračovať' : 'Skúsiť znova';
}
function start(reset = false) {
  if (!scene || $('guide').open) return;
  if (reset || p.status !== 'pause') {
    p = fresh(caldera, run++ % 2);
    applyMode();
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
  if ($('guide').open || e.metaKey || e.ctrlKey || e.altKey) return;
  const code = e.code;
  if (code === 'Enter' && document.activeElement?.tagName === 'BUTTON' && p.status !== 'ride') return;
  if (code === 'Enter' && p.status === 'ride') e.preventDefault();
  if (['Space', 'ArrowLeft', 'ArrowRight', 'ArrowDown', 'ArrowUp'].includes(code)) e.preventDefault();
  if (e.repeat) return;
  if (code === 'Escape' || code === 'KeyP') pause();
  else if (code === 'KeyV') $('mode').click();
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
    name === 'fracture'
      ? o.x * 0.7
      : name === 'near'
        ? Math.sign(o.x - p.x)
        : o
          ? (o.x - p.x) / 12
          : name === 'spin' || name === 'edge'
            ? value
            : 0;
  sound.play(name, pan, p.ringStreak);
  if (name === 'collapse') flash = 0;
  if (name === 'mine') toast('Baňa   •   Sleduj kryštály', 1.25, '#ffc386');
  if (name === 'mineExit') toast('Most za tebou   +20 ϟ', 0.95);
  if (name === 'spread') toast(touch ? 'Wingsuit' : 'Wingsuit   •   Leť šípkami', 1);
  if (name === 'hoop') toast('Kruh ×' + p.ringStreak + '   +' + value + ' b.', 0.65);
  if (name === 'missRing') toast('Mimo kruhu', 0.52, '#ffb87c');
  if (name === 'strike') toast('Náraz   −3 s', 1, '#ff9878');
  if (name === 'flare') toast('Čisté pristátie   +350 b.', 1.08);
  if (p.s >= lastLanding && (name === 'flare' || name === 'rough')) sound.play('eruption');
  if (name === 'rough') toast('Tvrdé pristátie   −2 s', 1.05, '#ff9878');
  if (name === 'trick' || name === 'perfect')
    toast(
      (name === 'perfect' ? 'Presný dopad' : p.combo.map((key) => moves[key].label).join(' + ')) +
        '  +' +
        points(value) +
        ' b.',
      1.22,
    );
  if (name === 'bail') toast('Nedokončený trik', 1.05, '#ff9878');
  if (name === 'near') toast('Tesne!   +100 b.', 0.72);
  if (name === 'hit')
    toast(
      (o.kind === 'river' ? 'Láva' : o.kind === 'break' ? 'Prepad' : 'Náraz') + '  −' + value + ' s',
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
function hud(dt) {
  const lead = Math.max(0, Math.ceil(p.s - p.wave));
  show('gap', lead + ' m');
  $('chase').classList.toggle('danger', lead < 30);
  $('hud').classList.toggle('rotating', !!p.trick && !p.stable);
  $('hud').classList.toggle('airborne', !!p.hang);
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
  $('flight').hidden = !p.hang || p.spoiled;
  if (p.hang && !p.spoiled) {
    const names = p.combo.map((key) => moves[key].label);
    if (p.trick) names.push(moves[p.trick].label);
    if (p.next) names.push(moves[p.next].label);
    show('trickname', names.join(' + ') || (p.hang > 1 ? 'Rampa' : 'Skok'));
    $('zone').style.width = (100 * perfectWindow) / p.hang + '%';
    $('cursor').style.left = (100 * p.flight) / p.hang + '%';
    const ready = p.airLeft <= perfectWindow;
    const landKey = touch ? '↑' : 'ENTER / SPACE';
    show(
      'cue',
      p.brace === true
        ? 'Pripravený'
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
  show('clock', format(p.remaining));
  $('clock').style.color = p.remaining < 12 ? '#ff6431' : '';
  show('stage', p.rift ? (p.gliding ? p.rift.name : 'Banský most') : caldera.sections[p.section]);
  show('distance', Math.ceil(caldera.length - p.s) + ' m do cieľa');
  $('fill').style.width = p.progress * 100 + '%';
  show('speed', String(Math.round(p.speed * 3.6)));
  $('charge').style.width = p.energy + '%';
  show('count', p.gliding ? '◎ ' + p.ringCount : '◆ ' + p.cells);
  show('powerLabel', p.gliding ? (touch ? 'WINGSUIT' : 'ŠÍPKY') : 'ϟ TURBO');

  document.body.classList.toggle('glide', p.gliding);
  show('throttle', p.gliding ? '↓' : 'ϟ');
  flash -= dt;
  $('feedback').style.opacity = p.hang && !p.spoiled ? 0 : Math.min(1, Math.max(0, flash * 6));
  let river = p.items.find((o) => o.kind === 'river' && !o.done && o.s >= p.s);
  let d = river?.s - p.s,
    secs = d / p.speed;
  const safeLead = river ? Math.min(0.5, Math.max(0.15, 0.85 - river.r / p.speed)) : 0;
  const now = secs < safeLead && !p.hang;
  let bomb = p.items.find((o) => o.kind === 'bomb' && !o.done && o.warned && o.s > p.s);
  const rupture = p.items.find((o) => o.kind === 'break' && o.warned && !o.done && o.s - p.s > -o.r);
  const avoid = rupture && rupture.s - p.s > 0 && (rupture.s - p.s > 12 || p.x * rupture.x > 0);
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
  const fork = approach(p.s);
  $('fork').hidden = !fork || fork.final || p.rear || !!p.trick;
  if (fork && !p.rear) {
    if (fork.final) warning = p.s < collapseAt ? 'Posledný most' : 'Most padá!   •   Let';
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
        $(id).classList.toggle('chosen', mine === p.x * fork.side > 0);
      }
  }
  if (p.gliding) {
    const target = p.paths[p.rift.id].rings.find((o) => o.s > p.s);
    warning = '';
    if (!target) {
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
  show('warning', warning);
  $('warning').classList.toggle('now', now);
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
    const k = { ...controls(held, classic, p.gliding), jump, trick };
    simTime = 0;
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) {
      const substep = (dt / n) * timeScale(p);
      simTime += substep;
      step(p, k, substep, emit);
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
  if (p.status !== 'pause') frameTime += simTime;
  if (p.status === 'ride' && Math.min(p.remaining, (p.s - p.wave) / 3) < 14) {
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
  $('rush').style.opacity = p.boost;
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
