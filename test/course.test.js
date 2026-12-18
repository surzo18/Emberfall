import { inside } from '../src/routes.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, step, caldera } from '../src/course.js';
const hold = { steer: 0 },
  dt = 1 / 120;
function ride(auto) {
  let p = fresh(),
    log = {};
  p.status = 'ride';
  while (p.status === 'ride' && p.elapsed < 140) {
    let risk = p.items.find((o) => !o.done && o.s >= p.s - 4 && ['rock', 'bomb'].includes(o.kind));
    let river = p.items.find((o) => o.kind === 'river' && o.s > p.s);
    const target = risk && risk.s - p.s < 40 ? (risk.x >= 0 ? -5 : 5) : 0;
    step(
      p,
      auto
        ? {
            steer: Math.sign(target - p.x - p.vx * 0.085),
            boost: p.energy > 18 || (p.boost > 0.25 && p.energy > 1),
            jump: river && river.s - p.s < 0.26 * p.speed && p.air === 0,
          }
        : hold,
      dt,
      (key, o) => {
        (log[key] ??= []).push(o?.s);
      },
    );
    assert.ok(p.air >= 0 && p.energy >= 0 && p.energy <= 100 && Math.abs(p.x) < 9.5);
  }
  console.log({
    state: p.status,
    time: p.elapsed,
    remaining: p.remaining,
    penalty: p.penalty,
    cells: p.cells,
    cleared: log.clear?.length,
    hits: log.hit,
  });
  return { p, log };
}
test('route is finishable with steering and timely jumps', () => {
  const { p, log } = ride(true);
  assert.equal(p.status, 'win');
  assert.equal(p.section, 3);
  assert.equal(log.clear.length, caldera.rivers.length);
  assert.equal(log.win.length, 1);
  assert.ok(p.cells > 0);
});
test('idle ride fails, fresh run does not inherit a failure', () => {
  const { p, log } = ride(false);
  assert.equal(p.status, 'lose');
  assert.equal(log.lose.length, 1);
  assert.ok(log.hit.length > 0);
  assert.equal(fresh().penalty, 0);
});
test('pause freezes a jump, no midair double jump', () => {
  let p = fresh();
  p.status = 'ride';
  step(p, { ...hold, jump: true }, dt);
  assert.ok(p.air > 0);
  const vy = p.vy;
  step(p, { ...hold, jump: true }, dt);
  assert.ok(p.vy < vy);
  p.status = 'pause';
  const before = structuredClone(p);
  step(p, hold, 1);
  assert.deepEqual(before, p);
});
test('crystal streak, gate, lava penalty, boost and ramp use their own rules', () => {
  let p = fresh();
  p.status = 'ride';
  const trigger = (kind, offset = 0) => {
    const o = p.items.find((o) => o.kind === kind && !o.done && !inside(o.s));
    p.s = o.s + offset;
    p.x = o.x;
    p.hit = 0;
    p.air = p.vy = 0;
    step(p, hold, dt);
  };
  for (let i = 0; i < 6; i++) trigger('cell');
  assert.equal(p.bonus, 1);
  assert.equal(p.cells, 6);
  trigger('river');
  assert.equal(p.penalty, 4);
  assert.equal(p.chain, 0);
  trigger('gate', -0.01);
  assert.equal(p.bonus, 4);
  assert.equal(p.section, 1);
  trigger('ramp', -2);
  assert.ok(p.vy > 10);
  const e = p.energy;
  step(p, { ...hold, boost: true }, dt);
  assert.ok(p.energy < e);
});
