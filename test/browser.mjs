import { mkdirSync } from 'node:fs';
mkdirSync('artifacts', { recursive: true });
import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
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
      for (let { steer, boost, jump } of inputs) {
        for (let [key, on] of [
          ['KeyD', steer === 1],
          ['KeyA', steer === -1],
          ['ShiftLeft', boost],
          ['Space', jump],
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
  let player = fresh();
  player.status = 'ride';
  let inputs = [],
    res,
    initial = true;
  let marks = [167, 193, 214, 247, 551, 613, 640, 680, 1190, 1350, 1755, 1904, 2303, 2355, 2500];
  for (let i = 0; i < 1150 && player.status === 'ride'; i++) {
    const risk = player.items.find(
      (o) => !o.done && o.s >= player.s - 3 && ['rock', 'bomb'].includes(o.kind),
    );
    const river = player.items.find((o) => o.kind === 'river' && o.s > player.s);
    const target = risk && risk.s - player.s < 42 ? (risk.x >= 0 ? -5 : 5) : 0;
    let k = {
      steer: Math.round(Math.max(-1, Math.min(1, (target - player.x - player.vx * 0.085) / 1.4))),
      boost: player.energy > 18 || (player.boost > 0.25 && player.energy > 1),
      jump: !!(river && river.s - player.s < 0.34 * player.speed && player.air === 0),
    };
    inputs.push({ ...k });
    for (let j = 0; j < 12; j++) {
      step(player, k, 1 / 120);
      k.jump = false;
    }
    if (inputs.length >= 15 || player.s >= marks[0] || player.status !== 'ride') {
      res = await p.evaluate(([inp, begin]) => window.runFrames(inp, begin), [inputs, initial]);
      initial = false;
      inputs = [];
      if (player.s >= marks[0] || player.status !== 'ride') {
        console.log(player.s, res);
        await ss('stage' + marks.shift());
      }
    }
  }
  console.log('simulation', player.status, player.elapsed, player.penalty);
  if (res[0] === 'ride') res = await p.evaluate(() => window.runFrames(Array(12).fill({ steer: 0 }), false));
  assert.equal(res[0], 'win');
  assert.equal(await p.locator('#goals span').count(), 3);
  assert.ok((await p.locator('#goals .earned').count()) >= 1);
  const stored = await p.evaluate(() => Number(localStorage.getItem('emberfall-03-caldera-medals')));
  assert.ok(stored > 0);
  res = await p.evaluate(() => window.runFrames([], true));
  for (let i = 0; i < 60 && res[0] === 'ride'; i++)
    res = await p.evaluate(() => window.runFrames(Array(12).fill({ steer: 0 }), false));
  await ss('failed');
  console.log(res);
  assert.equal(res[0], 'lose');
  assert.deepEqual(err, []);
} finally {
  await b.close();
}
