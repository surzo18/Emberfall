import { ashCoat } from './ashcoat.js';
import { depth, shaftOffset } from './lines.js';
import { width } from './highland.js';
import { mineOffset, inside, arch } from './routes.js';
import * as T from 'three';
import { createDeck } from './deck.js';
import { createRider } from './rider.js';
import { createTrails } from './trails.js';
import { rotation } from './freestyle.js';
import { center, floor, elevation } from './course.js';

export function createMotion(scene, camera) {
  const hands = new T.Group();
  camera.add(hands);
  const rider = createRider(hands);
  const trails = createTrails(scene, camera);
  const deck = createDeck();
  // The short focal distance keeps view-model geometry clear of rocks on the course.
  const rig = new T.Group();
  rig.scale.setScalar(0.32);
  camera.add(rig);
  rig.add(deck.root);
  const deposit = { value: 0 };
  ashCoat(hands, deposit, 1);
  ashCoat(rig, deposit, 1000);
  const contact = new T.Matrix4();
  const accents = new Map();
  for (const root of [hands, rig])
    root.traverse((mesh) => {
      const a = mesh.geometry?.attributes.color;
      if (a && !accents.has(a)) accents.set(a, a.array.slice());
    });
  let activeKit = 0;
  function paintKit(kit) {
    if (kit === activeKit) return;
    activeKit = kit;
    const c = new T.Color(kit === 1 ? 0x19faff : kit === 3 ? 0xffd350 : 0xc579ff);
    for (const [a, base] of accents) {
      a.array.set(base);
      if (kit)
        for (let j = 0; j < base.length; j += 3) {
          const r = base[j];
          if (r > 0.09 && r > 1.6 * base[j + 1] && r > 2.2 * base[j + 2])
            a.setXYZ(j / 3, r * c.r, r * c.g, r * c.b);
        }
      a.needsUpdate = true;
    }
  }
  const neck = new T.Vector3();
  return function motion(t, p, look) {
    const { s, x, air, speed, lean, shake, boost, hit, tuck, brake, compress, glance } = p;
    paintKit(p.kit || 0);
    const { grab = 0, wall = 0, rail = 0 } = p;
    deposit.value = T.MathUtils.smoothstep(p.elapsed, 0, 66);
    const intro = p.status === 'ready';
    const power = p.stable ? 0.32 : 1;
    const ahead = p.secret
      ? shaftOffset(s + 24) * Math.min(1, (1360 - s) / 24)
      : p.rift && !p.gliding && !p.secret
        ? mineOffset(p.rift, s + 24)
        : 0;
    const open = T.MathUtils.smoothstep(width(s), 9.5, 27.5) * (s < 0 ? 1 : 0.24);
    const yaw =
      -Math.atan((center(s + 24) + ahead - center(s) - p.offset) / 24) * (1 - open) - open * p.turn * 0.78;
    const bank = (floor(s, x + 1) - floor(s, x - 1)) * 0.5;
    const curve = p.gliding ? (arch(p.rift, s + 22) - arch(p.rift, s)) * p.wings : 0;
    const lookSlope = (floor(s + 16, x + Math.min(7, Math.max(-7, p.vx * 0.34))) - floor(s, x)) / 16;
    const incline = Math.atan(
      ((elevation(s + 22) - elevation(s) + curve + (p.secret ? depth(s + 22) - depth(s) : 0)) / 22) *
        (1 - open) +
        open * lookSlope,
    );
    const speedRatio = Math.min(1, Math.max(0, (speed - 13) / 32));
    const { spin, flip } = rotation(p);
    const torque = Math.sin(spin),
      arc = Math.sin(flip);
    const inverted = (1 - Math.cos(flip)) * 0.5;
    const winding = (1 - Math.cos(spin)) * 0.5;
    const spinPose = Math.sign(spin) * winding;
    const flipPose = Math.sign(flip) * inverted;
    const turning = winding + inverted;
    const rocking = Math.sin(s * 0.64) * 0.009 + Math.sin(s * 1.35) * 0.005;
    const vibration = power * shake * 0.052 * (1 - turning);
    const glancePitch = Math.min(1.18, glance * 1.17 - look.y);
    const dip =
      Math.max(0, Math.min(0.19, air * 0.044)) * (1 - p.wings) +
      p.wings * (-0.034 + p.dive * 0.16) +
      0.045 * brake +
      compress * 0.048;
    camera.position.set(
      center(s) + p.offset + x + 0.18 * lean + vibration * Math.sin(t * 84),
      floor(s, x) +
        1.71 +
        (p.rideLift || 0) +
        air -
        0.21 * brake -
        0.21 * p.crouch -
        0.14 * compress -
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
        (-(0.112 + 0.095 * p.slip + 0.235 * p.wings) * lean -
          0.19 * p.balance * Math.sign(x) +
          0.044 * p.balance * Math.sin(t * 21) +
          0.018 * Math.sin(0.28 * s) * speedRatio +
          0.043 * torque +
          0.31 * wall +
          0.035 * rail * Math.sin(t * 7) +
          0.018 * arc) +
      vibration * Math.cos(36 * t);
    // Compose world heading, local slope, body rotation and gaze in that order.
    // Quaternion composition keeps the helmet continuous through the zenith.
    const heading =
      yaw +
      (intro
        ? 0.07 * Math.sin(t * 0.12)
        : (-0.096 * lean - 0.006 * p.vx) * (1 - 0.66 * open) * (1 - 0.46 * p.wings));
    // A yaw turn is about the rider's vertical axis. Applying the slope
    // pitch before yaw would tip the horizon sideways at each quarter turn.
    camera.rotation.set(0, heading, 0, 'YXZ');
    if (spin || flip) {
      // The rider's eyes follow an arc about the tucked shoulders.
      neck
        .set(0.16 * torque, -0.91 * inverted - 0.1 * winding, 0.455 * arc + 0.14 * winding)
        .applyQuaternion(camera.quaternion);
      camera.position.add(neck);
      camera.rotateY(spin);
      camera.rotateX(flip);
    }
    camera.rotateY(look.x);
    // Look up the slope when facing uphill. The camera remains at the
    // rider's eyes for the entire rotation, with no switch at inversion.
    camera.rotateX(pitch - 2 * incline * winding + vibration * Math.sin(95 * t) * 0.28);
    camera.rotateZ(roll + power * (0.23 * open * bank - 0.13 * p.drift * lean));
    if (p.tumble) {
      camera.position.y -= 1.1 * p.tumble;
      camera.rotateZ(-power * p.spillSide * p.tumble * (0.89 + 0.13 * Math.sin(13 * p.spill)));
      camera.rotateX(-0.14 * p.tumble);
    }
    if (p.fall) {
      const seconds = p.fall;
      const side = Math.sign(p.x) || 1;
      const drop = 4.9 * seconds ** 2;
      if (p.cause === 'drop' || (p.gliding && p.cause === 'spire')) {
        camera.position.y -= drop;
        camera.rotateX(-power * seconds * 0.76);
      } else if (p.cause === 'edge') {
        camera.position.y -= Math.min(1.05, drop);
        camera.position.x += side * seconds * 0.79;
      }
      camera.rotateZ(-side * power * Math.min(1, seconds * 1.72) * 0.89);
    }
    camera.fov =
      (intro ? 68 : 72) +
      power * (speedRatio * 5 + 6 * p.flowPower + 7 * p.wings + 5 * boost + 1.6 * tuck) +
      Math.max(0, 1.2 - camera.aspect) * 12;
    const rear = p.cause === 'wave' || (p.rear && !p.hang);
    hands.visible = !rear;
    rig.visible = !rear && p.wings < 0.95;
    if (rear) {
      // Look along the actual bend toward the flow.
      const back = Math.min(42, Math.max(6, s - p.wave));
      if (p.cause === 'wave') {
        camera.position.set(center(s + 12), elevation(s) + 2.4, -s - 12);
      } else camera.position.y += 0.6;
      const cut = inside(s - back);
      camera.lookAt(
        center(s - back) +
          (p.secret ? shaftOffset(s - back) : cut && !p.gliding ? mineOffset(cut, s - back) : 0),
        elevation(s - back) + 3.2 + (p.secret ? depth(s - back) : 0),
        -s + back,
      );
      camera.fov = 70;
    }
    // Lift the view towards the rescue pad once the last hazard is behind.
    if (!rear && !p.hang && s > p.level.length - 24) {
      const u = T.MathUtils.smoothstep(s, p.level.length - 24, p.level.length);
      const lift = Math.min(5, p.rescueTime || 0);
      camera.rotateX(u * (0.23 - incline + 0.025 * lift));
      camera.rotateY(u * (0.24 + Math.atan((x - 3 - 0.9 * lift ** 2) / (14 + 0.83 * lift ** 2)) - yaw));
    }
    camera.updateProjectionMatrix();
    const viewAngle =
      (intro ? 0.23 : 0.26) +
      glancePitch +
      0.08 * tuck +
      0.045 * brake +
      0.027 * compress +
      0.072 * arc +
      0.222 * inverted +
      0.236 * winding +
      0.052 * rail;
    rig.rotation.set(
      T.MathUtils.lerp(viewAngle, 1.02, grab),
      -look.x - 0.21 * lean - 0.17 * torque,
      -lean * 0.084 + torque * 0.2 + 0.095 * spinPose,
      'YXZ',
    );
    const eyeHeight = 1.41 + p.wings * 1.6 - 0.16 * tuck - 0.086 * brake - 0.08 * compress;
    const inspect = T.MathUtils.smoothstep(glancePitch, 0.12, 1.12);
    const twist = inspect * -1.6;
    // Face across the deck when leaning over the bindings. Keep the hip ends
    // outside the near view even at the bottom of a compressed landing.
    deck.root.position.set(
      0.044 - 0.173 * inspect - 0.09 * lean + 0.045 * torque,
      -eyeHeight + 0.052 * turning,
      -0.275 + 0.214 * inspect + 0.135 * tuck - 0.025 * inverted,
    );
    deck.root.rotation.set(
      0.03 + 0.1 * tuck * Math.sign(p.vy) * Math.min(1, Math.abs(p.vy) / 9) + 0.16 * arc - 0.115 * flipPose,
      -0.42 * p.drift * lean -
        0.082 -
        twist -
        (0.016 + 0.02 * p.slip) * p.vx -
        0.43 * torque -
        0.63 * spinPose +
        0.62 * flipPose,
      0.44 * wall - (0.17 + 0.28 * p.slip) * lean + 0.135 * torque,
      'YXZ',
    );
    if (grab > 0) {
      // Draw the heel under the shoulders. Wrist and toe edge share this
      // animated transform, even during a yawing or inverted grab.
      const ease = (a, b) => T.MathUtils.lerp(a, b, grab);
      const root = deck.root;
      root.position.set(
        ease(root.position.x, -0.075),
        ease(root.position.y, -1.13),
        ease(root.position.z, -0.124),
      );
      root.rotation.set(
        ease(root.rotation.x, -0.095),
        ease(root.rotation.y, 1.28),
        ease(root.rotation.z, 0.13),
        'YXZ',
      );
      root.updateMatrix();
      rig.updateMatrix();
      contact.multiplyMatrices(rig.matrix, root.matrix);
    }
    deck.update(t, p);
    rider(t, {
      grab,
      wall,
      rail,
      contact,
      tumble: p.tumble,
      lean,
      speed,
      air,
      boost,
      hit,
      brake,
      compress,
      glance,
      spinPose,
      flipPose,
      torque,
      arc,
      inverted,
      winding,
      wings: p.wings,
      dive: p.dive,
      aspect: camera.aspect,
      fov: camera.fov,
    });
    trails(t, p);
  };
}
