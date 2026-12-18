import { timeScale } from '../src/freestyle.js';
import { mkdirSync } from 'node:fs';
mkdirSync('artifacts', { recursive: true });
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { pilot } from './pilot.js';
import { fresh, step } from '../src/course.js';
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
      if (begin) {
        document.querySelector('#start').click();
        t = performance.now();
      }
      const event = (code, type) => window.dispatchEvent(new KeyboardEvent(type, { code }));
      for (let { steer, boost, jump, brake, arrows } of inputs) {
        for (let [key, on] of [
          ['ArrowRight', arrows && steer === 1],
          ['ArrowLeft', arrows && steer === -1],
          ['ArrowUp', arrows && brake],
          ['ArrowDown', arrows && boost],
          ['KeyD', !arrows && steer === 1],
          ['KeyA', !arrows && steer === -1],
          ['ShiftLeft', !arrows && boost],
          ['Space', jump],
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
    let player = fresh(undefined, Number(mine));
    player.status = 'ride';
    let inputs = [],
      initial = true;
    let marks = mine
      ? [129, 180, 210, 270, 381, 420, 454, 1070, 1170, 1990, 2400]
      : [
          117, 143, 173, 191, 234, 300, 370, 394, 411, 450, 535, 675, 697, 710, 817, 831, 1015, 1150, 1170,
          1192, 1590, 1695, 1770, 1802, 1813, 1820, 1827, 1835, 1840, 1850, 1930, 1975, 1991, 2157, 2298,
          2335, 2360,
        ];
    for (let i = 0; i < 1150 && player.status === 'ride'; i++) {
      const k = pilot(player, mine);
      inputs.push({ ...k, arrows: player.gliding && !mine });
      for (let j = 0; j < 12; j++) {
        step(player, k, timeScale(player) / 120);
        k.jump = false;
      }
      if (inputs.length >= 15 || player.s >= marks[0] || player.status !== 'ride') {
        res = await p.evaluate(([inp, begin]) => window.runFrames(inp, begin), [inputs, initial]);
        initial = false;
        inputs = [];
        if (player.s >= marks[0] || player.status !== 'ride') {
          if (player.gliding) assert.ok(await p.locator('body.glide').count());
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
  assert.equal(await p.locator('#goals span').count(), 3);
  assert.equal(await p.locator('#goals .earned').count(), 3);
  const stored = await p.evaluate(() => Number(localStorage.getItem('emberfall-06-caldera-medals')));
  assert.equal(stored, 7);
  res = await p.evaluate(() => window.runFrames([], true));
  for (let i = 0; i < 60 && res[0] === 'ride'; i++)
    res = await p.evaluate(() => window.runFrames(Array(12).fill({ steer: 0 }), false));
  await ss('failed');
  console.log(res);
  assert.equal(res[0], 'lose');
  // Check a repeated edge push, recovery via restart, and a flight with
  // no directional input after choosing the right lane on the first fork.
  res = await p.evaluate(() => window.runFrames(Array(22).fill({ steer: 1 }), true));
  assert.equal(res[0], 'lose');
  assert.match(await p.locator('#level').textContent(), /MIMO TRATE/);
  const inactive = fresh();
  inactive.status = 'ride';
  const recorded = [];
  while (inactive.status === 'ride' && inactive.elapsed < 20) {
    const keys = inactive.gliding ? {} : pilot(inactive, false);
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
  assert.deepEqual(err, []);
} finally {
  await b.close();
}
