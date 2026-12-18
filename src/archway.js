import * as T from 'three';
import { random } from './surfaces.js';
import { eyeRadius, eyeOuter } from './routes.js';

// A hollow basalt throat with cooling facets and luminous cracks.
// Cross sections share the same vertices so the inner wall never leaks.
export function archway(M, id) {
  const group = new T.Group();
  const rand = random(625 + id),
    n = 38;
  const rings = [
    [eyeRadius + 0.6, 3],
    [eyeRadius, 0],
    [eyeRadius + 0.5, -5],
    [eyeOuter, -6],
    [eyeOuter, 0.6],
    [eyeOuter - 0.75, 3.8],
    [eyeRadius + 2, 4.2],
  ];
  const pos = [],
    tint = [],
    uv = [],
    tri = [];
  for (let i = 0; i < n; i++) {
    const a = (i * Math.PI * 2) / n;
    const rough = rand() - 0.5;
    rings.forEach(([r, z], j) => {
      const radius = r + rough * (j < 3 ? 0.84 : 2.35);
      const depth = z + rough * 2 + rand() * 0.65;
      pos.push(Math.cos(a) * radius, Math.sin(a) * radius, depth);
      const shade = 0.05 + rand() * 0.076;
      tint.push(shade * 1.35, shade, shade * 1.28);
      uv.push(i * 0.51, j * 0.67);
      const m = rings.length,
        v = i * m + j,
        w = i * m + ((j + 1) % m);
      tri.push(v, w, (v + m) % (m * n), w, (w + m) % (m * n), (v + m) % (m * n));
    });
  }
  const geo = new T.BufferGeometry();
  for (const [key, arr, size] of [
    ['position', pos, 3],
    ['color', tint, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(arr, size));
  geo.setIndex(tri);
  geo.computeVertexNormals();
  const rock = M.rock.clone();
  rock.side = T.DoubleSide;
  group.add(new T.Mesh(geo, rock));
  const pillar = new T.CylinderGeometry(11, 18, 240, 10, 5);
  const points = pillar.attributes.position;
  const colors = [];
  for (let i = 0; i < points.count; i++) {
    const x = points.getX(i);
    const y = points.getY(i);
    points.setXYZ(i, x, y > 119 ? y + 0.031 * x * x : y, points.getZ(i) * 0.56);
    colors.push(0.114, 0.08, 0.102);
  }
  pillar.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const base = new T.Mesh(pillar, rock);
  base.position.y = -130;
  group.add(base);
  for (let i = 0; i < 15; i++) {
    const angle = (i * 2 * Math.PI) / 15;
    const top = new T.Vector3().fromArray(pos, Math.floor((i * n) / 15) * rings.length * 3 + 18);
    const seam = new T.Mesh(new T.TorusGeometry(11.9 + rand(), 0.14 + rand() * 0.25, 5, 8, 0.28), M.lava);
    seam.position.z = top.z + 0.62;
    seam.rotation.z = angle;
    group.add(seam);
  }
  return group;
}
