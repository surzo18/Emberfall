import * as T from 'three';
import { createDeck } from './deck.js';
import { createRider } from './rider.js';
import { createTrails } from './trails.js';
import { createAthlete } from './athlete.js';
import { rotation, showAthlete } from './freestyle.js';
import { center, floor, elevation } from './course.js';

export function createMotion(scene, camera, glow) {
  const hands = new T.Group();
  camera.add(hands);
  const rider = createRider(hands);
  const athlete = createAthlete();
  const pivot = new T.Group(),
    body = new T.Group();
  scene.add(pivot);
  pivot.add(body);
  body.add(athlete.root);
  // Project a soft contact shadow onto the actual road profile below the board.
  const shade = new T.Mesh(
    new T.PlaneGeometry(1, 1, 6, 8),
    new T.MeshBasicMaterial({
      map: glow,
      transparent: true,
      color: 0x100916,
      depthWrite: false,
      side: T.DoubleSide,
    }),
  );
  shade.frustumCulled = false;
  scene.add(shade);
  const target = new T.Vector3(),
    arm = new T.Vector3();
  const trails = createTrails(scene, camera);
  const deck = createDeck();
  // The short focal distance keeps view-model geometry clear of rocks on the course.
  const rig = new T.Group();
  rig.scale.setScalar(0.32);
  camera.add(rig);
  rig.add(deck.root);
  const forward = new T.Quaternion(),
    tilt = new T.Euler();
  return function motion(t, p, look) {
    const { s, x, air, speed, lean, shake, boost, hit, tuck, brake, compress, glance, bail } = p;
    const intro = p.status === 'ready';
    const power = p.stable ? 0.32 : 1;
    const yaw = -Math.atan((center(s + 24) - center(s)) / 24);
    const incline = Math.atan((elevation(s + 22) - elevation(s)) / 22);
    const speedRatio = Math.min(1, Math.max(0, (speed - 13) / 32));
    const { spin, flip } = rotation(p);
    const torque = Math.sin(spin),
      arc = Math.sin(flip);
    const rocking = Math.sin(s * 0.64) * 0.009 + Math.sin(s * 1.35) * 0.005;
    const vibration = power * shake * 0.052;
    const glancePitch = Math.min(1.18, glance * 1.17 - look.y);
    const dip = Math.min(0.19, air * 0.044) + 0.045 * brake + compress * 0.078;
    camera.position.set(
      center(s) + x + 0.18 * lean + vibration * Math.sin(t * 84),
      floor(s, x) +
        1.71 +
        air -
        0.21 * brake -
        0.19 * compress -
        0.14 * tuck +
        power * (Math.sin(t * 3) * 0.024 + rocking * (1 - tuck)) +
        vibration * Math.sin(t * 68),
      -s,
    );
    const pitch = intro
      ? -0.197
      : incline - 0.068 + 0.17 * power * (incline + p.tilt) - power * dip - glancePitch;
    const roll =
      power *
        (-0.112 * lean +
          0.018 * Math.sin(0.28 * s) * speedRatio +
          0.12 * torque +
          0.057 * arc +
          0.13 * bail * Math.sin(10 * bail)) +
      vibration * Math.cos(36 * t);
    camera.rotation.set(
      pitch + vibration * Math.sin(95 * t) * 0.28,
      yaw + (intro ? 0.07 * Math.sin(t * 0.12) : -0.096 * lean - 0.006 * p.vx) + look.x,
      roll,
      'YXZ',
    );
    if (p.trick && p.cameraMode === 'eyes') {
      // Turns rotate about the slope normal, somersaults about the shoulder axis.
      forward.setFromEuler(tilt.set(-pitch, 0, 0, 'YXZ'));
      camera.quaternion.multiply(forward);
      forward.setFromEuler(tilt.set(pitch + flip, spin, 0, 'YXZ'));
      camera.quaternion.multiply(forward);
    }
    camera.fov =
      (intro ? 68 : 72) +
      power * (speedRatio * 5 + 5 * boost + 1.6 * tuck) +
      Math.max(0, 1.2 - camera.aspect) * 12;
    const external = showAthlete(p);
    const rear = p.cause === 'wave' || (p.rear && !external && !p.trick);
    pivot.visible = external && !rear;
    shade.visible =
      pivot.visible &&
      !p.items.some(
        (o) => (o.kind === 'river' || (o.kind === 'break' && x * o.x > 0.5)) && s >= o.s && s < o.s + o.r,
      );
    hands.visible = rig.visible = !external && !rear;
    if (rear) {
      // Look along the actual bend toward the flow.
      const back = Math.min(42, Math.max(6, s - p.wave));
      if (p.cause === 'wave') {
        camera.position.set(center(s + 12), elevation(s) + 2.4, -s - 12);
      } else camera.position.y += 0.6;
      camera.lookAt(center(s - back), elevation(s - back) + 3.2, -s + back);
      camera.fov = 70;
    } else if (external) {
      const height = 0.88 - 0.16 * tuck;
      pivot.position.set(center(s) + x, floor(s, x) + height + air + 0.085, -s);
      pivot.rotation.set(incline, yaw - 0.024 * p.vx, -lean * 0.13, 'YXZ');
      // Keep the centre of mass on a ballistic trajectory as the board flips overhead.
      body.rotation.set(flip, spin, -0.12 * torque + 0.08 * arc, 'YXZ');
      athlete.root.position.y = -height;
      athlete.update(t, p);
      if (shade.visible) {
        const { uv, position } = shade.geometry.attributes;
        const cs = Math.cos(spin),
          sn = Math.sin(spin);
        for (let i = 0; i < position.count; i++) {
          const a = (uv.getX(i) - 0.5) * (2.2 + air * 0.52),
            b = (uv.getY(i) - 0.5) * (4.1 + air * 0.34);
          const lateral = x + a * cs + b * sn,
            distance = s - b * cs + a * sn;
          position.setXYZ(i, center(distance) + lateral, floor(distance, lateral) + 0.05, -distance);
        }
        position.needsUpdate = true;
        shade.material.opacity = 0.93 - 0.125 * air;
      }
      const hand = 1 - 2 * T.MathUtils.smoothstep(x, 3.8, 7.2);
      const scale = Math.max(1, 0.86 / camera.aspect);
      const side = hand * (1.35 + 0.68 * Math.sin(flip / 2) ** 2);
      arm
        .set(side, 0.41 + 0.16 * tuck, Math.sqrt(15 - side * side))
        .multiplyScalar(scale)
        .applyEuler(tilt.set(incline, yaw, 0, 'YXZ'));
      camera.position.copy(pivot.position).add(arm);
      target.copy(pivot.position);
      target.y -= 0.21 * scale;
      camera.lookAt(target);
      camera.fov = 54 + 2 * boost;
    }
    camera.updateProjectionMatrix();
    const viewAngle =
      (intro ? 0.23 : 0.26) + glancePitch + 0.08 * tuck + 0.045 * brake + 0.027 * compress + 0.036 * arc;
    rig.rotation.set(viewAngle, -look.x - 0.21 * lean + 0.17 * torque, -lean * 0.084 + torque * 0.11, 'YXZ');
    const eyeHeight = 1.41 - 0.16 * tuck - 0.086 * brake - 0.08 * compress;
    const inspect = T.MathUtils.smoothstep(glancePitch, 0.12, 1.12);
    const twist = inspect * -1.6;
    // Face across the deck when leaning over the bindings. Keep the hip ends
    // outside the near view even at the bottom of a compressed landing.
    deck.root.position.set(
      0.044 - 0.09 * lean + 0.045 * torque,
      -eyeHeight,
      -0.275 + 0.44 * inspect + 0.135 * tuck,
    );
    deck.root.rotation.set(
      0.03 + 0.1 * tuck * Math.sign(p.vy) * Math.min(1, Math.abs(p.vy) / 9) + 0.11 * arc,
      -0.082 - twist - 0.016 * p.vx + 0.27 * torque,
      -0.17 * lean + 0.135 * torque,
      'YXZ',
    );
    deck.update(t, p);
    rider(t, {
      lean,
      speed,
      air,
      boost,
      hit,
      brake,
      compress,
      glance,
      torque,
      arc,
      aspect: camera.aspect,
      fov: camera.fov,
    });
    trails(t, p);
  };
}
