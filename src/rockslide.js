import * as T from 'three';
import { center, floor } from './course.js';
import { random } from './surfaces.js';

const { sin, cos, PI } = Math;
const fade = T.MathUtils.smoothstep;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Separate angular plates around a glowing interior. The two layers share
// instance transforms so fissures turn with the tumbling mass.
function crust(rand) {
  const geo = new T.IcosahedronGeometry(1, 3);
  const a = geo.attributes.position;
  const colors = [],
    v = new T.Vector3(),
    middle = new T.Vector3();
  const seeds = Array.from({ length: 17 }, () =>
    new T.Vector3().setFromSphericalCoords(1, Math.acos(2 * rand() - 1), 2 * PI * rand()),
  );
  for (let i = 0; i < a.count; i += 3) {
    middle.setScalar(0);
    for (let k = 0; k < 3; k++) middle.add(v.fromBufferAttribute(a, i + k));
    const plate = seeds.reduce((best, p) => (p.dot(middle) > best.dot(middle) ? p : best));
    const shade = 0.097 + 0.042 * plate.y + 0.042 * rand();
    for (let k = 0; k < 3; k++) {
      v.fromBufferAttribute(a, i + k);
      v.lerp(plate, 0.105).multiplyScalar(1 + 0.055 * sin(7 * v.x + 2 * v.z) * cos(8 * v.y - 6 * v.z));
      a.setXYZ(i + k, v.x, v.y, v.z);
      colors.push(shade, shade * 0.82, shade);
    }
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  return geo;
}

function instanced(group, geo, mat, n) {
  const mesh = new T.InstancedMesh(geo, mat, n);
  mesh.frustumCulled = false;
  mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
  group.add(mesh);
  return mesh;
}

// Hot seams follow the unmodified floor. Their forked branches spread only
// into the blocked side, leaving the neighbouring line fully legible.
function warning(group) {
  const mat = new T.MeshBasicMaterial({
    side: T.DoubleSide,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    fog: false,
  });
  const decal = new T.Mesh(new T.BufferGeometry(), mat);
  const sign = new T.Mesh(new T.BufferGeometry(), mat);
  sign.renderOrder = 4;
  group.add(decal, sign);
  const hot = new T.Color(0xff6212),
    white = new T.Color(0xffeda1),
    deep = new T.Color(0xb22c0b);
  function setup(mesh, points, colors) {
    mesh.geometry.dispose();
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(points, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    mesh.geometry = g;
  }
  function position({ s, side, inner, outer }, rand) {
    const points = [],
      colors = [];
    function strip(a, b, w, color, h) {
      for (const i of [0, 1, 2, 2, 1, 3]) {
        const [x, z] = i < 2 ? a : b;
        const d = s + z + (i % 2 ? 0.5 : -0.5) * w;
        points.push(center(d) + x, floor(d, x) + h, -d);
        colors.push(color.r, color.g, color.b);
      }
    }
    const n = Math.ceil((outer - inner) * 1.5);
    for (let j = 0; j < 3; j++) {
      let prev = [side * inner, -3 + j * 3];
      for (let i = 1; i <= n; i++) {
        const point = [
          side * (inner + ((outer - inner) * i) / n),
          -3 + j * 3 + 0.4 * sin(i * 0.7) + (rand() - 0.5) * 1.04,
        ];
        strip(prev, point, 0.84, deep, 0.09);
        strip(prev, point, 0.41, hot, 0.102);
        strip(prev, point, 0.14, white, 0.111);
        if (rand() > 0.74) strip(point, [point[0] - 0.76 * side, point[1] + 1.47], 0.18, hot, 0.1);
        prev = point;
      }
    }
    setup(decal, points, colors);
    points.length = colors.length = 0;
    // Arrows on the leading edge point downhill toward the clear half.
    for (const wing of [-1, 1])
      for (let j = -1; j < 2; j++) {
        for (const i of [0, 1, 2, 2, 1, 3]) {
          const u = i >> 1,
            v = i % 2;
          points.push(side * (j * 1.72 + u * 1.02 + v * 0.49 - 0.73), wing * u * 1.12, 0);
          colors.push(0.11, 1, 0.95);
        }
      }
    setup(sign, points, colors);
    const x = side * (inner + 3.45);
    sign.position.set(center(s - 5.8) + x, floor(s - 5.8, x) + 2.35, -s + 5.8);
  }
  return {
    position,
    update(t, d) {
      mat.opacity = fade(d, 7, 18) * (1 - fade(d, 108, 120)) * (0.91 + 0.09 * sin(t * 13));
    },
  };
}

export function createRockslide(scene, M, level) {
  const group = new T.Group();
  scene.add(group);
  const guide = warning(group);
  const rand = random(914);
  const hull = instanced(group, crust(rand), M.rock, 96);
  const core = instanced(group, new T.IcosahedronGeometry(0.919, 2), M.lava, 96);
  const sparks = instanced(group, new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), 230);
  const dust = instanced(
    group,
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      transparent: true,
      depthWrite: false,
      map: M.glow,
      opacity: 0.39,
    }),
    42,
  );
  const tmp = new T.Object3D();
  const seeds = Array.from({ length: sparks.count }, (_, i) => {
    sparks.setColorAt(i, new T.Color(i % 5 === 0 ? 0xff530b : i % 4 === 0 ? 0x642e22 : 0xffbd3f));
    if (i < dust.count) dust.setColorAt(i, new T.Color(i % 3 === 0 ? 0xf27d42 : 0x5d4747));
    return { u: rand(), phase: rand(), height: rand(), size: rand(), angle: rand() * PI * 2 };
  });
  let active = null;
  const rocks = [];
  function arrange(o) {
    const { s, side, inner, outer } = o;
    const rand = random(1483 + Math.floor(s));
    guide.position(o, rand);
    const width = outer - inner;
    for (const a of seeds) {
      const x = side * (inner + width * a.u);
      a.station = s - 3.6 + 0.7 * sin(a.angle);
      a.X = center(a.station) + x;
      a.Y = floor(a.station, x);
    }
    const columns = Math.min(13, Math.ceil(width / 5.5)),
      w = width / columns;
    rocks.length = 0;
    for (let layer = 0; layer < 7; layer++)
      for (let j = 0; j < columns; j++) {
        const big = layer === 0,
          flank = layer === 1 || layer === 2;
        const r = big ? w * 0.61 : flank ? w * (0.32 + 0.12 * rand()) : 0.3 + rand() ** 2 * 0.95;
        const loc = big ? j * w + w * 0.5 : r + rand() * (width - 2 * r);
        const x = side * (inner + loc);
        const z = big ? 0.1 + rand() : flank ? (layer === 1 ? -2.25 : 2.55) : rand() * 7.2 - 3.1;
        const y = floor(s + z, x) + r * (big ? 0.46 + 0.31 * rand() : 0.34);
        rocks.push({
          x: center(s + z) + x,
          y,
          z: -s - z,
          r,
          spin: rand() * PI * 2,
          height: big ? 0.95 + 0.34 * rand() : 0.66 + 0.42 * rand(),
          reach: 11 + rand() * 12 + (width - loc) * 0.52,
          altitude: 17 + rand() * 19,
          // The side wall lets go first, then the debris spreads inward.
          delay: rand() * 0.16 + 0.17 * (1 - loc / width),
        });
      }
    hull.count = core.count = rocks.length;
  }
  return (t, p, camera) => {
    // The three rockfalls are spaced farther apart than their sight ranges.
    const o = p.slides?.find((a) => a.s - p.s < 120 && a.s - p.s > -128);
    group.visible = !!o;
    if (!o) return;
    if (active !== o) {
      active = o;
      arrange(o);
    }
    const d = o.s - p.s;
    guide.update(t, d);
    const age = clamp((120 - d) / 98);
    const sink = o.struck ? fade(-d, -4, 1) : 0;
    for (let i = 0; i < rocks.length; i++) {
      const a = rocks[i];
      const f = clamp((age - a.delay) / 0.46),
        b = clamp((age - a.delay - 0.46) / 0.21);
      const travel = 1 - f + 0.09 * (1 - b);
      const lift = a.altitude * (1 - f * f) + a.r * 0.7 * 4 * b * (1 - b);
      const r = a.r * fade(f, 0, 0.18);
      tmp.position.set(a.x + o.side * a.reach * travel, a.y + lift - sink * 12, a.z - 6 * travel);
      tmp.rotation.set(a.spin + travel * 3.6, 0.27 * sin(a.spin), o.side * (a.spin - travel * 7));
      tmp.scale.set(r, r * a.height, r * 0.81);
      tmp.updateMatrix();
      hull.setMatrixAt(i, tmp.matrix);
      core.setMatrixAt(i, tmp.matrix);
    }
    hull.instanceMatrix.needsUpdate = core.instanceMatrix.needsUpdate = true;
    const impact = fade(age, 0.39, 0.66) * fade(d, 5, 38);
    for (let i = 0; i < sparks.count; i++) {
      const a = seeds[i],
        u = (a.phase + t * (1.55 - 0.68 * a.height)) % 1;
      const { X, Y, station } = a;
      const size = (0.032 + 0.089 * a.size) * (1 - u) * fade(age, 0, 0.12) * (1 - sink);
      tmp.position.set(
        X + cos(a.angle) * u * 2,
        Y + 4 * u * (1 - u) * (0.53 + a.height * (1.4 + impact * 5.9)),
        -station + u * 1.31,
      );
      tmp.scale.set(size, size * (2 + 3 * Math.abs(1 - 2 * u)), size);
      tmp.rotation.set(0, 0, 0.16 * sin(a.angle));
      tmp.updateMatrix();
      sparks.setMatrixAt(i, tmp.matrix);
      if (i < dust.count) {
        const age = (a.phase + t * 0.58) % 1;
        const billow = (3 + a.height * 10) * impact * sin(age * PI) * (1 - sink);
        tmp.position.set(X + age * 1.3, Y + 0.4 + age * (2 + 5 * a.height), -station + 1.6 * age);
        tmp.scale.set(billow * 1.3, billow, 1);
        tmp.quaternion.copy(camera.quaternion);
        tmp.updateMatrix();
        dust.setMatrixAt(i, tmp.matrix);
      }
    }
    sparks.instanceMatrix.needsUpdate = dust.instanceMatrix.needsUpdate = true;
  };
}
