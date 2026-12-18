import { mkdirSync } from 'node:fs';
mkdirSync('artifacts', { recursive: true });
import { chromium } from 'playwright';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-unsafe-swiftshader', '--disable-background-networking'],
});
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  p.on('console', (m) => {
    if (['warning', 'error'].includes(m.type())) {
      console.log(m.text().slice(0, 1200));
      if (m.type() === 'error') errors.push(m.text());
    }
  });
  p.on('pageerror', (e) => {
    console.log(e);
    errors.push(e.message);
  });
  await p.addInitScript(() => {
    localStorage.setItem('ef-camera-03', 'show');
    let cb, t;
    window.requestAnimationFrame = (f) => (cb = f);
    window.advance = (ms) => {
      if (!t) t = performance.now();
      for (let i = 0; i < ms; i += 30) {
        t += Math.min(30, ms - i);
        cb(t);
      }
    };
  });
  await p.goto(pathToFileURL(path.resolve('Emberfall.html')).href);
  await p.waitForFunction(() => document.body.dataset.mode === 'ready', null, {
    polling: 100,
    timeout: 10000,
  });
  const act = async (ms, name) => {
    await p.evaluate((ms) => window.advance(ms), ms);
    if (name) await p.screenshot({ path: 'artifacts/' + name + '.jpg', quality: 90 });
  };
  const press = (key) => p.keyboard.press(key);
  const rotating = () => p.locator('#hud').evaluate((el) => el.classList.contains('rotating'));
  const score = async () => Number((await p.locator('#points').textContent()).replace(/\D/g, ''));
  await act(100, 'v4ready');
  await act(1440, 'v4storm');
  assert.equal(await p.getAttribute('#mode', 'data-camera'), 'eyes');
  await p.evaluate(() => document.querySelector('#start').click());
  await act(600, 'v4normal');
  await p.keyboard.down('l');
  await act(510, 'v4down');
  await p.keyboard.up('l');
  await p.keyboard.down('b');
  await act(420, 'v4rear');
  await p.keyboard.up('b');
  await press('ArrowRight');
  await act(210, 'v4spin1');
  assert.ok(await rotating());
  await press('v');
  assert.equal(await p.getAttribute('#mode', 'data-camera'), 'eyes');
  await act(230, 'v4spin2');
  await act(220, 'v4spin3');
  await act(440, 'v4land');
  await press('Enter');
  await act(350, 'v4perfect');
  assert.equal(await rotating(), false);
  assert.equal(await score(), 450);
  assert.match(await p.locator('#feedback').textContent(), /Presný dopad/);
  await press('ArrowDown');
  await act(320, 'v4flip1');
  assert.ok(await rotating());
  await act(210, 'v4flip2');
  await act(200, 'v4flip3');
  await act(850, 'v4after');
  assert.equal(await score(), 1013);
  assert.equal(await rotating(), false);
  await press('r');
  await press('ArrowLeft');
  await act(430, 'v4eyes');
  assert.ok(await rotating());
  await act(1100);
  await press('v');
  assert.equal(await p.getAttribute('#mode', 'data-camera'), 'steady');
  await press('ArrowUp');
  await act(290, 'v4stable');
  assert.equal(await rotating(), false);
  await act(760);
  await press('v');
  await press('r');
  await press('ArrowUp');
  await act(310, 'v4front1');
  await act(210, 'v4front2');
  await act(250, 'v4front3');
  await act(950);
  assert.equal(await score(), 450);
  await press('r');
  await act(50);
  await press('Space');
  await act(600);
  await press('q');
  await act(630);
  assert.equal(await score(), 0);
  assert.match(await p.locator('#feedback').textContent(), /Nedokončený/);
  await press('r');
  await p.keyboard.down('s');
  await act(2500, 'v4heat');
  await act(3000, 'v4lost');
  assert.match(await p.locator('#level').textContent(), /LÁVA/);
  await p.keyboard.up('s');
  await p.evaluate(() => {
    document.querySelector('#help').click();
    document.querySelector('#classic').click();
    document.querySelector('#ok').click();
  });
  await press('r');
  await p.keyboard.down('ArrowLeft');
  await act(150);
  assert.equal(await rotating(), false);
  await p.keyboard.up('ArrowLeft');
  await press('x');
  await act(360);
  assert.equal(await rotating(), true);
  assert.deepEqual(errors, []);
  console.log(
    'Passed: rider, camera, perfect 360, flip, failed late spin, wave loss, classic controls and restart',
  );
} finally {
  await b.close();
}
