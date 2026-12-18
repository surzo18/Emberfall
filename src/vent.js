import * as T from 'three';
import { center, floor } from './course.js';
import { vent } from './highland.js';

export function createVent(scene, M) {
  const plume = new T.Group();
  scene.add(plume);
  const pos = [],
    indices = [];
  for (let i = 0; i <= 40; i++) {
    const x = i * 0.5 - 10,
      w = 0.75 + 0.31 * Math.sin(i * 3.1),
      a = vent + Math.cos(i * 1.1) * 0.43;
    for (const s of [a - w, a + w]) pos.push(center(s) + x, floor(s, x) + 0.16, -s);
    const j = i * 2;
    if (i) indices.push(j - 2, j, j + 1, j + 1, j - 1, j - 2);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  plume.add(new T.Mesh(geo, M.lava));
  const clouds = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: M.glow,
      color: 0xff9d42,
      transparent: true,
      opacity: 0.27,
      blending: T.AdditiveBlending,
      depthWrite: false,
    }),
    80,
  );
  clouds.frustumCulled = false;
  const guide = new T.InstancedMesh(
    new T.BoxGeometry(1.7, 0.17, 0.22),
    new T.MeshBasicMaterial({ color: 0xffda73 }),
    12,
  );
  const tmp = new T.Object3D();
  for (let i = 0; i < 12; i++) {
    const dir = i % 2 ? 1 : -1,
      x = (i < 6 ? -1 : 1) * 9.4 + dir * 0.72;
    tmp.position.set(center(vent) + x, floor(vent, x) + 1.4 + Math.floor((i % 6) / 2) * 0.94, -vent + 1);
    tmp.rotation.z = -dir * 0.54;
    tmp.updateMatrix();
    guide.setMatrixAt(i, tmp.matrix);
  }
  plume.add(guide, clouds);
  return (t, p, camera) => {
    const d = vent - p.s;
    plume.visible = !p.free && d < 190 && d > -85;
    if (!plume.visible) return;
    const force = 1 + 2 * T.MathUtils.smoothstep(-d, -18, 0);
    for (let i = 0; i < 80; i++) {
      const u = (i * 0.397 + t * 0.9) % 1,
        x = 9.6 * Math.sin(i * 9.42 + i * 0.08);
      tmp.position.set(center(vent) + x + 0.4 * u, floor(vent, x) + u * 2.7 * force, -vent);
      tmp.quaternion.copy(camera.quaternion);
      tmp.scale.set(2.2 * (1 - u), 5.2 * (1 - u) * force, 1);
      tmp.updateMatrix();
      clouds.setMatrixAt(i, tmp.matrix);
    }
    clouds.instanceMatrix.needsUpdate = true;
  };
}
