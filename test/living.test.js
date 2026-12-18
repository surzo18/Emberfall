import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startRun, step } from '../src/course.js';
import { goldRun } from '../src/record.js';
import { rifts, enter, collapseAt } from '../src/routes.js';
import { timeScale, launch } from '../src/freestyle.js';
import { plan } from './pilot.js';

function ride(props = {}, workout = -1) {
  return { ...startRun(0, workout), status: 'ride', ...props };
}
function tick(p, n, k = {}, emit) {
  for (let i = 0; i < n; i++) {
    step(p, k, timeScale(p) / 120, emit);
    k.jump = false;
    k.trick = null;
  }
}
test('a held grab combines with a clean landing, while a brief tap cannot earn it', () => {
  for (const grip of [false, true]) {
    const p = ride({}, 0);
    tick(p, 82, { jump: true, grip });
    assert.equal(p.grabbed, grip);
    assert.equal(p.score, 0);
    tick(p, 35, { jump: true });
    assert.equal(p.grabs, Number(grip));
    assert.equal(p.score, grip ? 400 : 150);
    assert.equal(p.grab, 0);
  }
});
test('a grab on a vent clears the early landing cue but a botched trick loses the grab', () => {
  const p = ride({}, 0);
  launch(p, true);
  tick(p, 22);
  tick(p, 67, { jump: true, grip: true });
  assert.equal(p.grabbed, true);
  assert.equal(p.brace, null);
  tick(p, 51);
  tick(p, 80, { trick: 'back' });
  assert.equal(p.grabs, 0);
  assert.equal(p.misses, 1);
  assert.equal(p.score, 0);
});
test('a rail releases on steering and the same continuous contact only scores once', () => {
  const p = ride({ s: 171, x: -6.39, speed: 32 }, 2);
  enter(p, rifts[0], () => {});
  tick(p, 158);
  assert.equal(p.grinds, 1);
  assert.ok(p.rail > 0.9);
  tick(p, 24, { steer: 1 });
  assert.equal(p.railRun, 0);
  assert.ok(p.rail < 0.2);
});
test('the hull strikes only its marked side and free ride has no wreck', () => {
  for (const pattern of [0, 1])
    for (const free of [false, true])
      for (const side of [-1, 1]) {
        const p = ride({ s: -419.2, x: 8 * side, pattern, speed: 38 }, free ? 0 : 1);
        tick(p, 5);
        const hit = !free && side === (pattern ? -1 : 1);
        assert.equal(p.penalty, hit ? 3 : 0);
        assert.equal(p.spills, Number(hit));
        assert.equal(p.wreckHit !== null, hit);
      }
});
test('three missed shutters remove the entire bonus and cannot count as a bridge', () => {
  const p = ride({ s: 1039, speed: 32 }, 4);
  tick(p, 2100);
  assert.equal(p.status, 'win');
  assert.equal(p.shaftHits, 3);
  assert.equal(p.precision, 0);
  assert.equal(p.penalty, 9);
  assert.equal(p.mines, 0);
  assert.equal(p.cleanShaft, false);
  assert.equal(p.rideLift, 0);
});
test('final leap accepts an early or late press and a missed jump is fatal', () => {
  for (const press of [collapseAt + 0.5, 1918, null]) {
    const p = ride({ s: collapseAt - 2, speed: 35 }, 6);
    let launches = 0;
    while (p.status === 'ride' && p.s < 1922)
      tick(p, 1, { jump: press !== null && p.s >= press && !p.committed }, (name) => {
        if (name === 'jump') launches++;
      });
    assert.equal(launches, press === null ? 0 : 1);
    assert.equal(p.gliding, press !== null);
    assert.equal(p.cause, press === null ? 'drop' : null);
  }
});
test('the gold outfit requires all three moves, clean passage and a ranked win in one run', () => {
  const p = ride();
  while (p.status === 'ride' && p.elapsed < 110) {
    const k = plan(p, 5, 1);
    if (p.s > 645 && p.s < 710) k.grip = k.jump || !!p.hang;
    tick(p, 12, k);
  }
  assert.equal(goldRun(p), true);
  for (const key of ['grabs', 'grinds', 'walls', 'cleanShaft'])
    assert.equal(goldRun({ ...p, [key]: 0 }), false);
  assert.equal(goldRun({ ...p, training: true }), false);
  assert.equal(goldRun({ ...p, status: 'lose' }), false);
});
