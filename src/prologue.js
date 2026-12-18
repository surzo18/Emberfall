import { summit } from './highland.js';
import * as T from 'three';
import { createHelicopter } from './rescue.js';
import { center, elevation, floor } from './course.js';
import { smooth } from './routes.js';

// A broken line follows the actual terrain instead of hovering over the bank.
function impactZone(group, x) {
  const pos = [];
  function vertex(i, radius) {
    const a = (i * Math.PI) / 48;
    const s = -419 + 2.4 * Math.sin(a);
    const dx = x + radius * Math.cos(a);
    pos.push(center(s) + dx, floor(s, dx) + 0.19, -s);
  }
  for (let i = 0; i < 96; i++) {
    if (i % 6 === 5) continue;
    vertex(i, 5.2);
    vertex(i, 5.53);
    vertex(i + 1, 5.2);
    vertex(i + 1, 5.2);
    vertex(i, 5.53);
    vertex(i + 1, 5.53);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  const ring = new T.Mesh(geo, new T.MeshBasicMaterial({ color: 0xff7c1f, side: T.DoubleSide }));
  group.add(ring);
  return ring;
}

// Stage by distance so braking cannot advance the wreck through the rider.
// The blast, impact and obstacle tests are at 22, 145 and 221 metres.
export function createPrologue(scene, M) {
  const group = new T.Group();
  scene.add(group);
  const craft = createHelicopter(group, M.glow);
  const root = craft.root;
  const rotor = root.children.find((child) => child.isGroup && child.position.y > 2.5);
  const mast = rotor.position.clone();
  const zones = [impactZone(group, 8), impactZone(group, -8)];
  const point = new T.Object3D();
  const debris = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 86);
  debris.frustumCulled = false;
  const color = new T.Color();
  for (let i = 0; i < debris.count; i++)
    debris.setColorAt(i, color.setHex([0xffdb70, 0xff8821, 0xff500b, 0x331328][i % 4]));
  const smoke = new T.InstancedMesh(
    new T.DodecahedronGeometry(1),
    new T.MeshStandardMaterial({ roughness: 1, flatShading: true }),
    27,
  );
  smoke.frustumCulled = false;
  for (let i = 0; i < smoke.count; i++)
    smoke.setColorAt(i, color.setHex([0x2a2330, 0x40353a, 0x342939][i % 3]));
  const fire = new T.Sprite(
    new T.SpriteMaterial({
      map: M.glow,
      color: 0xff6314,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const bomb = new T.Mesh(new T.DodecahedronGeometry(1.34), M.lava);
  const flare = fire.clone();
  flare.scale.setScalar(10);
  group.add(debris, smoke, fire, bomb, flare);
  const start = summit + 30 + 54 * (22 / 56);
  const from = new T.Vector3(
    center(start) + 6 - 3 * smooth(22 / 26),
    elevation(start) + 12 + 6 * Math.sin((Math.PI * 22) / 56),
    -start,
  );
  const target = new T.Vector3();
  function trajectory(v, u) {
    v.lerpVectors(from, target, u);
    v.y += 81 * u * (1 - u);
    v.x += 13 * Math.sin(Math.PI * u);
  }
  return (t, p) => {
    const s = p.s - summit;
    group.visible = s < 278 && !p.free;
    if (!group.visible) return;
    const side = p.pattern & 1 ? -1 : 1;
    const u = Math.min(1, Math.max(0, (s - 22) / 123));
    const knocked = Number.isFinite(p.wreckHit) ? smooth((p.elapsed - p.wreckHit) / 0.28) : 0;
    const bank = floor(-419, side * 8);
    // The cockpit is ahead of the model centre. Centre the broken airframe
    // including the tail boom over its collision span.
    target.set(center(-419) + side * 8 - 2.27, bank + 1.04, 419);
    if (s < 22) {
      const a = summit + 30 + (54 * s) / 56;
      root.position.set(
        center(a) + 6 - 3 * smooth(s / 26),
        elevation(a) + 12 + 6 * Math.sin((s * Math.PI) / 56),
        -a,
      );
    } else {
      trajectory(root.position, u);
    }
    const bounce = Math.max(0, (s - 145) / 14);
    root.position.y +=
      (1 - u) * 0.42 * Math.cos(t * 2) +
      1.2 * Math.abs(Math.sin(bounce * 4)) * Math.exp(-2 * bounce) -
      knocked * 7;
    const tilt = smooth(u);
    root.scale.setScalar(1 - 0.25 * tilt);
    root.rotation.set(
      0.11 * (1 - tilt) + 0.4 * Math.sin(u * Math.PI * 2),
      -1.05 - 6.8 * tilt,
      0.06 * Math.cos(t) * (1 - u) - 1.46 * tilt,
      'YXZ',
    );
    // Free the damaged rotor at impact. Keep the hub transform local for
    // retries, including restarts made while it is still spinning away.
    rotor.visible = s < 72;
    rotor.position.copy(mast);
    rotor.position.y += u * 63;
    rotor.position.x -= u * 42;
    rotor.rotation.z = 6 * u;
    if (s < 145) craft.update(t);
    for (let i = 0; i < 2; i++) zones[i].visible = i === (p.pattern & 1) && s > 90 && s < 223 && !knocked;
    const distance = Math.max(0, 22 - s);
    bomb.visible = flare.visible = p.status !== 'ready' && s < 22;
    bomb.position.set(
      root.position.x - distance * 1.35,
      root.position.y + distance * 0.68,
      root.position.z - distance * 0.37,
    );
    flare.position.copy(bomb.position);
    bomb.rotation.set(t, t * 4, 0);
    fire.visible = debris.visible = smoke.visible = s >= 22;
    if (!fire.visible) return;
    const burst = Math.exp(-0.13 * (s - 22)) + (s >= 145 ? Math.exp(-0.12 * (s - 145)) : 0);
    fire.position.copy(root.position);
    fire.position.y += 1.1;
    fire.position.z += 1.7;
    fire.scale.setScalar(9 + burst * 23 + 1.8 * Math.sin(28 * t));
    for (let i = 0; i < smoke.count; i++) {
      const age = (i / smoke.count + t * 0.49) % 1;
      const trail = Math.max(0, u - Math.max(0, age * 0.45 - Math.max(0, s - 145) / 123));
      trajectory(point.position, trail);
      point.position.x += age * (5 + 2.6 * Math.cos(i * 13));
      point.position.y += 1.3 + age * (12 + Math.sin(i * 17) * 3);
      point.position.z += age * 2 * Math.sin(i * 5);
      point.rotation.set(t * 0.7 + i, i * 11, t * 0.5);
      point.scale.setScalar(
        (0.7 + age * 3.1) *
          (1 - smooth((age - 0.7) / 0.3)) *
          smooth((s - 22) / 8) *
          smooth((u - age * 0.35) / 0.1),
      );
      point.updateMatrix();
      smoke.setMatrixAt(i, point.matrix);
    }
    smoke.instanceMatrix.needsUpdate = true;
    for (let i = 0; i < debris.count; i++) {
      const age = (i * 0.417 + t * 0.91) % 1,
        r = age * (3 + burst * 9);
      point.position.copy(root.position);
      point.position.x += Math.cos(i * 17) * r;
      point.position.z += Math.sin(i * 17) * r + age * 5 * (1 - u);
      point.position.y += age * (10 + (i % 9) + burst * 12) - age * age * 10;
      const size = (1 - age) * (0.16 + 0.27 * burst);
      point.scale.set(size, size * 1.9, size);
      point.rotation.set(i + t * 2, t * 6, i);
      point.updateMatrix();
      debris.setMatrixAt(i, point.matrix);
    }
    debris.instanceMatrix.needsUpdate = true;
  };
}
