import { width } from './highland.js';
import { inside, mineOffset } from './routes.js';
import * as T from 'three';
import { center, floor, elevation } from './course.js';
import { random } from './surfaces.js';

const { sin, cos, PI } = Math;
const smooth = T.MathUtils.smoothstep;
function movingMesh(group, count, mat, index) {
  const geo = new T.BufferGeometry();
  const attr = new T.BufferAttribute(new Float32Array(count * 3), 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', attr);
  if (index) geo.setIndex(index);
  const mesh = new T.Mesh(geo, mat);
  mesh.frustumCulled = false;
  group.add(mesh);
  return mesh;
}
function grid(width, height) {
  const ids = [];
  for (let j = 0; j < height; j++)
    for (let i = 0; i < width; i++) {
      const a = j * (width + 1) + i,
        b = a + width + 1;
      ids.push(a, a + 1, b, b, b + 1, a + 1);
    }
  return ids;
}

function surge(scene, M, rand) {
  const g = new T.Group();
  scene.add(g);
  // A curling cross-section with a turbulent crest and a long trailing apron.
  const profile = [
    [-1, -1.7],
    [-0.35, 0.2],
    [0.35, 1.3],
    [1.5, 2.1],
    [2, 3.8],
    [1.1, 5.7],
    [0.6, 6.6],
    [1.4, 7.3],
    [2.5, 7.7],
    [4.2, 7.4],
    [6, 6.5],
    [8, 5],
    [11, 4],
    [17, 3.2],
    [27, 2.8],
    [42, 2.4],
    [70, 2],
  ];
  const n = 68;
  const wave = movingMesh(g, (n + 1) * profile.length, M.lava, grid(n, profile.length - 1));
  const pos = wave.geometry.attributes.position;
  const pieces = Array.from({ length: 220 }, (_, i) => ({
    x: (rand() - 0.5) * 26,
    phase: rand(),
    rate: 0.62 + rand() * 0.7,
    lift: 1 + rand() * 4.6,
    radius: i % 5 === 0 ? 0.13 + rand() ** 2 * 0.68 : 0.035 + rand() ** 2 * 0.19,
  }));
  const spray = new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), pieces.length);
  const tmp = new T.Object3D();
  spray.frustumCulled = false;
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  g.add(spray);
  pieces.forEach((v, i) =>
    spray.setColorAt(i, new T.Color(i % 5 === 0 ? 0x36212b : i % 3 === 0 ? 0xff530b : 0xffc33e)),
  );
  const light = new T.SpriteMaterial({
    map: M.glow,
    color: 0xff5307,
    transparent: true,
    opacity: 0.82,
    depthWrite: false,
    blending: T.AdditiveBlending,
  });
  for (let i = -2; i <= 2; i++) {
    const s = new T.Sprite(light);
    s.position.set(i * 5, 6.8, -0.4);
    s.scale.set(15, 13, 1);
    g.add(s);
  }
  return (t, p) => {
    const dist = p.s - p.wave;
    // Only update the rear mesh when a camera can see it.
    g.visible = dist < 205 && (dist < 10 || p.rear || (p.cameraMode === 'eyes' && p.trick !== null));
    if (!g.visible) return;
    const waveX = (s) => center(s) + (inside(s) ? mineOffset(inside(s), s) : 0);
    const span = width(p.wave) / 9.5;
    const X = waveX(p.wave),
      Y = elevation(p.wave);
    g.position.set(X, Y, -p.wave);
    let id = 0;
    for (const [z, y] of profile) {
      const offsetX = waveX(p.wave - z) - X,
        offsetY = elevation(p.wave - z) - Y;
      for (let i = 0; i <= n; i++) {
        const local = 35 * (i / n - 0.5);
        const x = (local * width(p.wave - z)) / 9.5;
        const outer = smooth(Math.abs(local), 8, 17.4);
        const terrain = p.wave - z < 0 ? floor(p.wave - z, x) - elevation(p.wave - z) : 0;
        const h =
          0.46 * sin(x * 1.35 + t * 3 + z) +
          0.33 * cos(x * 2.7 - t * 6 - z) +
          0.72 * sin(x * 0.46 - t * 2 + z * 0.54);
        const ripple = 0.26 * sin(x * 0.89 + y + t * 4) + 0.27 * cos(x * 2.2 - y - t * 5);
        const curl = (1 - outer) * Math.max(0, y * 0.2) * sin(0.51 * x + t * 2);
        pos.setXYZ(
          id++,
          x + offsetX,
          y * (1 - outer * 1.35) + terrain + offsetY + h * Math.min(1.7, Math.max(0.1, y * 0.28)) - outer,
          z + ripple + 4 * outer + curl,
        );
      }
    }
    pos.needsUpdate = true;
    for (let i = 0; i < pieces.length; i++) {
      const a = pieces[i],
        u = (a.phase + t * a.rate) % 1,
        arc = 4 * u * (1 - u);
      tmp.position.set(
        a.x * span + 0.6 * sin(i + 3 * u),
        (6.6 + arc * a.lift + sin(a.x + t * 3)) * (1 - smooth(Math.abs(a.x), 8, 17.4)),
        3 - 3.1 * u + 0.7 * cos(i),
      );
      tmp.rotation.set(8 * u, i, 6 * u + i);
      tmp.scale.set(a.radius, a.radius * (i % 5 === 0 ? 1.2 : 1.75), a.radius);
      tmp.updateMatrix();
      spray.setMatrixAt(i, tmp.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  };
}

function arrows(group, s, side) {
  // Solid silhouettes stay legible against both the lava pool and the canyon walls.
  const positions = [],
    colors = [];
  function stripe(x, y, w, h, angle, color, z = 0) {
    const c = new T.Color(color);
    for (const i of [0, 1, 2, 2, 1, 3]) {
      const u = ((i % 2) - 0.5) * w,
        v = ((i >> 1) - 0.5) * h;
      positions.push(x + u * cos(angle) - v * sin(angle), y + u * sin(angle) + v * cos(angle), z);
      colors.push(c.r, c.g, c.b);
    }
  }
  stripe(0, 0, 6.9, 2.08, 0, 0x15151f);
  for (const a of [-1, 1]) {
    stripe(0, a * 1.04, 6.9, 0.09, 0, 0xff6821, 0.01);
    for (let i = -1; i <= 1; i++) stripe(i * 1.93, a * 0.36, 1.32, 0.32, a * side * 0.67, 0x68fffa, 0.025);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const m = new T.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false });
  const sign = new T.Mesh(geo, m);
  const x = side * 5;
  sign.position.set(center(s) + x, floor(s, x) + 2.25, -s);
  sign.rotation.y = -Math.atan((center(s + 1) - center(s - 1)) * 0.5);
  group.add(sign);
  return (d) => {
    m.opacity = smooth(d, 5, 14) * (1 - smooth(d, 80, 105));
    sign.visible = m.opacity > 0;
  };
}

