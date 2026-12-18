import { createHazards } from './hazardArt.js';
import { createAshCloud } from './ashcloud.js';
import { createAirCourse } from './aircourse.js';
import { createShaft } from './shaft.js';
import { createBlast } from './blast.js';
import { createMines } from './mine.js';
import { createChasms } from './chasm.js';
import { inside, mineOffset, openSky, shoulder } from './routes.js';
import * as T from 'three';
import { center, elevation, floor, objects } from './course.js';
import { paint, random, materials } from './surfaces.js';
import { createCoast } from './coast.js';
import { createTunnel } from './tunnel.js';
import { createWoods } from './woods.js';
import { createBowl } from './bowl.js';
import { createRockslide } from './rockslide.js';
import { summit } from './highland.js';
import { createVent } from './vent.js';
import { createGhost } from './ghost.js';
import { createPrologue } from './prologue.js';
import { createAtmosphere } from './atmosphere.js';
import { createSky } from './sky.js';
import { createEruption } from './eruption.js';
import { createMotion } from './motion.js';

export function world(canvas, level) {
  const renderer = new T.WebGLRenderer({
    canvas,
    antialias: true,
    powerPreference: 'high-performance',
    alpha: false,
  });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(72, 1, 0.045, 1600);
  scene.add(camera);
  scene.fog = new T.FogExp2(0x995456, 0.0107);
  const hemi = new T.HemisphereLight(0xffe3dc, 0xf84312, 1.53);
  scene.add(hemi);
  const sun = new T.DirectionalLight(0xffb476, 2.84);
  sun.position.set(-45, 48, -34);
  scene.add(sun);
  const rim = new T.DirectionalLight(0x88baff, 1.03);
  rim.position.set(1, 1, 1);
  scene.add(rim);
  const sky = createSky(scene),
    M = materials(),
    motion = createMotion(scene, camera);
  const rand = random(6234),
    tmp = new T.Object3D();
  const eruption = createEruption(scene, M, level);
  const atmosphere = createAtmosphere(scene, level);
  const cloud = createAshCloud(scene, M, level);
  const hazards = createHazards(scene, M, level);
  const chasms = createChasms(scene, M, level);
  const shaft = createShaft(scene, M),
    blast = createBlast(scene, M, level);
  const bounce = new T.PointLight(0xff4318, 0, 30, 1.65);
  scene.add(bounce);
  const dusk = new T.Color(0x302438),
    fire = new T.Color(0xff5430);
  const mines = createMines(scene, M, level);
  const skyCourse = createAirCourse(scene, M);
  const split = (s, x) =>
    level.breaks.some(
      ([start, , len]) => s >= start && s <= start + len && Math.abs(x) > 0.5 && Math.abs(x) <= 9.5,
    );
  const solid = (color, rest = {}) => new T.MeshStandardMaterial({ color, ...rest });
  const lit = (color, rest = {}) => new T.MeshBasicMaterial({ color, ...rest });
  const iron = solid(0x302d38, { metalness: 0.4 }),
    orange = solid(0xeb4915),
    white = lit(0xffe5b7),
    yellow = lit(0xff8225),
    cyan = lit(0x58fffd);
  const boxG = new T.BoxGeometry(),
    plane = new T.PlaneGeometry();
  // Cut crystal with a bright girdle and a different reflection on each facet.
  const gemG = new T.LatheGeometry(
    [
      [0, -0.8],
      [0.35, -0.1],
      [0.38, -0.045],
      [0.38, 0.04],
      [0.33, 0.13],
      [0.12, 0.62],
      [0, 0.81],
    ].map(([x, y]) => new T.Vector2(x, y)),
    6,
  ).toNonIndexed();
  const facets = [],
    v = gemG.attributes.position;
  for (let i = 0; i < v.count; i += 3) {
    const y = (v.getY(i) + v.getY(i + 1) + v.getY(i + 2)) / 3;
    const c = new T.Color(Math.abs(y) < 0.05 ? 0xf0fffe : y < 0 ? 0x078aaf : 0x33ffee);
    for (let j = 0; j < 3; j++) {
      const factor = 0.43 + 0.53 * Math.cos(i * 0.72) ** 2 + 0.29 * j;
      facets.push(c.r * factor, c.g * factor, c.b * factor);
    }
  }
  gemG.setAttribute('color', new T.Float32BufferAttribute(facets, 3));
  const gem = solid(0xffffff, {
    vertexColors: true,
    flatShading: true,
    roughness: 0.17,
    metalness: 0.22,
    emissive: 0x005466,
  });
  const gemEdges = new T.EdgesGeometry(gemG, 21);
  const wire = new T.LineBasicMaterial({ color: 0xbfffff, transparent: true, opacity: 0.65 });
  const foglight = (color, opacity) =>
    new T.SpriteMaterial({
      map: M.glow,
      color,
      blending: T.AdditiveBlending,
      opacity,
      transparent: true,
      depthWrite: false,
    });
  const hot = foglight(0xff4109, 0.94),
    blue = foglight(0x19edfa, 0.69),
    sunlight = foglight(0xff9a32, 0.68);
  function glow(group, material, x, y, z, w, h = w) {
    const sprite = new T.Sprite(material);
    sprite.position.set(x, y, z);
    sprite.scale.set(w, h, 1);
    group.add(sprite);
    return sprite;
  }

  const regions = [
    createBowl,
    createRockslide,
    createVent,
    createGhost,
    createPrologue,
    createTunnel,
    createWoods,
    createCoast,
  ].map((create) => create(scene, M, level));
  const chunks = [],
    bindings = [],
    r = level.width * 0.5;
  const geo = new T.IcosahedronGeometry(1, 1);
  const pos = geo.attributes.position;
  const colors = [];
  for (let i = 0; i < pos.count; i++) {
    const v = new T.Vector3().fromBufferAttribute(pos, i);
    const a = 1 + 0.09 * Math.sin(v.x * 12 + v.y * 2) + 0.09 * Math.cos(v.z * 7 - v.x * 2);
    v.multiplyScalar(a);
    v.y = Math.min(0.76, v.y);
    pos.setXYZ(i, v.x, v.y, v.z);
    const light = 0.63 + 0.36 * v.y + 0.08 * Math.sin(v.z * 17);
    colors.push(light, light, light);
  }
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  // Reserve the high-resolution fractured hulls for prominent outcrops.
  const outcrops = Array.from({ length: 5 }, (_, k) => {
    const g = new T.IcosahedronGeometry(1, 4);
    const pts = g.attributes.position;
    const c = [];
    for (let i = 0; i < pts.count; i++) {
      const x = pts.getX(i),
        y = pts.getY(i),
        z = pts.getZ(i);
      const vein = Math.sin(12 * y + 3 * x + z * 2 + k);
      const f =
        1 +
        0.088 * Math.sin(5 * x + 3 * y + k) * Math.cos(6 * z + k) +
        0.048 * vein +
        0.034 * Math.sin(19 * x - 15 * z);
      const h = Math.min(y * f, 0.72 + 0.09 * x - 0.11 * z) + 0.045 * vein;
      pts.setXYZ(i, x * f + 0.069 * y, h, z * f);
      const value = (0.78 + 0.22 * h) * (0.93 + 0.15 * vein);
      c.push(value + 0.27 * Math.max(0, 0.19 - h), value * 0.99, value * 1.14);
    }
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.computeVertexNormals();
    return g;
  });
  function patch(group, start, end, n, columns, point, mat, omit) {
    const verts = [],
      colors = [],
      uv = [],
      tri = [];
    for (let i = 0; i <= n; i++)
      for (let j = 0; j < columns; j++) {
        let s = start + ((end - start) * i) / n;
        let [x, y, tint, u, v] = point(s, j, i);
        verts.push(center(s) + x, y, -s);
        colors.push(tint.r, tint.g, tint.b);
        uv.push(u, v);
        let k = i * columns + j;
        if (i && j && !omit?.(s, j)) tri.push(k - columns - 1, k - columns, k, k - columns - 1, k, k - 1);
      }
    let g = new T.BufferGeometry();
    for (let [key, arr, sz] of [
      ['position', verts, 3],
      ['color', colors, 3],
      ['uv', uv, 2],
    ])
      g.setAttribute(key, new T.Float32BufferAttribute(arr, sz));
    g.setIndex(tri);
    g.computeVertexNormals();
    group.add(new T.Mesh(g, mat));
  }
  const basalt = [0x3c3945, 0x423e4c, 0x373542, 0x4c434b, 0x373a47, 0x53454b],
    choose = (a) => a[Math.floor(rand() * a.length)];
  const banner = paint(256, (g, s) => {
    g.fillStyle = '#ff5318';
    g.fillRect(0, 0, s, s);
    g.fillStyle = '#211c26';
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(256, 0);
    g.lineTo(256, 80);
    g.lineTo(0, 105);
    g.fill();
    g.fillStyle = '#fff4dc';
    g.fillRect(0, 229, 256, 11);
    for (let y of [106, 151]) {
      g.beginPath();
      g.moveTo(20, y + 38);
      g.lineTo(128, y);
      g.lineTo(236, y + 38);
      g.lineTo(236, y + 57);
      g.lineTo(128, y + 19);
      g.lineTo(20, y + 57);
      g.fill();
    }
  });
  const flag = lit(0xffffff, { map: banner, side: T.DoubleSide });
  const signMat = (word) =>
    lit(0xffffff, {
      map: paint(512, (g, w) => {
        g.fillStyle = '#15141b';
        g.fillRect(0, 0, w, w);
        g.fillStyle = '#ff5a20';
        g.fillRect(0, 0, w, 25);
        g.fillRect(0, 487, w, 25);
        g.textAlign = 'center';
        g.fillStyle = '#fff4db';
        g.font = '900 italic 83px Condensed, sans-serif';
        g.scale(1, 4);
        g.fillText(word, 256, 94, 474);
      }),
    });
  const panels = [signMat('01  /  +3 s'), signMat('02  /  +3 s'), signMat('03  /  +3 s')];
  const events = objects(level),
    len = 80;
  for (let start = summit; start < level.length; start += len) {
    let group = new T.Group();
    scene.add(group);
    chunks.push({ start, group });
    const end = Math.min(level.length, start + len),
      batches = new Map();
    function batch(g, m, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, tint = 0xffffff) {
      tmp.position.set(x, y, z);
      tmp.rotation.set(rx, ry, rz, 'YXZ');
      tmp.scale.set(w, h, d);
      tmp.updateMatrix();
      const key = g.id + ':' + m.id;
      if (!batches.has(key)) batches.set(key, { g, m, transforms: [] });
      batches.get(key).transforms.push([tmp.matrix.clone(), tint]);
    }
    function block(mat, ...args) {
      batch(boxG, mat, ...args);
    }
    function stone(s, x, w, h, d, y = 0, tint = choose(basalt), tilt = 0) {
      if (split(s, x)) return;
      batch(
        w > 1.3
          ? outcrops[((Math.floor(Math.abs(s * 7 + x)) % 2) + Math.abs(start / len)) % outcrops.length]
          : geo,
        M.rock,
        center(s) + x,
        floor(s, s < 0 ? x : Math.max(-r, Math.min(r, x))) + y,
        -s,
        w,
        h,
        d,
        rand() * 0.28,
        rand() * 3,
        tilt,
        tint,
      );
    }
    if (start >= 0 && !inside(start)) {
      const nearby = events.filter(
        (o) =>
          o.s >= start - 20 &&
          o.s < end + 20 &&
          (o.kind === 'rock' || o.kind === 'river' || o.kind === 'ramp'),
      );
      // Boundaries at ±0.5m and rows every 1.25m coincide with the break meshes.
      const roads = Array.from({ length: 39 }, (_, i) => i * 0.5 - r);
      patch(
        group,
        start,
        end,
        64,
        roads.length,
        (s, j) => {
          const x = roads[j],
            a = Math.abs(x) / r;
          // Bake soft contact shadows and heat into the road mesh. The paired
          // tracks shift with the slope instead of repeating every texture tile.
          const track = x - 2.45 * Math.sin(s * 0.056) - 1.5 * Math.sin(s * 0.12);
          const rut = Math.exp(-((Math.abs(track) - 1.02) ** 2) * 3.1);
          let shade =
            (0.94 +
              0.14 * rand() +
              0.12 * Math.sin(s * 0.31 + x * 0.46) +
              0.085 * Math.sin(s * 0.12 - x * 0.5)) *
            (1 - (start >= 480 && start < 800 ? 0.09 : 0.5) * a ** 3) *
            (1 - 0.18 * rut);
          let fire = Number(start < 480) * a ** 5 * (0.43 + 0.095 * Math.sin(s * 0.64 + 3 * x));
          for (const o of nearby) {
            const d = s - o.s,
              dx = x - o.x;
            if (o.kind === 'river') fire += 0.58 * Math.exp(-Math.max(0, -d, d - o.r) * 0.61);
            else if (o.kind === 'rock') {
              const q = ((dx + 0.36 * o.r) ** 2 + (d + o.r * 0.53) ** 2 * 0.67) / o.r ** 2;
              shade *= 0.26 + 0.74 * T.MathUtils.smoothstep(q, 0.18, 2.4);
            } else shade *= 1 - 0.54 * Math.exp(-0.125 * (dx * dx + (d + 2.7) ** 2));
          }
          const tint = new T.Color(
            start < 480
              ? 0x69667b
              : start < 800
                ? 0xa38c83
                : start < 1360
                  ? 0x637185
                  : start < 1920
                    ? 0x77544a
                    : 0xc7956c,
          ).multiplyScalar(shade);
          tint.r += fire;
          tint.g += fire * 0.083;
          return [x, floor(s, x), tint, x / 8, s / 9];
        },
        M.road,
        (s, j) => split(s - 0.625, roads[j] - 0.25),
      );
      if (start >= 480 && start < 800) {
        for (const side of [-1, 1]) {
          // Keep the 1.25 m seam shared with the centre mesh, then stretch
          // the outer columns into distant folded ridges beyond the flags.
          patch(
            group,
            start,
            end,
            64,
            43,
            (s, j) => {
              const x = side * (9.5 + Math.min(j, 26) + Math.max(0, j - 26) * 4);
              const margin = Math.max(0, Math.abs(x) - r - shoulder(s));
              const hill = margin * (0.27 + 0.16 * Math.cos(0.07 * s + x * 0.15) + 0.09 * Math.sin(0.25 * s));
              const y = floor(s, x) + hill;
              const line = Math.exp(-((margin - 2) ** 2));
              const shade =
                0.92 +
                rand() * 0.16 +
                0.12 * Math.sin(s * 0.31 + x * 0.46) +
                0.085 * Math.sin(s * 0.12 - x * 0.5);
              const tint = new T.Color(0xa38c83)
                .lerp(new T.Color(0x443f50), Math.min(1, margin / 8))
                .multiplyScalar(shade);
              tint.r += 0.55 * line;
              return [x, y, tint, x / 8, s / 9];
            },
            M.road,
          );
          for (let i = 0; i < 55; i++) {
            const s = start + rand() * len,
              far = i % 3 === 0,
              x = side * (r + shoulder(s) + (far ? 18 + rand() * 11 : 4 + rand() * 6));
            const w = far ? 4 + rand() * 6 : 1 + rand() * 2.2;
            stone(
              s,
              x,
              w,
              w * (0.5 + rand() * 2.5),
              w * 0.9,
              floor(s, x) - floor(s, r * side),
              choose(basalt),
              side * rand() * 0.24,
            );
          }
          for (let s = start + 4; s < end; s += 8) {
            const x = side * (r + shoulder(s)),
              X = center(s) + x,
              y = floor(s, x);
            block(iron, X, y + 0.95, -s, 0.12, 2.4, 0.12);
            block(yellow, X, y + 2, -s, 0.16, 0.56, 0.16);
            block(white, X, y + 1.6, -s, 0.17, 0.18, 0.17);
          }
        }
      }
      if (start < 480) {
        for (let side of [-1, 1]) {
          patch(
            group,
            start,
            end,
            48,
            5,
            (s, j) => {
              const x = side * (r - 0.04 + j * 1.25 + (j ? 0.4 * Math.sin(s * 1.7) : 0));
              return [x, floor(s, r * side) - 0.08 + j * 0.025, new T.Color(), x, s];
            },
            M.lava,
          );
          for (let i = 0; i < 49; i++) {
            const s = start + rand() * len,
              far = i % 3 === 0;
            const x = side * (far ? 19 + rand() * 17 : 12.9 + rand() * 5.4);
            let w = far ? 4 + rand() * 6 : 1.6 + rand() * 3.1;
            const open = (1 + Math.sin(0.031 * s + side * 0.9)) * 0.5;
            let h = far ? 4 + rand() * (7 + 18 * open) : 1 + rand() * (4 + open * 6);
            if (s < 125 && side > 0) h *= 0.44;
            stone(
              s,
              x,
              Math.min(w, Math.abs(x) - 10.1),
              h,
              2.5 + rand() * 4,
              -0.9,
              choose(basalt),
              side * (rand() - 0.3) * 0.25,
            );
          }
          for (let i = 0; i < 130; i++) {
            let s = start + rand() * len,
              x = side * (r - 0.7 + rand() * 2.9);
            const w = rand() ** 3 * 0.62 + 0.07;
            stone(s, x, w, w * (0.5 + rand()), w * 1.3, -0.05, rand() < 0.25 ? 0xac4221 : choose(basalt));
          }
          for (let i = 0; i < 92; i++) {
            const w = 0.026 + 0.18 * rand() ** 3;
            stone(start + rand() * len, side * (3.3 + rand() * 6), w, 0.62 * w, w * 1.2, -0.01);
          }
          for (let s = start + 4; s < end; s += 8) {
            let x = side * (r + 1.23);
            glow(group, hot, center(s) + x, elevation(s) + 0.8, -s, 10, 4);
          }
          for (let s = start + 10; s < end; s += 20) {
            let off = side * (r + 0.05),
              x = center(s) + off,
              y = floor(s, off);
            const tall = (s - 10) % 40 === 0;
            block(iron, x, y + 0.3, -s, 0.4, 1.6, 0.4);
            block(yellow, x, y + 0.99, -s, 0.44, 0.17, 0.44);
            block(iron, x, y + 1.6, -s, 0.11, tall ? 4.7 : 1.9, 0.11);
            block(white, x, y + (tall ? 3.96 : 2.55), -s, 0.13, 0.22, 0.13);
            if (tall)
              batch(plane, flag, x + side * 0.53, y + 2.6, -s, 1.02, 2.5, 1, 0, -side * 0.27, -side * 0.04);
            glow(group, sunlight, x, y + 1, -s + 0.26, 1.8);
          }
        }
        // Slope markers and trails of broken volcanic crust.
        for (let s = start; s < end; s += 5)
          for (let side of [-1, 1]) {
            const x = (r - 1.42) * side;
            if (split(s, x)) continue;
            const yaw = -Math.atan((center(s + 1) - center(s - 1)) * 0.5);
            block(orange, center(s) + x, floor(s, x) + 0.04, -s, 0.12, 0.038, 1.88, -0.23, yaw);
          }
      }
    }
    for (const o of events.filter((o) => o.s >= start && o.s < end)) {
      const { s, x, r: radius, kind } = o,
        crossing = inside(s),
        track = (a) => center(a) + (crossing ? mineOffset(crossing, a) : 0),
        X = track(s) + x,
        Y = floor(s, x),
        z = -s;
      const relative = (m, dx, dy, dz, ...v) => block(m, X + dx, Y + dy, z + dz, ...v);
      if (kind === 'crate') {
        const c = new T.Group();
        c.position.set(X, Y, z);
        c.rotation.x = -0.36;
        group.add(c);
        function panel(mat, x, y, z, w, h, d) {
          const mesh = new T.Mesh(boxG, mat);
          mesh.position.set(x, y, z);
          mesh.scale.set(w, h, d);
          c.add(mesh);
          return mesh;
        }
        panel(iron, 0, 1, 0, 3.15, 2, 2.1);
        panel(orange, 0, 1, 1.05, 2.94, 1.65, 0.06);
        for (const side of [-1, 1]) {
          panel(iron, 1.08 * side, 1, 0, 0.19, 2.08, 2.26);
          panel(yellow, 1.37 * side, 1, 1.1, 0.14, 1.6, 0.065);
          panel(white, 0, 1, 1.1, 1.72, 0.14, 0.08).rotation.z = side * 0.75;
        }
        bindings.push({ o, c, y: Y });
      } else if (kind === 'rock') {
        const c = new T.Mesh(outcrops[o.index % outcrops.length], M.rock.clone());
        c.material.color.setHex(0x64565b);
        c.rotation.set(rand() * 0.18, rand() * 3, 0.12);
        c.scale.set(radius, radius * 1.68, radius * 0.91);
        c.position.set(X, Y - 0.38, z);
        group.add(c);
        bindings.push({ o, c, y: c.position.y });
        for (let i = 0; i < 8; i++) {
          let a = rand() * 6.28,
            off = radius * (0.75 + rand() * 0.41),
            w = radius * (0.18 + rand() * 0.26);
          stone(s + off * Math.cos(a), x + off * Math.sin(a), w, w * 1.08, w);
        }
        for (let side of [-1, 1]) {
          relative(yellow, side * 0.54, 0.92, radius + 0.5, 0.98, 0.14, 0.12, 0, 0, side * 0.45);
          relative(yellow, side * 0.54, 1.33, radius + 0.5, 0.98, 0.14, 0.12, 0, 0, -side * 0.45);
        }
      } else if (kind === 'cell') {
        const c = new T.Group();
        group.add(c);
        c.position.set(X, Y + 1.38, z);
        c.add(new T.Mesh(gemG, gem), new T.LineSegments(gemEdges, wire));
        c.rotation.z = 0.1;
        glow(c, blue, 0, 0, 0, 3.8, 4.2);
        const baseGlow = glow(group, blue, X, Y + 0.16, z, 2.4, 0.51);
        bindings.push({ o, c, y: c.position.y, baseGlow });
      } else if (kind === 'river') {
        patch(
          group,
          s,
          s + radius,
          10,
          21,
          (a, j) => {
            let x = (j / 10 - 1) * r;
            return [x, floor(a, x) + 0.092, new T.Color(), x, a];
          },
          M.lava,
        );
        for (let j = -9; j <= 9; j += 3) glow(group, hot, center(s) + j, floor(s, j) + 0.43, z - 1, 8, 2.8);
        for (let side of [-1, 1]) {
          relative(iron, side * 8.9, 1.6, 0, 0.4, 3.3, 0.46);
          for (let k = 0; k < 4; k++)
            relative(k % 2 ? white : yellow, side * 8.9, 1.05 + k * 0.6, 0.03, 0.43, 0.3, 0.49);
        }
      } else if (kind === 'ramp') {
        // Follow the bend across the takeoff so the rear lip meets the ash.
        const yaw = -Math.atan((track(s) - track(s - 5.6)) / 5.6);
        const pitch = Math.atan((Y + 1.68 - floor(s - 5.6, x)) / 5.6);
        const launchPad = (m, lateral, d, h, w, height, length, tilt = 0) => {
          const a = Math.sin(yaw),
            b = Math.cos(yaw);
          block(
            m,
            X + b * lateral + a * d,
            Y + 1.72 - d * Math.tan(pitch) + h,
            z + b * d - a * lateral,
            w,
            height,
            length,
            pitch,
            yaw + tilt,
          );
        };
        launchPad(iron, 0, 2.77, -0.16, 5.8, 0.31, 5.7);
        for (let i = 0; i < 9; i++) launchPad(orange, 0, 0.4 + 0.58 * i, 0.009, 5.34, 0.016, 0.027);
        for (let side of [-1, 1]) {
          launchPad(cyan, side * 2.7, 2.8, 0.05, 0.13, 0.11, 5.68);
          launchPad(iron, side * 2.56, 0.23, -0.88, 0.28, 1.76, 0.36);
          launchPad(orange, side * 2.56, 0.22, -0.68, 0.29, 0.26, 0.38);
          for (let j = 0; j < 3; j++)
            launchPad(yellow, side * 0.77, 1.1 + j * 1.6, 0.089, 1.93, 0.115, 0.29, -side * 0.6);
        }
      } else if (kind === 'bomb') {
        let ring = new T.Mesh(
          new T.RingGeometry(radius - 0.18, radius, 44),
          lit(0xff3814, { side: T.DoubleSide }),
        );
        ring.position.set(X, Y + 0.21, z);
        ring.rotation.x = -Math.PI / 2 - 0.23;
        group.add(ring);
        let c = new T.Group();
        group.add(c);
        c.position.set(X, Y + 80, z);
        const b = new T.Mesh(geo, M.lava);
        b.scale.setScalar(1.87);
        c.add(b);
        glow(c, hot, 0, 1.9, 0, 8, 10);
        glow(group, hot, X, Y + 0.3, z, 7, 2.4);
        bindings.push({ o, c, y: Y, ring });
      } else if (kind === 'flag' || kind === 'cut') {
        for (const side of [-1, 1]) {
          const u = side * radius,
            y = floor(s, x + u);
          block(iron, X + u, y + 2.35, z, 0.12, 4.9, 0.12);
          if (kind === 'cut') {
            block(iron, X + u, y + 3.45, z, 0.34, 7.3, 0.36);
            block(cyan, X + u, y + 4.65, z + 0.2, 0.21, 4.7, 0.15);
            block(white, X + u, y + 7.13, z, 0.44, 0.28, 0.44);
            for (let j = 0; j < 3; j++)
              block(cyan, X + u - side * (0.6 + j * 0.99), y + 5.9, z, 0.73, 0.19, 0.19);
          }
          block(cyan, X + u, y + 2.7, z, 0.16, 3.8, 0.16);
          batch(plane, flag, X + u + side * 0.54, y + 3.45, z, 1.08, 2.46, 1, 0, -side * 0.27);
          glow(group, blue, X + u, y + 4.6, z + 0.09, 2.2);
        }
      } else if (kind === 'gate') {
        const light = cyan;
        for (let side of [-1, 1]) {
          const dx = side * 9.73;
          relative(iron, dx, 4, 0, 1.2, 9, 1.55);
          relative(orange, dx, 1.8, 0, 1.45, 3.6, 1.85);
          relative(light, dx, 4.25, 0.84, 0.29, 8, 0.13);
          relative(iron, side * 7.7, 7.6, 0, 0.77, 5.76, 0.86, 0, 0, -side * 0.78);
          glow(group, blue, X + dx, Y + 6, z + 0.85, 6);
        }
        relative(iron, 0, 9.17, 0, 20.7, 1.38, 1.22);
        relative(light, 0, 8.48, 0.68, 19.5, 0.18, 0.12);
        batch(plane, panels[level.gates.indexOf(s)], X, Y + 9.34, z + 0.87, 8.2, 2.1, 1);
      }
    }
    for (const { g, m, transforms } of batches.values()) {
      const mesh = new T.InstancedMesh(g, m, transforms.length);
      transforms.forEach(([mt, color], i) => {
        mesh.setMatrixAt(i, mt);
        if (m === M.rock) mesh.setColorAt(i, new T.Color(color));
      });
      group.add(mesh);
    }
  }
  const count = 630,
    positions = new Float32Array(count * 3),
    emberColors = new Float32Array(count * 3),
    dust = new T.BufferGeometry();
  for (let i = 0; i < count; i++) {
    const c = new T.Color(i % 5 === 0 ? 0xffbe66 : i % 3 === 0 ? 0xff4b0d : 0x504551);
    emberColors.set([c.r, c.g, c.b], i * 3);
  }
  dust.setAttribute('position', new T.BufferAttribute(positions, 3));
  dust.setAttribute('color', new T.BufferAttribute(emberColors, 3));
  const embers = new T.Points(
    dust,
    new T.PointsMaterial({
      vertexColors: true,
      size: 0.148,
      map: M.glow,
      transparent: true,
      opacity: 0.88,
      depthWrite: false,
    }),
  );
  embers.frustumCulled = false;
  scene.add(embers);
  function resize() {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setPixelRatio(
      Math.min(window.devicePixelRatio, 1.55, Math.sqrt(2950000 / (innerWidth * innerHeight))),
    );
    renderer.setSize(innerWidth, innerHeight, false);
  }
  resize();
  window.addEventListener('resize', resize);
  const smoke = [0x995456, 0x393547, 0x8e5147, 0xf2a783].map((hex) => new T.Color(hex));
  function render(t, p, look) {
    const { s, progress } = p;

    motion(t, p, look);
    eruption(t, p);
    cloud(t, p, camera);
    hazards(t, p);
    chasms(t, p);
    mines(t, p);
    shaft(t, p);
    blast(t, p, camera);
    skyCourse(t, p);
    const { x: X, y: Y } = camera.position;
    const skyOpenness = openSky(s);
    scene.fog.density =
      0.0107 - 0.0066 * skyOpenness + (p.status === 'ready' ? 0 : Math.max(0, 1 - p.remaining / 18)) * 0.005;
    const flash = atmosphere(t, p, camera);
    const canyon = T.MathUtils.smoothstep(s, 535, 620) * (1 - T.MathUtils.smoothstep(s, 1115, 1190));
    sun.intensity = 2.84 - 1.42 * canyon + flash * 0.6;
    rim.intensity = 1.03 + 0.35 * canyon + flash * 1.85;
    hemi.intensity = 1.53 - 0.29 * canyon + flash * 0.28;
    const ease = (a, b) => T.MathUtils.smoothstep(s, a, b);
    const mine = ease(775, 817) * (1 - ease(953, 993));
    const shore = ease(1830, 1930);
    const forest = ease(1320, 1380) * (1 - shore);
    scene.fog.color.copy(smoke[0]).lerp(smoke[1], mine).lerp(smoke[2], forest).lerp(smoke[3], shore);
    const blend = (v, a, b, c) => v + (a - v) * mine + (b - v) * forest + (c - v) * shore;
    scene.fog.density =
      blend(scene.fog.density - 0.0047 * (1 - ease(-140, 0)), 0.017, 0.0145, 0.0031) +
      p.ash * (p.stable ? 0.002 : 0.006);
    scene.fog.color.lerp(smoke[1], p.ash * 0.53);
    sun.intensity = blend(sun.intensity, 0.32, 1.65, 2.5);
    hemi.intensity = blend(hemi.intensity, 0.8, 1.15, 1.8);
    rim.intensity = blend(rim.intensity, 0.44, 1.2, 1.35);
    const black = ease(1550, 1695) * (1 - ease(1800, 1860));
    const flare = ease(1810, 1870) * (1 - ease(1950, 2180));
    const dim = p.secret
      ? 0.72 * ease(1040, 1080) * (1 - ease(1310, 1360))
      : black * (p.stable ? 0.42 : 0.72);
    scene.fog.color.lerp(dusk, dim).lerp(fire, 0.48 * flare);
    scene.fog.density += dim * 0.005;
    sun.intensity = sun.intensity * (1 - dim) + flare * 2;
    hemi.intensity *= 1 - 0.76 * dim;
    rim.intensity += flare * 0.8;
    const heat = level.rivers.find((r) => Math.abs(s - r) < 26);
    const zone = heat !== undefined ? 1 - Math.abs(heat - s) / 26 : 0;
    bounce.position.set(X + 2, Y + 1, heat !== undefined ? -heat : -s - 4);
    bounce.intensity = (zone * 135 + dim * 33 + flare * 52) * (1 + 0.08 * Math.sin(t * 21));
    embers.visible = shore < 0.9;
    for (const region of regions) region(t, p, camera);
    sky(t, camera, Math.max(0, s / level.length), flash);
    M.lava.uniforms.clock.value = t;
    const behind = p.rear || p.cause || (p.trick && p.cameraMode === 'eyes') ? 175 : 21;
    for (const { start, group } of chunks)
      group.visible =
        (!p.free || start >= 0) && start + len > s - behind && start < s + 222 + skyOpenness * 144;
    for (const { o, c, y, ring, baseGlow } of bindings) {
      const d = o.s - s;
      if (d < -behind || d > 230 + skyOpenness * 144) continue;
      if (o.kind === 'rock' || o.kind === 'crate') {
        // Sink the struck boulder quickly so the rider never gets trapped inside it.
        const impact = p.items[o.sorted].impact;
        c.position.y = impact === undefined ? y : y - 11 * Math.min(1, (p.elapsed - impact) * 10);
        c.visible = d >= -o.r || (behind > 21 && impact === undefined);
      } else if (!ring) {
        c.visible = baseGlow.visible = !p.items[o.sorted].done;
        c.rotation.y = t * 1.9 + o.s;
        c.position.y = y + 0.114 * Math.sin(t * 3.5 + o.s * 0.14);
      } else {
        c.visible = d >= -3 && !p.items[o.sorted].done;
        c.position.y = y + 1.25 + Math.min(180, Math.max(0, d - 9) ** 1.72 * 0.039);
        c.rotation.set(t * 1.4, t * 2, 0);
        ring.material.color.setHex(Math.sin(t * 15) > 0 ? 0xff3611 : 0xffae33);
      }
    }
    for (let i = 0; i < count; i++) {
      const j = i * 3;
      positions[j] = X + (((i * 3.73) % 37) - 18.5) + Math.sin(i * 37.31 + t * 0.87) * 3;
      positions[j + 1] = Y + ((i * 17.61 + t * (i % 3 === 0 ? 1.5 : 0.44)) % 21) - 8;
      positions[j + 2] = -s - 42 + ((s + i * 137.56 + t * 2.7) % 65);
    }
    dust.attributes.position.needsUpdate = true;
    renderer.render(scene, camera);
  }
  events.forEach((o, i) => (o.sorted = i));
  return { render, renderer };
}
