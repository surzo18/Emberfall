import { test } from 'node:test';
import assert from 'node:assert/strict';
import { controls } from '../src/controls.js';
import { caldera, fresh, step } from '../src/course.js';
import { rifts, mineOffset } from '../src/routes.js';
import { pilot } from './pilot.js';

const dt = 1 / 120;
function approachCut(r, x) {
  const p = { ...fresh(), s: r.start - 0.1, x, speed: 34, wave: r.start - 73, status: 'ride' };
  step(p, { jump: r.final }, dt);
  return p;
}
test('either side of a fork preserves the world position, and a jump launches the final flight', () => {
  for (const r of rifts)
    for (const x of [-5, 0, 5]) {
      const p = approachCut(r, x);
      assert.equal(p.rift, r);
      const shaft = r.id === 1 && x === 0;
      assert.equal(p.secret, shaft);
      assert.equal(p.gliding, !shaft && x * r.side <= 0);
      assert.ok(Math.abs(p.x + p.offset - x) < 0.001);
      assert.equal(p.offset, p.gliding || p.secret ? 0 : mineOffset(r, p.s));
    }
});
test('both aerial patterns and all four combinations of forks can finish with every hoop', () => {
  for (const variant of [0, 1])
    for (const route of [0, 1, 2, 3]) {
      const p = { ...fresh(caldera, variant), status: 'ride' };
      const log = [];
      while (p.status === 'ride' && p.elapsed < 110) {
        const k = pilot(p, !!(route & (p.s < 750 ? 1 : 2)));
        for (let j = 0; j < 12; j++) {
          step(p, k, dt, (type) => log.push(type));
          k.jump = false;
          assert.ok(p.wings >= 0 && p.wings <= 1);
          assert.ok(Number.isFinite(p.air + p.x + p.speed));
        }
      }
      assert.equal(p.status, 'win');
      assert.deepEqual(p.choices, [route & 1 ? 'Baňa' : 'Let', route & 2 ? 'Baňa' : 'Let', 'Let']);
      assert.equal(p.ringCount, p.flights * 5);
      assert.equal(p.ringBest, 5);
      assert.equal(log.filter((t) => t === 'collapse').length, 1);
      assert.equal(log.filter((t) => t === 'flare').length, p.flights);
      assert.equal(log.filter((t) => t === 'mineExit').length, p.mines);
      assert.ok(!log.includes('strike') && !log.includes('rough'));
      assert.equal(p.wings, 0);
    }
});
test('a spire only charges once and the landing assist cannot cancel the rough landing penalty', () => {
  const r = rifts[0],
    p = approachCut(r, 4);
  const o = p.paths[0].stacks[0];
  p.s = o.s - 4;
  p.flightX = o.x;
  p.ringStreak = 1;
  for (let i = 0; i < 30; i++) step(p, {}, dt);
  assert.ok(o.struck);
  assert.equal(p.penalty, 3);
  assert.equal(p.ringStreak, 0);
  p.s = r.end - 10;
  p.flightX = 12;
  while (p.gliding && p.status === 'ride') step(p, {}, dt);
  assert.equal(p.penalty, 5);
  assert.equal(p.wings, 0);
  assert.equal(p.rift, null);
  assert.ok(Math.abs(p.x) <= 7.8);
  assert.ok(!fresh().paths[0].stacks[0].struck);
});
test('flight controls support the right hand and pause freezes altitude and velocity', () => {
  const p = approachCut(rifts[2], 0);
  const up = controls(new Set(['ArrowUp', 'ArrowLeft']), false, true);
  assert.deepEqual(up, controls(new Set(['KeyS', 'KeyA']), true, true));
  assert.deepEqual(up, controls(new Set(['ArrowUp', 'ArrowLeft', 'KeyW']), false, true));
  const down = controls(new Set(['ArrowDown', 'ArrowRight']), false, true);
  assert.deepEqual(down, controls(new Set(['KeyW', 'KeyD']), false, true));
  for (let i = 0; i < 85; i++) step(p, up, dt);
  assert.ok(p.altitude > 0 && p.x < 0 && p.wings > 0.9);
  p.status = 'pause';
  const snap = structuredClone(p);
  step(p, down, 1);
  assert.deepEqual(p, snap);
  p.status = 'ride';
  for (let i = 0; i < 185; i++) step(p, down, dt);
  assert.ok(p.altitude < 0 && p.vx > 0);
});
