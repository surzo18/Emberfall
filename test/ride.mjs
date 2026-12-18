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
    let cb, t;
    window.requestAnimationFrame = (f) => (cb = f);
    window.advance = (ms) => {
      if (!t) t = performance.now();
      for (let i = 0; i < ms; i += 10) {
        t += 10;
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
  const external = () => p.locator('#hud').evaluate((el) => el.classList.contains('external'));
  const score = async () => Number((await p.locator('#points').textContent()).replace(/\D/g, ''));
  await act(100, 'v3ready');
  assert.equal(await p.getAttribute('#mode', 'data-camera'), 'show');
  await p.evaluate(() => document.querySelector('#start').click());
  await act(600, 'v3normal');
  await p.keyboard.down('l');
  await act(510, 'v3down');
  await p.keyboard.up('l');
  await p.keyboard.down('b');
  await act(420, 'v3rear');
  await p.keyboard.up('b');
  await press('ArrowRight');
  await act(210, 'v3spin1');
  assert.ok(await external());
  await act(230, 'v3spin2');
  await act(220, 'v3spin3');
  await act(440, 'v3land');
  await press('Enter');
  await act(350, 'v3perfect');
  assert.equal(await external(), false);
  assert.equal(await score(), 450);
  assert.match(await p.locator('#feedback').textContent(), /Presný dopad/);
  await press('ArrowDown');
  await act(320, 'v3flip1');
  await act(210, 'v3flip2');
  await act(200, 'v3flip3');
  await act(850, 'v3after');
  assert.equal(await score(), 1013);
  assert.equal(await external(), false);
  await press('r');
  await press('v');
  assert.equal(await p.getAttribute('#mode', 'data-camera'), 'eyes');
  await press('ArrowLeft');
  await act(430, 'v3eyes');
  assert.equal(await external(), false);
  await act(1100);
  await press('v');
  assert.equal(await p.getAttribute('#mode', 'data-camera'), 'steady');
  await press('ArrowUp');
  await act(290, 'v3stable');
  assert.equal(await external(), false);
  await act(760);
  await press('v');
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
  await act(2500, 'v3heat');
  await act(3000, 'v3lost');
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
  assert.equal(await external(), false);
  await p.keyboard.up('ArrowLeft');
  await press('x');
  await act(360);
  assert.equal(await external(), true);
  assert.deepEqual(errors, []);
  console.log(
    'Passed: rider, camera, perfect 360, flip, failed late spin, wave loss, classic controls and restart',
  );
} finally {
  await b.close();
}
