import { timeScale } from '../src/freestyle.js';
import { mkdirSync } from 'node:fs';
mkdirSync('artifacts', { recursive: true });
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { plan } from './pilot.js';
import { startRun, step } from '../src/course.js';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-networking'],
});
let err = [];
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) {
      console.log(m.text().slice(0, 800));
      if (m.type() === 'error') err.push(m.text());
    }
  });
  p.on('pageerror', (e) => {
    console.log(e);
    err.push(e.message);
  });
  p.on('request', (req) => {
    if (/^https?:/.test(req.url())) err.push('External resource ' + req.url());
  });
  const load = () => p.goto(pathToFileURL(path.resolve('Emberfall.html')).href);
  await load();
  await p.waitForFunction(() => document.body.dataset.mode === 'ready', null, { timeout: 10000 });
  const ss = async (n) => p.screenshot({ path: 'artifacts/' + n + '.jpg', quality: 90 });
  await ss('launch');
  await p.click('#gear');
  assert.equal(await p.locator('#kits button:disabled').count(), 3);
  await ss('kitsLocked');
  await p.click('#done');
  await p.click('#help');
  await ss('guide');
  await p.click('#ok');
  await p.click('#sound');
  await p.click('#sound');
  await p.click('#start');
  await p.keyboard.down('KeyD');
  await p.waitForTimeout(330);
  await p.keyboard.up('KeyD');
  await p.keyboard.press('Space');
  await p.keyboard.down('Shift');
  console.log(
    'fps',
    await p.evaluate(async () => {
      let start = performance.now();
      for (let i = 0; i < 60; i++) await new Promise((r) => requestAnimationFrame(r));
      return 60000 / (performance.now() - start);
    }),
  );
  await p.keyboard.up('Shift');
  await p.keyboard.press('Escape');
  assert.equal(await p.getAttribute('body', 'data-mode'), 'pause');
  await p.keyboard.press('Escape');
  await p.keyboard.press('r');
  await p.evaluate(() => window.dispatchEvent(new Event('blur')));
  assert.equal(await p.getAttribute('body', 'data-mode'), 'pause');
  await p.setViewportSize({ width: 390, height: 844 });
  await ss('narrow');
  await p.setViewportSize({ width: 1024, height: 640 });
  await p.addInitScript(() => {
    let cb,
      t = 0;
    window.requestAnimationFrame = (f) => {
      cb = f;
    };
    window.runFrames = (inputs, begin) => {
      if (begin === 'sync') {
        t = performance.now();
        begin = false;
      }
      if (begin) {
        document.querySelector('#start').click();
        t = performance.now();
      }
      const event = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code }));
      for (let { steer, boost, jump, brake, arrows, trick } of inputs) {
        for (let [key, on] of [
          ['ArrowRight', arrows && steer === 1],
          ['ArrowLeft', arrows && steer === -1],
          ['ArrowUp', arrows && brake],
          ['ArrowDown', arrows && boost],
          ['KeyD', !arrows && steer === 1],
          ['KeyA', !arrows && steer === -1],
          ['ShiftLeft', !arrows && boost],
          ['Space', jump],
          ['KeyX', trick === 'back'],
          ['KeyS', !arrows && brake],
        ])
          event(key, on ? 'keydown' : 'keyup');
        t += 100;
        cb(t);
      }
      return [
        document.body.dataset.mode,
        document.querySelector('#distance').textContent,
        document.querySelector('#desc').textContent,
      ];
    };
  });
  await load();
  await p.waitForFunction(() => document.body.dataset.mode === 'ready', null, {
    polling: 100,
    timeout: 10000,
  });
  let res;
  for (const mine of [false, true]) {
    const label = mine ? 'mine' : 'air';
    let player = startRun(Number(mine));
    player.status = 'ride';
    let inputs = [],
      initial = true;
    let marks = mine
      ? [
          -626, -563, -519, -420, -380, -327, -296, -262, -185, -151, -124, -58, 129, 180, 210, 270, 381, 420,
          454, 1070, 1170, 1990, 2400, 2600,
        ]
      : [
          -635, -610, -581, -525, -465, -396, -369, -345, -252, -218, -200, -185, -157, -106, -55, 4, 35, 60,
          117, 300, 510, 585, 630, 697, 779, 812, 845, 863, 900, 965, 1140, 1390, 1440, 1540, 1630, 1800,
          1890, 1990, 2130, 2280, 2350, 2420, 2490, 2560, 2590, 2600,
        ];
    for (let i = 0; i < 1150 && player.status === 'ride'; i++) {
      const k = plan(player, mine ? 3 : 0, mine ? 1 : 0);
      inputs.push({ ...k, arrows: player.gliding && !mine });
      for (let j = 0; j < 12; j++) {
        step(player, k, timeScale(player) / 120);
        k.jump = false;
        k.trick = null;
      }
      if (inputs.length >= 15 || player.s >= marks[0] || player.status !== 'ride') {
        res = await p.evaluate(([inp, begin]) => window.runFrames(inp, begin), [inputs, initial]);
        initial = false;
        inputs = [];
        if (player.s >= marks[0] || player.status !== 'ride') {
          if (player.gliding) assert.ok(await p.locator('body.glide').count());
          if (marks[0] === 900 || marks[0] === 1890) {
            assert.equal(await p.locator('#jumpCue').isVisible(), true);
            assert.equal(await p.locator('#jumpKey').textContent(), 'Enter');
            assert.equal(
              await p.locator('#jumpText').textContent(),
              marks[0] === 900 ? 'Preskoč lávu' : 'Skoč z útesu',
            );
            assert.equal(await p.locator('#warning').textContent(), '');
          }
          await ss(label + marks.shift());
        }
      }
    }
    console.log('simulation', player.status, player.elapsed, player.penalty);
    if (res[0] === 'ride')
      res = await p.evaluate(() => window.runFrames(Array(12).fill({ steer: 0 }), false));
    assert.equal(res[0], 'win');
    assert.equal(player.mines, mine ? 2 : 0);
    assert.equal(player.ringCount, mine ? 5 : 15);
    const stats = await p.locator('#stats').textContent();
    console.log(stats, res[2]);
    assert.ok(stats.includes('FLOW ×' + player.bursts));
    assert.ok(res[2].includes('−   ' + player.precision + ' s za presnosť'));
    if (!mine) assert.equal(player.precision, 6);
    assert.ok(stats.includes(player.choices.join(' → ')));
    assert.ok(stats.includes('Kruhy ' + player.ringCount + ' / ' + player.ringCount));
  }
  assert.equal(await p.locator('#goals span').count(), 4);
  assert.equal(await p.locator('#goals .earned').count(), 3);
  const stored = await p.evaluate(() => Number(localStorage.getItem('emberfall-09-caldera-medals')));
  assert.equal(stored, 7);
  await p.evaluate(() => document.querySelector('#gear').click());
  assert.equal(await p.locator('#kits button:disabled').count(), 1);
  await p.evaluate(() => document.querySelector('#kits button:nth-child(2)').click());
  await ss('kits');
  await load();
  await p.waitForFunction(() => document.body.dataset.mode === 'ready', null, { polling: 100 });
  await p.evaluate(() => document.querySelector('#gear').click());
  assert.equal(await p.locator('#kits button:nth-child(2)').getAttribute('aria-pressed'), 'true');
  await p.evaluate(() => document.querySelector('#done').click());
  await p.evaluate(() => window.runFrames(Array(14).fill({ steer: 0 }), true));
  assert.match(await p.locator('#pace').textContent(), /DUCH/);
  await ss('ghost');
  assert.ok(
    await p.evaluate(() => {
      const rect = (id) => document.getElementById(id).getBoundingClientRect();
      return rect('radio').bottom < rect('dash').top;
    }),
  );
  await p.keyboard.press('g');
  assert.equal(await p.locator('#pace').textContent(), '');
  await p.keyboard.press('g');
  await p.keyboard.press('Escape');
  res = await p.evaluate(() => window.runFrames([], true));
  for (let i = 0; i < 60 && res[0] === 'ride'; i++)
    res = await p.evaluate(() => window.runFrames(Array(12).fill({ steer: 0 }), false));
  await ss('failed');
  console.log(res);
  assert.equal(res[0], 'lose');
  // Check no directional input after launching from the first fork.
  const inactive = startRun();
  inactive.status = 'ride';
  const recorded = [];
  while (inactive.status === 'ride' && inactive.elapsed < 52) {
    const keys = inactive.gliding ? {} : plan(inactive, 0, 1);
    recorded.push({ ...keys });
    for (let i = 0; i < 12; i++) {
      step(inactive, keys, timeScale(inactive) / 120);
      keys.jump = false;
    }
  }
  assert.equal(inactive.cause, 'spire');
  res = await p.evaluate((inputs) => window.runFrames(inputs, true), recorded);
  assert.equal(res[0], 'lose');
  assert.match(await p.locator('#level').textContent(), /DRUHÝ NÁRAZ/);
  await ss('wingCrash');
  await p.evaluate(() => document.querySelector('#train').click());
  await ss('lessons');
  await p.evaluate(() => {
    document.querySelector('[data-workout="0"]').click();
  });
  const progress = await p.evaluate(() => JSON.stringify(localStorage));
  await p.evaluate(() => window.runFrames(Array(12).fill({ boost: true }), 'sync'));
  await ss('untracked');
  assert.match(await p.locator('#radio').textContent(), /Skoč/);
  assert.equal(await p.locator('#timer').isVisible(), false);
  await p.evaluate(() => window.runFrames(Array(5).fill({ steer: 1, brake: true }), false));
  assert.match(await p.locator('#slideCue').textContent(), /DRIFT/);
  await ss('drifting');
  await p.evaluate(() => window.runFrames(Array(330).fill({}), false));
  assert.equal(await p.getAttribute('body', 'data-mode'), 'win');
  assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), progress);
  await p.evaluate(() => document.querySelector('#race').click());
  assert.equal(await p.locator('#timer').isVisible(), true);
  // A damaged ghost should not prevent a new run or lock earned gear.
  await p.evaluate(() => localStorage.setItem('emberfall-09-caldera', '{'));
  await load();
  await p.waitForFunction(() => document.body.dataset.mode === 'ready', null, { polling: 100 });
  await p.evaluate(() => document.querySelector('#gear').click());
  assert.equal(await p.locator('#kits button:disabled').count(), 1);
  await p.evaluate(() => document.querySelector('#done').click());
  await p.evaluate(() => window.runFrames([{ steer: 0 }], true));
  assert.equal(await p.locator('#pace').textContent(), '');
  // A missed cliff jump must lead directly back to a useful exercise.
  await p.keyboard.press('Escape');
  await p.evaluate(() => {
    document.querySelector('#train').click();
    document.querySelector('[data-workout="6"]').click();
  });
  res = await p.evaluate(() => window.runFrames(Array(50).fill({}), 'sync'));
  assert.equal(res[0], 'lose');
  assert.match(res[2], /skoč/);
  await ss('missedCliff');
  await p.evaluate(() => document.querySelector('#race').click());
  const gold = { ...startRun(2), status: 'ride' };
  let batch = [],
    sync = 'sync';
  const views = [-445, 202, 685, 1015, 1090, 1180, 1244, 1310, 1346, 1880, 1950, 2600];
  while (gold.status === 'ride' && gold.elapsed < 115) {
    const keys = plan(gold, 5, 1);
    if (gold.s > 645 && gold.s < 710) keys.grip = keys.jump || !!gold.hang;
    batch.push({ ...keys, jump: keys.jump || keys.grip });
    for (let i = 0; i < 12; i++) {
      step(gold, keys, timeScale(gold) / 120);
      keys.jump = false;
      keys.trick = null;
    }
    if (batch.length >= 15 || gold.s >= views[0] || gold.status !== 'ride') {
      res = await p.evaluate(([data, begin]) => window.runFrames(data, begin), [batch, sync]);
      batch = [];
      sync = false;
      if (gold.s >= views[0]) await ss('gold' + views.shift());
    }
  }
  assert.equal(res[0], 'win');
  assert.match(await p.locator('#earned').textContent(), /Zlatá žila/);
  assert.match(await p.locator('#stats').textContent(), /Čistá štôlňa/);
  assert.equal(await p.locator('#goals .earned').count(), 4);
  await load();
  await p.waitForFunction(() => document.body.dataset.mode === 'ready', null, { polling: 100 });
  await p.evaluate(() => document.querySelector('#gear').click());
  assert.equal(await p.locator('#kits button:disabled').count(), 0);
  await p.evaluate(() => document.querySelector('#kits button:last-child').click());
  await ss('goldLocker');
  console.log('Passed: missed cliff, gold outfit, clean shaft, all four goals');
  assert.deepEqual(err, []);
} finally {
  await b.close();
}