function fracture(scene, M, rand, [start, side, len]) {
  const g = new T.Group();
  scene.add(g);
  const sign = arrows(g, start, side);
  const nx = 6,
    nz = Math.max(4, Math.ceil(len / 1.78));
  // Recessed bed with skirts extending up to the exact edges of the cut.
  const pool = movingMesh(g, (nx + 3) * (nz + 3), M.lava, grid(nx + 2, nz + 2));
  let id = 0;
  for (let j = -1; j <= nz + 1; j++)
    for (let i = -1; i <= nx + 1; i++) {
      const x = side * (0.5 + 9 * T.MathUtils.clamp(i / nx, 0, 1)),
        s = start + len * T.MathUtils.clamp(j / nz, 0, 1);
      const rim = j < 0 || j > nz || i < 0 || i > nx;
      pool.geometry.attributes.position.setXYZ(id++, center(s) + x, floor(s, x) + (rim ? 0.035 : -0.22), -s);
    }

  // Shared jagged seams prevent gaps at rest. Every triangular plate rotates
  // about its own centroid, all in one dynamic draw.
  const points = [],
    pieces = [],
    rest = [],
    colors = [],
    uv = [],
    normals = [];
  for (let j = 0; j <= nz; j++)
    for (let i = 0; i <= nx; i++) {
      const x = side * (0.5 + (9 * (i + (i && i < nx ? (rand() - 0.5) * 0.63 : 0))) / nx);
      const s = start + (len * (j + (j && j < nz ? (rand() - 0.5) * 0.62 : 0))) / nz;
      points.push({ x, s, X: center(s) + x, y: floor(s, x), z: -s });
    }
  function plate(a, b, c) {
    const x = (a.X + b.X + c.X) / 3,
      y = (a.y + b.y + c.y) / 3,
      z = (a.z + b.z + c.z) / 3;
    const tint = new T.Color(0x625e70).multiplyScalar(0.84 + rand() * 0.23);
    pieces.push({
      x,
      y,
      z,
      delay: 0.23 * rand() + (0.18 * Math.abs(a.x)) / 9.5 + (0.14 * (a.s - start)) / len,
      spin: rand() * 3 - 1.5,
      drift: (rand() - 0.5) * 1.6,
    });
    function vertex(v, h = 0, wall = false) {
      rest.push(v.X - x, v.y - y + h, v.z - z);
      colors.push(wall ? 0.055 : tint.r, wall ? 0.035 : tint.g, wall ? 0.041 : tint.b);
      normals.push(0, 0.97, -0.24);
      uv.push(v.x / 8, v.s / 9);
    }
    vertex(a);
    vertex(b);
    vertex(c);
    for (const [u, v] of [
      [a, b],
      [b, c],
      [c, a],
    ]) {
      vertex(u, 0, true);
      vertex(v, 0, true);
      vertex(u, -0.58, true);
      vertex(u, -0.58, true);
      vertex(v, 0, true);
      vertex(v, -0.58, true);
    }
  }
  const ids = grid(nx, nz);
  for (let i = 0; i < ids.length; i += 3)
    plate(points[ids[i]], points[ids[i + (side === 1 ? 1 : 2)]], points[ids[i + (side === 1 ? 2 : 1)]]);
  const slabs = movingMesh(g, rest.length / 3, M.road);
  const geo = slabs.geometry;
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
  const pos = geo.attributes.position;
  let previous = -1;
  return (t, p, active) => {
    const d = start - p.s;
    g.visible = d < 185 && d + len > (p.rear || p.trick || p.cause ? -180 : -6);
    if (!g.visible) return;
    sign(active ? d : -1);
    pool.visible = active;
    const u = active ? T.MathUtils.clamp((65 - d) / 40, 0, 1) : 0;
    slabs.visible = u < 1;
    if (!slabs.visible || u === previous) return;
    previous = u;
    let k = 0;
    for (const a of pieces) {
      const f = T.MathUtils.clamp((u - a.delay) * 2.25, 0, 1),
        angle = a.spin * f;
      const scale = 1 - 0.41 * f;
      const cs = cos(angle) * scale,
        sn = sin(angle) * scale;
      const h = a.y + f * (1.9 - 4.9 * f);
      for (let v = 0; v < 21; v++) {
        const i = k * 3;
        pos.setXYZ(
          k++,
          a.x + a.drift * f + rest[i] * cs - rest[i + 1] * sn,
          h + rest[i] * sn + rest[i + 1] * cs,
          a.z + rest[i + 2] * scale,
        );
      }
    }
    pos.needsUpdate = true;
  };
}

export function createEruption(scene, M, level) {
  const rand = random(8095);
  const wave = surge(scene, M, rand);
  const fractures = level.breaks.flatMap(([s, x, len]) =>
    [false, true].map((mirror) => {
      const pieces = fracture(scene, M, rand, [s, mirror ? -x : x, len]);
      return (t, p) => pieces(t, p, mirror === !!p.variant);
    }),
  );
  return (t, p) => {
    wave(t, p);
    for (const update of fractures) update(t, p);
  };
}
