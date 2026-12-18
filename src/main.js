import { moves, perfectWindow } from './freestyle.js';
import { caldera, fresh, step } from './course.js';
import { world } from './world.js';
import { createSound } from './sound.js';
const $ = (id) => document.getElementById(id);
const show = (id, t) => {
  const el = $(id);
  if (el.textContent !== t) el.textContent = t;
};
const sound = createSound(),
  held = new Set(),
  look = { x: 0, y: 0 };
let p = fresh(),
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
  stable = true;
const tricks = { KeyQ: 'left', KeyE: 'right', KeyX: 'back', KeyC: 'front' };
const points = (n) => n.toLocaleString('sk-SK');
const records = 'emberfall-02-' + caldera.id;
try {
  best = Number(localStorage.getItem(records)) || 0;
  styleBest = Number(localStorage.getItem(records + '-style')) || 0;
  stable = localStorage.getItem('ef-stable') !== 'false';
} catch {}
const format = (t) =>
  Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0') + '.' + (Math.floor(t * 10) % 10);
const bestText = () =>
  best ? 'Najlepší čas  ' + format(best) + '   ·   Štýl  ' + points(styleBest) + ' b.' : '';
function applyMode() {
  p.stable = stable;
  $('mode').setAttribute('aria-pressed', String(stable));
  $('mode').querySelector('span').textContent = stable ? 'Stabilná' : 'Plná rotácia';
}
applyMode();
$('mode').onclick = () => {
  if (!p.trick || p.status === 'win' || p.status === 'lose') {
    stable = !stable;
    applyMode();
    try {
      localStorage.setItem('ef-stable', String(stable));
    } catch {}
    if (p.status === 'ride') toast(stable ? 'Stabilná kamera' : 'Plná rotácia', 1);
  }
  $('mode').blur();
};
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
      '   ·   Presné dopady ' +
      p.perfects +
      '   ·   Tesné prejazdy ' +
      p.closeCalls,
  );
  show(
    'level',
    pause
      ? 'TRAŤ 01  /  ' + caldera.sections[p.section].toUpperCase()
      : success
        ? 'KALDERA   /   CIEĽ'
        : 'KALDERA   /   ČAS VYPRŠAL',
  );
  show('title', pause ? 'Pauza' : success ? 'Unikol si!' : 'Zasypaný');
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
    p = fresh();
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
  if (code === 'Space' && !held.has(code)) jump = true;
  if (tricks[code] && !held.has(code)) trick = tricks[code];
  held.add(code);
}
addEventListener('keydown', (e) => {
  if ($('guide').open || e.metaKey || e.ctrlKey || e.altKey) return;
  const code = e.code;
  if (code === 'Enter' && document.activeElement?.tagName === 'BUTTON') return;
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
    name === 'near'
      ? Math.sign(o.x - p.x)
      : o
        ? (o.x - p.x) / 12
        : name === 'spin' || name === 'edge'
          ? value
          : 0;
  sound.play(name, pan);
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
  if (name === 'hit') toast((o.kind === 'river' ? 'Láva' : 'Náraz') + '  −' + value + ' s', 1.14, '#ff9b72');
  if (name === 'crystal' && flash < 0.32) toast('+13 ϟ', 0.42);
  if (name === 'chain') toast('6 v rade   +1 s');
  if (name === 'ramp') flash = 0;
  if (name === 'gate') toast('Brána 0' + p.section + '   +3 s', 1.5);
  if (name === 'win' || name === 'lose') change(name);
}
function hud(dt) {
  show('points', points(p.score));
  const streak = Math.min(p.styleStreak, 3);
  show('mult', streak ? '×' + (1 + streak * 0.25).toLocaleString('sk-SK') : '');
  $('flight').hidden = !p.hang || p.spoiled;
  if (p.hang && !p.spoiled) {
    const names = p.combo.map((key) => moves[key].label);
    if (p.trick) names.push(moves[p.trick].label);
    show('trickname', names.join(' + ') || (p.hang > 1 ? 'Rampa' : 'Skok'));
    $('zone').style.width = (100 * perfectWindow) / p.hang + '%';
    $('cursor').style.left = (100 * p.flight) / p.hang + '%';
    const ready = p.airLeft <= perfectWindow;
    const touch = matchMedia('(pointer:coarse)').matches;
    const landKey = touch ? '↑' : 'SPACE';
    show(
      'cue',
      p.brace === true
        ? 'Pripravený'
        : p.brace === false
          ? 'Priskoro'
          : ready
            ? landKey + '   •   DOPAD!'
            : p.airLeft > 0.5 && !p.trick && !p.combo.length
              ? touch
                ? '360°   /   SALTO'
                : 'Q E   •   OTOČKA     /     X C   •   SALTO'
              : landKey + '   •   DOPAD',
    );
    $('flight').classList.toggle('perfect', p.brace === true || (ready && p.brace === null));
  }
  show('clock', format(p.remaining));
  $('clock').style.color = p.remaining < 12 ? '#ff6431' : '';
  show('stage', caldera.sections[p.section]);
  show('distance', Math.ceil(caldera.length - p.s) + ' m do cieľa');
  $('fill').style.width = p.progress * 100 + '%';
  show('speed', String(Math.round(p.speed * 3.6)));
  $('charge').style.width = p.energy + '%';
  show('count', '◆ ' + p.cells);
  flash -= dt;
  $('feedback').style.opacity = p.hang && !p.spoiled ? 0 : Math.min(1, Math.max(0, flash * 6));
  let river = p.items.find((o) => o.kind === 'river' && !o.done && o.s >= p.s);
  let d = river?.s - p.s,
    secs = d / p.speed;
  const safeLead = river ? Math.min(0.5, Math.max(0.15, 0.85 - river.r / p.speed)) : 0;
  const now = secs < safeLead && p.air < 0.2;
  let bomb = p.items.find((o) => o.kind === 'bomb' && !o.done && o.warned && o.s > p.s);
  let warning =
    secs < 1.53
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
  if (p.status === 'ride') {
    const steering =
      Number(held.has('ArrowRight') || held.has('KeyD')) - Number(held.has('ArrowLeft') || held.has('KeyA'));
    const k = {
      steer: steering,
      brake: held.has('KeyS') || held.has('ArrowDown'),
      boost: held.has('ShiftLeft') || held.has('ShiftRight') || held.has('KeyW') || held.has('ArrowUp'),
      jump,
      trick,
      glance: held.has('KeyL'),
    };
    const n = Math.max(1, Math.ceil(dt * 120));
    for (let i = 0; i < n; i++) {
      step(p, k, dt / n, emit);
      jump = k.jump = false;
      trick = k.trick = null;
    }
    if (!down) {
      look.x *= Math.exp(-dt * 5);
      look.y *= Math.exp(-dt * 5);
    }
    hud(dt);
    sound.update({ ...p, active: p.status === 'ride' });
  }
  if (p.status !== 'pause') frameTime += dt;
  if (p.status === 'ride' && p.remaining < 14) {
    const closing = (14 - p.remaining) / 14;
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
