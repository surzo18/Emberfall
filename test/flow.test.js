import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, step } from '../src/course.js';
import { charge, resultTime, duration } from '../src/flow.js';
import { timeScale } from '../src/freestyle.js';
import { pilot } from './pilot.js';
import { rifts, arch } from '../src/routes.js';
import { freshHazards } from '../src/hazards.js';

const dt = 1 / 120;
function rider(changes = {}) {
  const p = { ...fresh(), status: 'ride', speed: 34, ...changes },
    log = [];
  const emit = (key) => log.push(key);
  function advance(ticks, k = {}) {
    for (let i = 0; i < ticks && p.status === 'ride'; i++) step(p, k, dt, emit);
  }
  return { p, log, advance, emit };
}
test('a close pass starts a timed FLOW, pause freezes it, turbo is free and the boost expires', () => {
  const { p, log, advance } = rider({ adrenaline: 70, items: [{ kind: 'rock', x: 3, s: 1, r: 2.1 }] });
  advance(4);
  assert.equal(p.bursts, 1);
  assert.ok(timeScale(p) < 1);
  const fuel = p.energy;
  advance(104, { boost: true });
  assert.ok(p.speed > 48 && p.energy === fuel);
  p.status = 'pause';
  const frozen = structuredClone(p);
  step(p, { boost: true }, 3);
  assert.deepEqual(p, frozen);
  p.status = 'ride';
  advance(duration * 120);
  assert.equal(p.flow, 0);
  assert.equal(timeScale(p), 1);
  assert.deepEqual(
    log.filter((x) => x.startsWith('flow')),
    ['flow', 'flowEnd'],
  );
});
test('a hit interrupts FLOW and lost energy is not credited as adrenaline', () => {
  const { p, log, advance, emit } = rider({ items: [{ kind: 'rock', x: 0, s: 3, r: 2.1 }] });
  charge(p, 100, emit);
  advance(12);
  assert.ok(log.includes('hit') && log.includes('flowEnd'));
  assert.equal(p.adrenaline + p.flow, 0);
  assert.equal(resultTime(p), p.elapsed + 3);
});
test('braking saves a skidding board, continuing into the edge causes a fall', () => {
  for (const recover of [false, true]) {
    const { p, log, advance } = rider({ items: [], speed: 44, x: 8.6, vx: 15 });
    advance(24, { steer: 1 });
    assert.ok(p.slip > 0 && p.balance > 0.28 && log.includes('danger'));
    advance(97, recover ? { brake: true } : { steer: 1 });
    assert.equal(p.cause, null);
    assert.equal(p.spills, recover ? 0 : 1);
    assert.equal(log.includes('spill'), !recover);
    if (recover) assert.equal(p.balance, 0);
  }
});
test('both layouts punish hands-off flight even if the mine bridges were taken', () => {
  for (const variant of [0, 1])
    for (const mine of [false, true]) {
      const p = { ...fresh(undefined, variant), status: 'ride' };
      while (p.status === 'ride' && p.elapsed < 110) {
        const k = p.gliding ? {} : pilot(p, mine);
        for (let i = 0; i < 12; i++) {
          step(p, k, dt * timeScale(p));
          k.jump = false;
        }
      }
      assert.equal(p.cause, 'spire');
      assert.equal(p.wingHits, 2);
      assert.equal(p.flights, 1);
      assert.equal(p.mines, mine ? 2 : 0);
    }
});
test('a deep dive or wide miss cannot be rescued at the lip', () => {
  for (const [x, height] of [
    [22, 0],
    [3, -17],
  ]) {
    const r = rifts[0];
    const { p, advance, log } = rider({ s: r.end - 6, rift: r, gliding: true, flightX: x, altitude: height });
    advance(60);
    assert.equal(p.cause, 'cliff');
    assert.ok(log.includes('crash') && !log.includes('flare'));
  }
});
test('a low line inside the basalt eye earns a skim while the rim damages the suit', () => {
  const r = rifts[1];
  for (const low of [true, false]) {
    const { p, advance, log } = rider({ rift: r, gliding: true });
    const o = p.paths[1].stacks[1];
    p.s = o.s - 0.2;
    p.flightX = o.x;
    p.altitude = o.y - arch(r, o.s) - (low ? 5 : 12);
    advance(4);
    assert.equal(p.wingHits, low ? 0 : 1);
    assert.ok(log.includes(low ? 'skim' : 'strike'));
  }
});
test('every roller and jet warns, hits once, and leaves the other side clear', () => {
  for (const hazard of freshHazards().hazards)
    for (const avoid of [true, false]) {
      const { p, advance, log } = rider({ items: [], s: hazard.s - 69, x: hazard.x * (avoid ? -1 : 1) });
      // A world-space heading must be corrected on the curving open slope.
      const target = p.x;
      for (let i = 0; i < 470; i++) {
        const d = target - p.x - 0.2 * p.vx;
        advance(1, { steer: Math.abs(d) > 0.6 ? Math.sign(d) : 0 });
      }
      assert.ok(p.s > hazard.s + 5);
      const alarm = hazard.kind === 'jet' ? 'geyser' : 'rumble';
      assert.equal(log.filter((n) => n === alarm).length, 1);
      assert.equal(p.penalty, avoid ? 0 : 3);
      if (!avoid) assert.ok(log.indexOf(alarm) < log.indexOf('hit'));
    }
});
test('precision rewards are limited to one per crossing and do not alter survival time', () => {
  const r = rifts[0];
  for (const mine of [false, true])
    for (const success of [false, true]) {
      const { p, log, advance } = rider({
        s: r.end - 0.2,
        rift: r,
        gliding: !mine,
        ringStreak: success ? 5 : 4,
        mineCells: 0,
        minePenalty: 0,
        cells: success ? 10 : 9,
        items: [],
      });
      advance(8);
      assert.equal(p.precision, success ? 2 : 0);
      assert.equal(log.filter((n) => n === 'precision').length, success ? 1 : 0);
      assert.ok(Math.abs(p.remaining + p.elapsed - p.level.seconds) < 1e-6);
    }
});
test('a new pattern swaps the broken side and leaves the original track intact', () => {
  const lanes = (pattern) =>
    fresh(undefined, pattern)
      .items.filter((o) => o.kind === 'break')
      .map((o) => o.x);
  const original = lanes(0);
  assert.deepEqual(
    lanes(1),
    original.map((side) => -side),
  );
  assert.deepEqual(lanes(0), original);
});
