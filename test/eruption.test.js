import { test } from 'node:test';
import assert from 'node:assert/strict';
import { action, controls } from '../src/controls.js';
import { fresh, step, caldera } from '../src/course.js';
import { moves, rotation, timeScale } from '../src/freestyle.js';
const dt = 1 / 120;
function run(extra = {}) {
  return { ...fresh(), status: 'ride', speed: 30, cameraMode: 'eyes', ...extra };
}
test('arrows trigger opposite rotations while the left hand can continue carving and boosting', () => {
  for (const [arrow, move] of Object.entries({
    ArrowUp: 'front',
    ArrowDown: 'back',
    ArrowRight: 'right',
    ArrowLeft: 'left',
  })) {
    const p = run({ items: [] });
    const k = controls(new Set(['KeyW', 'KeyD', arrow]), false);
    assert.ok(k.boost && k.steer === 1 && !k.brake);
    assert.equal(action(arrow, false), move);
    step(p, { ...k, trick: action(arrow, false) }, dt);
    assert.ok(p.air > 0 && timeScale(p) < 1);
    const m = moves[move];
    while (p.spinTime < m.duration / 2) step(p, k, dt);
    const r = rotation(p);
    assert.ok(Math.abs(r.spin - Math.PI * m.yaw) < 0.17);
    assert.ok(Math.abs(r.flip - Math.PI * m.pitch) < 0.17);
    for (let i = 0; i < 130; i++) step(p, {}, dt);
    assert.equal(p.score, m.value);
    assert.ok(timeScale(p) === 1);
  }
  assert.equal(action('Enter', false), 'jump');
  assert.equal(action('Space', false), 'jump');
});
test('classic layout does not issue simultaneous steering and trick requests', () => {
  const keys = new Set(['ArrowLeft', 'ArrowUp']);
  assert.equal(action('ArrowLeft', true), undefined);
  assert.equal(controls(keys, true).steer, -1);
  assert.ok(controls(keys, true).boost);
  assert.equal(action('KeyX', true), 'back');
});
test('a trick at the lip keeps ramp lift and a second input can be queued immediately', () => {
  const p = run({ s: caldera.ramps[0][0] - 5, x: caldera.ramps[0][1] });
  step(p, { trick: 'left' }, dt);
  assert.ok(p.hang > 1.2);
  step(p, { trick: 'front' }, dt);
  assert.equal(p.next, 'front');
  while (p.hang) step(p, {}, dt);
  assert.equal(p.comboBest, 2);
  assert.equal(p.score, 1200);
});
test('each fractured section has a clear lane and a single penalty in its pool', () => {
  for (const [s, side, len] of caldera.breaks) {
    for (const lane of [side, -side]) {
      const p = run({ s: s - 4, x: lane * 4 });
      let hits = 0;
      while (p.s < s + len + 1)
        step(p, {}, dt, (type, o) => {
          if (type === 'hit') {
            assert.equal(o.kind, 'break');
            hits++;
          }
        });
      assert.equal(hits, lane === side ? 1 : 0);
      assert.equal(p.penalty, 4 * hits);
      assert.equal(p.ruptures, 1 - hits);
    }
  }
});
test('a well-timed jump clears a broken lane without damage', () => {
  const p = run({ s: caldera.breaks[0][0] - 3.5, x: -3, speed: 37 });
  step(p, { jump: true }, dt);
  while (p.hang) step(p, {}, dt);
  assert.equal(p.penalty, 0);
  assert.equal(p.ruptures, 1);
});
test('the lava can overtake a slow rider independently of the clock', () => {
  const p = run({ speed: 10 });
  while (p.status === 'ride' && p.elapsed < 7) step(p, { brake: true }, dt);
  assert.equal(p.cause, 'wave');
  assert.ok(p.remaining > 70);
  const end = p.wave;
  step(p, {}, 1);
  assert.equal(p.wave, end);
  const q = run({ remaining: 0.001 });
  step(q, {}, dt);
  assert.equal(q.cause, 'time');
});
