import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fresh, step } from '../src/course.js';
import { jumpAction } from '../src/guidance.js';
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
test('a single arrow takes off and lands a spin without another press', () => {
  const { p, log, advance } = setup();
  advance({ trick: 'left' }, 80);
  assert.ok(p.airLeft > 0 && !p.trick);
  assert.equal(p.score, 0);
  advance({}, 30);
  assert.equal(p.score, 300);
  assert.equal(p.landed, 1);
  assert.deepEqual(log, ['jump', 'spin', 'land', 'trick']);
  assert.ok(p.energy > 45 && p.compress > 0);
});
test('tapping again during an ordinary jump neither scores nor forces a second action', () => {
  const { p, advance, log } = setup();
  advance({ jump: true }, 30);
  advance({ jump: true }, 60);
  advance({ jump: true }, 25);
  assert.equal(p.score, 0);
  assert.deepEqual(log, ['jump', 'land']);
});
test('ramp has enough time to combine a spin, flip and automatic landing', () => {
  const { p, advance, log } = setup([{ kind: 'ramp', s: 3, x: 0, r: 2.85 }]);
  advance({}, 8);
  advance({ trick: 'right' }, 35);
  advance({ trick: 'front' }, 35);
  assert.deepEqual(p.combo, ['right']);
  assert.equal(p.trick, 'front');
  advance({}, 100);
  assert.equal(p.comboBest, 2);
  assert.equal(p.score, 1200);
  assert.deepEqual(log, ['ramp', 'spin', 'flip', 'land', 'trick']);
});
test('a second trick that will not fit is ignored without a camera twitch or loss of points', () => {
  const { p, advance, log } = setup();
  advance({ trick: 'right' }, 40);
  advance({ trick: 'back' }, 70);
  assert.equal(p.score, 300);
  assert.equal(p.landed, 1);
  assert.ok(p.speed > 19);
  assert.deepEqual(log, ['jump', 'spin', 'land', 'trick']);
});
test('every takeoff cue accepts a single press, including the first visible frame and low speed', () => {
  for (const speed of [10, 18, 30, 45, 57])
    for (const fraction of [1.039, 0.81, 0.45, 0.2, 0.004]) {
      const { p, advance, log } = setup([{ kind: 'river', s: 125, x: 0, r: 7.41 }]);
      Object.assign(p, { speed, s: 125 - speed * fraction, training: true });
      assert.equal(jumpAction(p), 'Preskoč lávu');
      advance({ jump: true, brake: true });
      assert.equal(jumpAction(p), '');
      advance({ brake: true }, 570);
      assert.equal(p.penalty, 0, [speed, fraction].join('/'));
      assert.equal(log.filter((v) => v === 'jump').length, 1);
      assert.ok(log.includes('clear') && log.includes('land'));
    }
});
test('outside the river, during a fall or in the air there is no misleading jump cue', () => {
  const { p } = setup([{ kind: 'river', s: 22, x: 0, r: 6 }]);
  for (const state of [
    { x: 13 },
    { spill: 1 },
    { rear: true },
    { hang: 1 },
    { jumpTarget: p.items[0] },
    { free: true },
  ])
    assert.equal(jumpAction({ ...p, ...state }), '');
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
test('a trick pressed during the takeoff cue runs once at the river and lands cleanly', () => {
  const { p, advance, log } = setup([{ kind: 'river', s: 26, x: 0, r: 6 }]);
  advance({ trick: 'back' });
  assert.ok(p.jumpTarget);
  assert.equal(jumpAction(p), '');
  advance({}, 180);
  assert.equal(p.penalty, 0);
  assert.equal(p.landed, 1);
  assert.equal(p.savedMove, null);
  assert.equal(log.filter((v) => v === 'flip').length, 1);
});
