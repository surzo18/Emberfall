import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, step } from '../src/course.js';
import { perfectWindow } from '../src/freestyle.js';
function setup(items = []) {
  const p = fresh(),
    log = [];
  Object.assign(p, { status: 'ride', items, speed: 26 });
  const advance = (keys = {}, frames = 1) => {
    for (let i = 0; i < frames; i++)
      step(p, { steer: 0, ...keys, jump: i === 0 && keys.jump, trick: i === 0 && keys.trick }, 1 / 120, (n) =>
        log.push(n),
      );
  };
  return { p, log, advance };
}
test('tap on the landing marker awards a clean spin once', () => {
  const { p, log, advance } = setup();
  advance({ jump: true }, 12);
  advance({ trick: 'left' }, 75);
  assert.ok(p.airLeft <= perfectWindow && p.airLeft > 0);
  assert.equal(p.score, 0);
  advance({ jump: true }, 30);
  assert.equal(p.score, 450);
  assert.equal(p.perfects, 1);
  assert.equal(p.landed, 1);
  assert.equal(log.filter((v) => v === 'jump').length, 1);
  assert.equal(p.hang, 0);
  assert.ok(p.energy > 53 && p.compress > 0);
});
test('early tap cannot be spammed for a perfect', () => {
  const { p, advance } = setup();
  advance({ jump: true }, 30);
  advance({ jump: true }, 60);
  advance({ jump: true }, 25);
  assert.equal(p.perfects, 0);
  assert.equal(p.score, 0);
});
test('ramp has enough time to combine a spin, flip and timed landing', () => {
  const { p, advance, log } = setup([{ kind: 'ramp', s: 3, x: 0, r: 2.85 }]);
  advance({}, 8);
  advance({ trick: 'right' }, 35);
  advance({ trick: 'front' }, 35);
  assert.deepEqual(p.combo, ['right']);
  assert.equal(p.trick, 'front');
  advance({}, 65);
  advance({ jump: true }, 35);
  assert.equal(p.comboBest, 2);
  assert.equal(p.perfects, 1);
  assert.equal(p.score, 1350);
  assert.deepEqual(log, ['ramp', 'spin', 'flip', 'land', 'perfect']);
});
test('failed second trick forfeits pending points and slows the ride', () => {
  const { p, advance, log } = setup();
  advance({ jump: true, trick: 'right' }, 40);
  advance({ trick: 'back' }, 70);
  assert.equal(p.score, 0);
  assert.equal(p.landed, 0);
  assert.equal(p.misses, 1);
  assert.ok(p.speed < 19 && log.includes('bail'));
});
test('collision mid-trick cancels its reward', () => {
  const { p, advance } = setup([{ kind: 'rock', s: 11, x: 0, r: 3 }]);
  advance({ jump: true, trick: 'left' }, 112);
  assert.ok(p.penalty > 0);
  assert.equal(p.score, 0);
});
test('a close pass grants one bonus, a collision grants none', () => {
  const { p, advance } = setup([{ kind: 'rock', s: 3, x: 3, r: 2.1 }]);
  advance({}, 60);
  assert.equal(p.closeCalls, 1);
  assert.equal(p.score, 100);
  assert.equal(p.penalty, 0);
});
test('braking bleeds speed and turning in the air has less grip', () => {
  const ground = setup(),
    air = setup();
  ground.advance({ steer: 1, brake: true }, 22);
  air.advance({ jump: true, steer: 1, brake: true }, 22);
  assert.ok(ground.p.speed < air.p.speed);
  assert.ok(ground.p.x > air.p.x);
  ground.advance({ steer: -1 });
  assert.ok(ground.p.vx > 0);
});
