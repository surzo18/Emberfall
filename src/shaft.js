import * as T from 'three';
import { center, elevation } from './course.js';
import { shaft, depth, shaftOffset } from './lines.js';
import { smooth } from './routes.js';
import { random } from './surfaces.js';

// The bypass ducks under the aerial course. Geological ribs, conduit,
// sleepers and lamps share two draw calls over the length of the pass.
export function createShaft(scene, M) {
  const root = new T.Group(),
    unit = new T.BoxGeometry(),
    tmp = new T.Object3D();
  scene.add(root);
  const dark = new T.MeshStandardMaterial({ roughness: 0.73, metalness: 0.31 }),
    bright = new T.MeshBasicMaterial();
  const rand = random(228);
  const place = (s, x, y) => new T.Vector3(center(s) + shaftOffset(s) + x, elevation(s) + depth(s) + y, -s);
  const lists = [[], []];
  function bar(a, b, w, h, c, lit = 0) {
    tmp.position.lerpVectors(a, b, 0.5);
    tmp.scale.set(w, h, a.distanceTo(b) + 0.03);
    tmp.up.set(0, 1, 0);
    if (a.x === b.x && a.z === b.z) tmp.up.set(0, 0, 1);
    tmp.lookAt(b);
    tmp.updateMatrix();
    lists[lit].push([tmp.matrix.clone(), new T.Color(c)]);
  }
  const s0 = 1040,
    s1 = 1360;
  for (let s = s0; s < s1; s += 4) {
    const inner = s >= 1072 && s < 1328;
    const vertical = (x, a, b, d, c, lit) => bar(place(s, x, a), place(s, x, b), d, d, c, lit);
    const scale = 0.5 + 0.5 * smooth((s - s0) / 20);
    const along = (x, y, w, h, c, lit) =>
      bar(
        place(s, x * scale, y),
        place(s + 4, x * (0.5 + 0.5 * smooth((s + 4 - s0) / 20)), y),
        w * scale,
        h,
        c,
        lit,
      );
    along(0, -0.24, 9.6, 0.48, 0x41323c);
    if (inner) {
      along(0, 8.5, 11, 1.3, 0x281e2e);
      bar(place(s, -5, 7.36), place(s, 5, 7.36), 0.37, 0.48, 0x673c32);
      if (!(s % 12)) bar(place(s, -1.7, 7), place(s, 1.7, 7), 0.12, 0.18, 0xffcb86, 1);
    }
    for (const z of [-1, 1]) {
      along(z * 3.86, 0.05, 0.11, 0.08, 0xff592d, 1);
      along(z * 1.82, 0.02, 0.14, 0.08, 0xb8a499);
      along(z * 4.74, 0.35, 0.3, 0.8, 0x3e3346);
      if (!inner) continue;
      along(z * 5.91, 3.8, 1.88 + rand() * 0.6, 8.9, rand() < 0.5 ? 0x483844 : 0x382f39);
      vertical(4.72 * z, 0, 6.45, 0.42, 0x6a4739);
      bar(place(s, z * 4.72, 5.6), place(s, z * 3, 7.54), 0.44, 0.39, 0x9b4832);
      along(z * 4.66, 4.35, 0.34, 0.34, 0x924329);
      vertical(4.44 * z, 1, 2.4, 0.15, 0xff5523, 1);
      for (let i = 0; i < 3; i++) {
        const d = s + i * 1.27;
        bar(place(d, z * 3.15, 0.079), place(d + 0.45, z * 3.55, 0.09), 0.13, 0.04, 0xffb051, 1);
      }
    }
  }
  for (const [i, list] of lists.entries()) {
    const batch = new T.InstancedMesh(unit, i ? bright : dark, list.length);
    list.forEach(([mat, c], j) => {
      batch.setMatrixAt(j, mat);
      batch.setColorAt(j, c);
    });
    root.add(batch);
  }
  const shutters = shaft.map(({ s, side }) => {
    const group = new T.Group();
    root.add(group);
    const steel = new T.MeshStandardMaterial({ color: 0x5d3033, metalness: 0.48, roughness: 0.6 });
    const red = new T.MeshBasicMaterial({ color: 0xff2e20 }),
      ice = new T.MeshBasicMaterial({ color: 0x69fff9 });
    function part(mat, x, y, w, h, d, angle = 0, z = 0) {
      const m = new T.Mesh(unit, mat);
      m.scale.set(w, h, d);
      m.position.set(x, y, z);
      m.rotation.z = angle;
      group.add(m);
    }
    part(steel, side * 2, 3.6, 5.5, 7.9, 0.78);
    part(red, -side * 0.71, 3.6, 0.16, 7.9, 0.08, 0, 0.47);
    for (const a of [-1, 1]) {
      part(red, side * 1.96, 2.95, 4.9, 0.29, 0.12, a * 0.76, 0.49);
      part(ice, -side * 2.39, 2.95 + a * 0.63, 1.86, 0.23, 0.09, side * a * 0.79, 0.42);
    }
    return { s, group, side };
  });
  // A pair of lit approach lines clearly marks the centre of the fork.
  const guide = new T.Group();
  scene.add(guide);
  const red = new T.MeshBasicMaterial({ color: 0xff3851 });
  for (const x of [-2.25, 2.25])
    for (let i = 0; i < 7; i++) {
      const s = s0 - i * 4;
      const m = new T.Mesh(unit, red);
      m.position.copy(place(s, x, 0.31));
      m.scale.set(0.16, 0.09, 3.2);
      m.rotation.x = -0.37;
      guide.add(m);
    }
  // The quake splits the sealed entrance before the decision line.
  const rubble = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), M.rock, 14);
  scene.add(rubble);
  rubble.frustumCulled = false;
  return (t, p) => {
    rubble.visible = p.s >= 830 && p.s < 1001;
    if (rubble.visible) {
      const u = smooth((p.s - 947) / 53);
      for (let i = 0; i < 14; i++) {
        const side = i % 2 ? -1 : 1;
        tmp.position.copy(place(s0 + 4, side * (0.4 + (i % 4) * 0.53 + u * 1.6), 0.5 + (i % 5) - 10 * u * u));
        tmp.rotation.set(i + u, i * 0.7, u * side * 1.7);
        tmp.scale.set(1.34, 1.52, 1.17);
        tmp.updateMatrix();
        rubble.setMatrixAt(i, tmp.matrix);
      }
      rubble.instanceMatrix.needsUpdate = true;
    }
    guide.visible = p.s > 920 && p.s < 1042;
    root.visible = p.secret || (p.s >= 970 && p.s < 1040);
    if (!root.visible) return;
    for (const { group, s, side } of shutters) {
      const d = s - p.s;
      group.visible = d >= -1.6 && d < 105;
      group.position.copy(place(s, 0, 5.8 * smooth((d - 16) / 55)));
      group.rotation.z = side * 0.09 * smooth((d - 10) / 40);
    }
  };
}
