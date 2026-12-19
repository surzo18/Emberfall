import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as T from 'three';
import { createMotion } from '../src/motion.js';
import { fresh, step, center, floor } from '../src/course.js';
import { moves } from '../src/freestyle.js';

const look = { x: 0, y: 0 };
function rig() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1.6, 0.045, 1600);
  scene.add(camera);
  const motion = createMotion(scene, camera);
  const p = { ...fresh(), status: 'ride', cameraMode: 'eyes', items: [], speed: 26 };
  return { camera, p, motion };
}
test('the eye camera rotates a full turn around the correct axis with no cuts in all four moves', () => {
  const { camera, p, motion } = rig();
  for (const [trick, m] of Object.entries(moves)) {
    Object.assign(p, { trick, hang: 1, air: 1.55, tuck: 1 });
    let travel = 0,
      previous;
    const base = new T.Quaternion(),
      offset = new T.Quaternion();
    for (let i = 0; i <= 120; i++) {
      p.spinTime = (m.duration * i) / 120;
      p.airLeft = 1 - p.spinTime;
      motion(0.1, p, look);
      if (!i) base.copy(camera.quaternion);
      if (previous) {
        const delta = previous.angleTo(camera.quaternion);
        assert.ok(delta < 0.113, 'unexpected angular jump');
        travel += delta;
      }
      previous = camera.quaternion.clone();
      assert.ok(camera.children.length >= 2 && camera.children.every((c) => c.visible));
      assert.ok(Math.abs(camera.position.z) < 0.6);
      if (i === 60) {
        offset.copy(base).invert().multiply(camera.quaternion);
        assert.ok(m.pitch ? Math.abs(offset.x) > 0.999 : Math.abs(offset.y) > 0.92);
      }
    }
    assert.ok(travel >= 2 * Math.PI - 0.001 && travel < 6.45);
    assert.ok(base.angleTo(camera.quaternion) < 1e-6);
  }
});
test('late tricks and chained ramp tricks keep a continuous position and orientation through landing', () => {
  for (const late of [false, true]) {
    const { p, motion, camera } = rig();
    if (!late) p.items = [{ kind: 'ramp', s: 3, x: 0, r: 2.85 }];
    let previous;
    for (let i = 0; i < 196; i++) {
      step(
        p,
        {
          jump: late && i === 0,
          trick: late ? (i === 70 ? 'back' : null) : i === 4 ? 'front' : i === 30 ? 'right' : null,
        },
        1 / 120,
      );
      motion(p.elapsed, p, look);
      assert.ok(Math.abs(camera.position.x - center(p.s)) < 0.75);
      assert.ok(camera.position.y > floor(p.s, p.x) + p.air + 0.3);
      if (previous) assert.ok(previous.angleTo(camera.quaternion) < 0.24);
      previous = camera.quaternion.clone();
    }
    assert.equal(p.trick, null);
    assert.equal(p.penalty, 0);
    assert.equal(p.landed, late ? 0 : 2);
  }
});
