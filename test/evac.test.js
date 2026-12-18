import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, caldera, step, sectionAt } from '../src/course.js';
import { timeScale } from '../src/freestyle.js';
import { rank, gearLevel, capture, validRecord, replay } from '../src/record.js';
import { pilot, freeride } from './pilot.js';

test('five distinct environments lead to a 400 m flight and a clear rescue approach', () => {
  assert.deepEqual([0, 480, 800, 1360, 1920].map(sectionAt), caldera.sections);
  const flight = caldera.rifts.at(-1);
  assert.equal(flight.end - flight.start, 400);
  assert.ok(
    fresh()
      .items.filter((o) => o.kind !== 'end')
      .every((o) => o.s < caldera.length - 60),
  );
});
for (const side of [-1, 1])
  test('all three side gates are reachable outside the lava on side ' + side, () => {
    for (const variant of [0, 1]) {
      const p = { ...fresh(caldera, variant), status: 'ride' };
      const flags = [];
      while (p.status === 'ride' && p.s < 715) {
        const k = freeride(p, side);
        for (let i = 0; i < 12; i++) {
          step(p, k, timeScale(p) / 120, (event, o) => {
            if (event === 'flag') flags.push(o.x);
          });
          k.jump = false;
        }
      }
      assert.equal(p.status, 'ride');
      assert.deepEqual(flags, [17 * side, 21 * side, 16 * side]);
      assert.equal(p.flags, 3);
      assert.equal(p.penalty, 0);
      assert.equal(p.ruptures, 2);
    }
  });
test('successful grades reward pace, style and clean riding, and losing earns nothing', () => {
  const p = { status: 'win', elapsed: 69, precision: 6, penalty: 0, score: 6000 };
  assert.equal(rank(p), 'S');
  assert.equal(rank({ ...p, penalty: 1 }), 'A');
  assert.equal(rank({ ...p, score: 2999 }), 'B');
  assert.equal(rank({ ...p, elapsed: 84 }), 'C');
  assert.equal(rank({ ...p, elapsed: 96 }), 'D');
  assert.equal(rank({ ...p, status: 'lose' }), null);
  assert.deepEqual(['S', 'A', 'B', 'C', 'D', null].map(gearLevel), [2, 2, 1, 1, 1, 0]);
});
test('replay stores bridge offset, interpolates pace by distance and vanishes after finish', () => {
  const p = fresh(),
    path = [];
  capture(path, p);
  Object.assign(p, { elapsed: 1, s: 40, x: 1, offset: 12 });
  capture(path, p);
  p.elapsed += 0.01;
  capture(path, p);
  assert.equal(path.length, 2);
  const { gap, pose } = replay(path, { s: 15, elapsed: 0.5 });
  assert.equal(pose.s, 20);
  assert.equal(pose.x, 6.5);
  assert.equal(gap, 0.125);
  assert.equal(replay(path, { s: 20, elapsed: 1.2 }).pose, null);
  assert.equal(validRecord({ time: 1, path }, 40), true);
  assert.equal(validRecord({ time: 1, path }, 2600), false);
  assert.equal(validRecord({ time: 1, path: [path[0], ...path] }, 40), false);
  assert.equal(validRecord({ time: 1, path: [path[0], null, path[1]] }, 40), false);
  assert.equal(validRecord(null, 40), false);
});

test('a clean S run is attainable and survives a full ghost round trip', () => {
  const p = { ...fresh(), status: 'ride' },
    path = [];
  capture(path, p);
  while (p.status === 'ride') {
    const k = pilot(p, false);
    // Cut left before the tunnel, then clear the two forest rockfalls on the right.
    if (p.s > 740 && p.s < 811) k.steer = Math.sign(-5 - p.x - 0.2 * p.vx);
    if (p.s > 1440 && p.s < 1507) k.steer = Math.sign(6 - p.x - 0.21 * p.vx);
    if (p.s > 1637 && p.s < 1672) k.steer = Math.sign(5 - p.x - 0.2 * p.vx);
    for (let i = 0; i < 12 && p.status === 'ride'; i++) {
      step(p, k, timeScale(p) / 120);
      capture(path, p);
      k.jump = false;
    }
  }
  assert.equal(p.ringCount, 15);
  assert.equal(p.penalty, 0);
  assert.equal(rank(p), 'S');
  const saved = JSON.parse(JSON.stringify({ time: p.elapsed - p.precision, path }));
  assert.ok(validRecord(saved, p.level.length));
  assert.ok(Math.abs(replay(saved.path, p).gap) < 0.001);
});
