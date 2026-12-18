import { test } from 'node:test';
import assert from 'node:assert/strict';
import { startRun, step, center } from '../src/course.js';
import { localCue, nearbyThreat } from '../src/guidance.js';
import { timeScale } from '../src/freestyle.js';
import { rank } from '../src/record.js';
import { plan } from './pilot.js';

function start(pattern = 0, workout = -1) {
  return { ...startRun(pattern, workout), status: 'ride' };
}
function tick(p, k = {}, ticks = 12, emit) {
  for (let j = 0; j < ticks && p.status === 'ride'; j++) {
    step(p, k, timeScale(p) / 120, emit);
    k.jump = false;
    k.trick = null;
  }
}
test('all four eruption layouts, six routes and both upper lines reach rescue', () => {
  for (let layout = 0; layout < 4; layout++)
    for (let route = 0; route < 6; route++)
      for (let line = 0; line < 2; line++) {
        const p = start(layout);
        let warned = 0,
          close = 0;
        while (p.status === 'ride' && p.elapsed < 115) {
          tick(p, plan(p, route, line), 12, (n) => {
            if (n === 'crack') warned++;
          });
          if (p.s - p.wave < 30 && p.s < 1920) close++;
        }
        assert.equal(p.status, 'win', [layout, route, line, p.cause].join('/'));
        assert.equal(warned, 3);
        assert.ok(close > 0);
        assert.equal(p.cleanShaft, route >= 4);
        assert.equal(p.lines, line ? 3 : 0);
        assert.equal(p.landed, line ? 0 : 1);
        assert.equal(p.ringCount, 5 * p.flights);
        if (!p.landed) assert.notEqual(rank(p), 'S');
      }
});
test('free riding carries heading across bends without pressure or course objects', () => {
  const p = start(0, 0);
  tick(p, { steer: 1, boost: true }, 90);
  const heading = p.turn,
    x = p.x + center(p.s);
  tick(p, {}, 12);
  assert.ok(heading > 0.4 && p.turn > 0.2);
  assert.ok(center(p.s) + p.x > x);
  while (p.status === 'ride' && p.elapsed < 90) tick(p);
  assert.equal(p.status, 'win');
  assert.equal(p.penalty, 0);
  assert.equal(p.cells + p.lines, 0);
  assert.equal(p.slides.length, 0);
  assert.equal(rank(p), null);
});
test('a controlled drift pays once, only on release', () => {
  const p = start(0, 0);
  p.speed = 34;
  tick(p, { brake: true, steer: 1 }, 55);
  assert.ok(p.drift > 0.8);
  assert.equal(p.drifts, 0);
  const speed = p.speed;
  tick(p, {}, 8);
  assert.equal(p.drifts, 1);
  assert.ok(p.speed > speed);
  assert.equal(p.score, 175);
});
test('slide strikes give a recovery window and the same layout can be practised', () => {
  for (const manual of [true, false]) {
    const p = start(1, 1);
    const a = p.slides[0];
    Object.assign(p, { s: a.s - 4.1, x: a.side * 18, speed: 30 });
    tick(p, {}, 36);
    assert.ok(a.struck);
    assert.equal(p.penalty, 3);
    assert.equal(p.spills, 1);
    assert.match(localCue(p, false), /ENTER/);
    tick(p, { jump: manual }, 55);
    assert.equal(p.recoveries, Number(manual));
    assert.equal(!p.spill, manual);
    tick(p, {}, 100);
    assert.equal(p.tumble, 0);
    assert.equal(p.status, 'ride');
    assert.equal(p.hang, 0);
    assert.equal(start(1, 1).slides[0].side, a.side);
  }
});
test('the geyser warning cannot steer a rider into the rock at the tunnel entrance', () => {
  const p = start(0, 4);
  Object.assign(p, { s: 780, x: 0, speed: 40 });
  tick(p, {}, 1);
  assert.equal(p.threat.kind, 'jet');
  assert.equal(nearbyThreat(p), '');
  while (p.s < 800) tick(p);
  assert.equal(p.penalty, 0);
  assert.match(nearbyThreat(p), /Gejzír vľavo/);
});
test('all training sections start clear and finish without ranking or the wave', () => {
  for (let i = 1; i <= 6; i++) {
    const p = start(0, i);
    assert.ok(p.slides.every((o) => o.s >= p.from && o.s < p.to));
    while (p.status === 'ride' && p.elapsed < 90) tick(p, plan(p, 0, 0));
    assert.equal(p.status, 'win', 'Lesson ' + i);
    assert.equal(rank(p), null);
    assert.ok(p.s - p.wave > 400);
  }
});
