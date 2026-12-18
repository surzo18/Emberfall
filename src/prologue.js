import { summit } from './highland.js';
import * as T from 'three';
import { createHelicopter } from './rescue.js';
import { center, elevation } from './course.js';
import { smooth } from './routes.js';

// Stage the impact by distance so even a rider using turbo sees it ahead.
export function createPrologue(scene, M) {
  const group = new T.Group();
  scene.add(group);
  const craft = createHelicopter(group, M.glow);
  const debris = new T.InstancedMesh(
    new T.IcosahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xff9d24 }),
    72,
  );
  debris.frustumCulled = false;
  const point = new T.Object3D();
  const fire = new T.Sprite(
    new T.SpriteMaterial({
      map: M.glow,
      color: 0xff6314,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
  );
  const bomb = new T.Mesh(
    new T.DodecahedronGeometry(1.2),
    new T.MeshStandardMaterial({ color: 0x341e25, emissive: 0x9f2400, flatShading: true }),
  );
  group.add(debris, fire, bomb);
  return (t, p) => {
    const s = p.s - summit;
    group.visible = s < 250 && !p.free;
    if (!group.visible) return;
    const u = Math.min(1, s / 56),
      hit = smooth((s - 22) / 34);
    const x = 6 - 3 * smooth(s / 26) + 24 * hit,
      a = summit + 30 + 54 * u;
    craft.root.position.set(
      center(a) + x,
      elevation(a) + 12 + 6 * Math.sin(u * Math.PI) - 10 * hit + 0.42 * Math.cos(t * 2),
      -a,
    );
    craft.root.rotation.set(0.11 - 0.46 * hit, -1.05 - 5.7 * hit, 0.06 * Math.cos(t) - 1.9 * hit, 'YXZ');
    craft.update(t);
    const distance = Math.max(0, 22 - s);
    bomb.visible = p.status !== 'ready' && s < 22;
    bomb.position
      .copy(craft.root.position)
      .add(new T.Vector3(-distance * 1.35, distance * 0.68, -distance * 0.37));
    bomb.rotation.set(t, t * 4, 0);
    fire.visible = debris.visible = s >= 22;
    if (!fire.visible) return;
    const burst = Math.exp(-0.13 * (s - 22)) + smooth((s - 46) / 11);
    fire.position.copy(craft.root.position);
    fire.scale.setScalar(7 + burst * 23 + 2 * Math.sin(28 * t));
    for (let i = 0; i < debris.count; i++) {
      const age = (i * 0.417 + t * 0.91) % 1,
        r = age * (3 + burst * 6);
      point.position.copy(craft.root.position);
      point.position.x += Math.cos(i * 17) * r;
      point.position.z += Math.sin(i * 17) * r + age * 7;
      point.position.y += age * (12 + (i % 9)) - age * age * 10;
      point.scale.setScalar((1 - age) * (0.16 + 0.27 * burst));
      point.updateMatrix();
      debris.setMatrixAt(i, point.matrix);
    }
    debris.instanceMatrix.needsUpdate = true;
  };
}
