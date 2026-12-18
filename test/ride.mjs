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
  await act(100, 'v2ready');
  await p.evaluate(() => document.querySelector('#start').click());
  await act(500, 'v2normal');
  await p.keyboard.down('l');
  await act(510, 'v2down');
  await p.keyboard.up('l');
  await act(400);
  await p.keyboard.down('d');
  await p.keyboard.down('Shift');
  await act(270, 'v2turn');
  await p.keyboard.up('d');
  await p.keyboard.up('Shift');
  await p.keyboard.press('Space');
  await act(80);
  await p.keyboard.press('e');
  await act(190, 'v2jump');
  await act(450, 'v2land');
  await p.keyboard.press('Space');
  await act(300, 'v2perfect');
  assert.equal(await p.locator('#points').textContent(), '450');
  assert.match(await p.locator('#feedback').textContent(), /Presný dopad/);
  await p.keyboard.press('v');
  assert.equal(await p.getAttribute('#mode', 'aria-pressed'), 'false');
  await p.keyboard.press('Space');
  await act(100);
  await p.keyboard.press('x');
  await act(260, 'v2flip');
  await act(70, 'v2reverse');
  await act(880, 'v2back');
  assert.equal((await p.locator('#points').textContent()).replace(/\D/g, ''), '1013');
  await p.keyboard.press('r');
  await act(50);
  await p.keyboard.press('Space');
  await act(600);
  await p.keyboard.press('q');
  await act(360);
  assert.equal(await p.locator('#points').textContent(), '0');
  assert.match(await p.locator('#feedback').textContent(), /Nedokončený/);
  assert.deepEqual(errors, []);
  console.log('Passed: rider, camera, perfect 360, flip, failed late spin and restart');
} finally {
  await b.close();
}
