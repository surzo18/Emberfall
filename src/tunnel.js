import * as T from 'three';
import { center, elevation, floor } from './course.js';
import { paint, random } from './surfaces.js';

function portalSign() {
  const map = paint(512, (g, w) => {
    g.scale(1, 4);
    g.fillStyle = '#192025';
    g.fillRect(0, 0, w, 128);
    g.fillStyle = '#ffae3c';
    g.fillRect(0, 0, w, 5);
    g.fillRect(0, 123, w, 5);
    for (const dir of [-1, 1]) {
      g.save();
      g.translate(dir < 0 ? 0 : w, 0);
      g.scale(-dir, 1);
      for (let i = 0; i < 3; i++) {
        g.beginPath();
        g.moveTo(6, 14 + i * 36);
        g.lineTo(42, 14 + i * 36);
        g.lineTo(57, 41 + i * 36);
        g.lineTo(21, 41 + i * 36);
        g.fill();
      }
      g.restore();
    }
    g.font = 'italic 900 94px Condensed, sans-serif';
    g.textAlign = 'center';
    g.fillStyle = '#fff0c1';
    g.fillText('BAŇA  07', 256, 100, 352);
  });
  return new T.Mesh(new T.PlaneGeometry(12, 3), new T.MeshBasicMaterial({ map }));
}

// Keep the mine cross-section in station space. The rails, sleepers and
// ceiling all follow the road even where the grade changes under the vault.
export function createTunnel(scene, M, level) {
  const root = new T.Group();
  scene.add(root);
  const rand = random(8017);
  const pt = (s, x, y) => new T.Vector3(center(s) + x, elevation(s) + y, -s);
  const dark = 0x323340,
    steel = 0x786972,
    timber = 0x89503c,
    rust = 0xd16c28;
  const ice = 0xacfbff,
    amber = 0xff9d31;
  const cube = new T.BoxGeometry(),
    stone = new T.IcosahedronGeometry(1, 0);
  stone.setAttribute(
    'color',
    new T.Float32BufferAttribute(new Float32Array(stone.attributes.position.count * 3).fill(1), 3),
  );
  const metal = new T.MeshStandardMaterial({ roughness: 0.72, metalness: 0.18 });
  const lit = new T.MeshBasicMaterial();
  const rock = M.rock.clone();
  rock.side = T.DoubleSide;
  const glow = new T.MeshBasicMaterial({
    map: M.glow,
    transparent: true,
    opacity: 0.59,
    depthWrite: false,
    blending: T.AdditiveBlending,
    side: T.DoubleSide,
  });
  const quad = new T.PlaneGeometry();
  const groups = new Map(),
    tmp = new T.Object3D();
  function batch(geom, mat, col) {
    const key = geom.id + ':' + mat.id;
    if (!groups.has(key)) groups.set(key, { geom, mat, list: [] });
    tmp.updateMatrix();
    groups.get(key).list.push([tmp.matrix.clone(), new T.Color(col)]);
  }
  function block(c, s, x, h, w, y, d, mat = metal, tilt = 0) {
    tmp.position.copy(pt(s, x, h));
    tmp.rotation.set(0, 0, tilt);
    tmp.scale.set(w, y, d);
    batch(mat === glow ? quad : cube, mat, c);
  }
  function beam(c, a, b, w, h, mat = metal) {
    tmp.position.lerpVectors(a, b, 0.5);
    tmp.scale.set(w, h, a.distanceTo(b) + 0.025);
    tmp.lookAt(b);
    batch(cube, mat, c);
  }
  function outcrop(s, x, y, w, h, d) {
    tmp.position.copy(pt(s, x, y));
    tmp.rotation.set(0.3 * rand(), 3 * rand(), 0.32 * rand());
    tmp.scale.set(w, h, d);
    batch(stone, rock, rand() < 0.5 ? 0x716472 : 0x544e58);
  }
  // Fragmented entrance bluff. Extend only the outer buttresses beyond
  // the portal arch, leaving a clear line for a jump off the first ramp.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 90; i++) {
      const radius = rand() * 6 + 2;
      outcrop(803 + rand() * 25, side * (17 + radius + rand() * 30), rand() * 19, radius, 7 + rand() * 14, 8);
    }
    for (let i = 0; i < 30; i++)
      outcrop(808 + rand() * 14, side * rand() * 18, 22 + rand() * 10, 5 + rand() * 7, 4 + rand() * 2, 6);
    for (let i = 0; i < 60; i++) {
      const w = 2 + rand() * 4;
      outcrop(987 + rand() * 50, side * (14 + w + rand() * 12), -0.5, w, 2 + rand() * 9, 5);
    }
  }
  const pos = [],
    tints = [],
    uv = [],
    indices = [];
  const profile = [
    [-9.5, 0],
    [-13.2, 0],
    [-16, 1],
    [-16.1, 4],
    [-16, 8],
    [-15, 12],
    [-12, 15],
    [-7, 17],
    [0, 17.5],
    [7, 17],
    [12, 15],
    [15, 12],
    [16, 8],
    [16.1, 4],
    [16, 1],
    [13.2, 0],
    [9.5, 0],
  ];
  for (let row = 0; row <= 120; row++) {
    const s = 800 + row * 2;
    const gallery = s > 858 && s < 914;
    for (let i = 0; i < profile.length; i++) {
      let [x, h] = profile[i];
      const side = Math.sign(x),
        edge = Math.abs(8 - i);
      if (edge === 8) h = floor(s, x) - elevation(s) - 0.018;
      else if (edge === 7) h = 0.23;
      else {
        x += side * (rand() * 1.5 + (gallery ? 4 : 0));
        h += rand() * 1.7 + (gallery && edge < 5 ? 7 : 0);
      }
      const k = pos.length / 3,
        m = profile.length;
      pos.push(...pt(s, x, h).toArray());
      uv.push(i * 0.56, s / 7);
      const n = 0.22 + 0.17 * rand(),
        heat = (1 + Math.cos(((s - 802) * Math.PI) / 8)) * 0.5;
      tints.push(n + heat * 0.39, n + heat * 0.09, n * 1.5);
      if (row && i && (s <= 988 || edge === 8 || i === 1))
        indices.push(k - m - 1, k - m, k, k - m - 1, k, k - 1);
    }
  }
  const geo = new T.BufferGeometry();
  for (const [key, data, size] of [
    ['position', pos, 3],
    ['color', tints, 3],
    ['uv', uv, 2],
  ])
    geo.setAttribute(key, new T.Float32BufferAttribute(data, size));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  root.add(new T.Mesh(geo, rock));
  const sign = portalSign();
  sign.position.copy(pt(801, 0, 12.9));
  root.add(sign);
  block(dark, 802, 0, 12.9, 27, 3.8, 1.9);
  for (const side of [-1, 1]) {
    for (const s of [802, 986]) {
      block(steel, s, side * 11.85, 6, 2.1, 14, 2);
      for (let j = 0; j < 10; j++)
        block(
          j % 2 ? dark : amber,
          s - 1.05,
          side * 11.85,
          1.45 + j * 0.76,
          2.13,
          0.73,
          0.11,
          j % 2 ? metal : lit,
          side * 0.28,
        );
    }
    for (let j = 0; j < 120; j++) {
      const s = 800 + j * 2;
      // Side railway and guard rail. Light posts are staggered with the
      // hanging overhead lamps to make speed readable at a glance.
      block(timber, s + 1, side * 11.72, 0.35, 3.77, 0.25, 0.44);
      for (const x of [10.84, 12.6])
        beam(steel, pt(s, side * x, 0.53), pt(s + 2, side * x, 0.53), 0.14, 0.24);
      beam(dark, pt(s, side * 9.98, 0.96), pt(s + 2, side * 9.98, 0.96), 0.18, 0.24);
      if (j % 2 === 0) {
        block(steel, s, side * 9.98, 0.69, 0.19, 1.5, 0.21);
        block(amber, s, side * 9.98, 1.38, 0.26, 0.18, 0.25, lit);
      }
      const w = 0.08 + 0.72 * rand();
      outcrop(s, side * (13 + 2 * rand()), 0.49, w, 0.37 + w, w);
    }
    for (let s = 802; s < 987; s += 8) {
      const hall = s >= 858 && s < 914;
      const x = side * 13.82;
      block(timber, s, x, 6.3, 0.96, 13.3, 1.05);
      block(steel, s, x, 1.7, 1.18, 3.5, 1.22);
      for (const h of [3.2, 6, 10.5, 12]) {
        block(dark, s, x, h, 1.15, 0.42, 1.25);
        block(steel, s - 0.66, x, h, 0.24, 0.24, 0.1);
      }
      if (!hall) {
        beam(timber, pt(s, x, 7.3), pt(s, side * 6.9, 13.45), 0.86, 0.94);
        beam(steel, pt(s, x, 6.9), pt(s + 8, x, 11.3), 0.45, 0.42);
        block(dark, s, x, 4.2, 1.36, 1.72, 1.45);
        block(amber, s - 0.76, x, 4.2, 0.83, 1.14, 0.11, lit);
        block(amber, s - 0.97, x, 4.2, 9, 10, 1, glow);
      } else {
        block(rust, s, x, 9.3, 1.04, 18.86, 0.89);
        for (let i = 0; i < 4; i++) beam(steel, pt(s, x, i * 4.5), pt(s + 8, x, (i + 1) * 4.5), 0.32, 0.42);
        block(ice, s, x, 5.3, 1.14, 3.5, 0.98, lit);
        block(0x20bfff, s - 0.8, x, 6, 12, 16, 1, glow);
      }
      if (s >= 986) continue;
      for (const y of [6, 12.3]) beam(dark, pt(s, x, y), pt(s + 8, x, y), 0.51, 0.59);
      for (let i = 0; i < 4; i++) {
        const cable = (j) => pt(s + 2 * j, side * 12.7, 8.5 - 0.89 * Math.sin(j * 0.785));
        beam(dark, cable(i), cable(i + 1), 0.115, 0.115);
      }
    }
    // Ore wagons, with a steel lip, flared hopper, undercarriage and load.
    for (const base of side > 0 ? [827, 832, 890, 938, 943, 948] : [816, 871, 876, 915, 966, 971]) {
      const x = side * 11.72;
      block(dark, base, x, 1.4, 2.49, 0.42, 4.28);
      block(timber, base, x, 2.48, 2.61, 1.94, 3.86);
      for (const h of [1.73, 3.48]) block(steel, base, x, h, 2.95, 0.16, 4.15);
      for (const dir of [-1, 1]) {
        block(rust, base, x + dir * 1.32, 2.54, 0.23, 1.87, 4, metal, -dir * 0.18);
        for (const z of [-1.25, 1.25]) {
          const ax = x + dir * 0.94;
          block(dark, base + z, ax, 1, 0.53, 0.9, 0.93);
          block(steel, base + z, x + dir * 1.47, 2.49, 0.17, 2, 0.19, metal, -dir * 0.18);
        }
      }
      for (let j = 0; j < 8; j++)
        outcrop(base + rand() * 2.2 - 1.1, x + rand() - 0.5, 3.6, 0.89, 0.49 + rand() * 0.63, 0.79);
      for (const dir of [-1, 1]) block(0xff3519, base - 1.99, x + dir * 0.95, 2.9, 0.27, 0.25, 0.15, lit);
    }
  }
  for (let s = 802; s < 987; s += 8) {
    const high = s >= 858 && s < 914;
    const h = high ? 18.4 : 13;
    block(timber, s, 0, h, 28, 1.12, 1);
    if (high) {
      block(steel, s, 0, h - 2, 28, 0.46, 0.74);
      for (let i = -14; i < 14; i += 2) beam(rust, pt(s, i, h), pt(s, i + 2, h - 2), 0.37, 0.37);
    }
    if (s === 802) continue;
    const y = high ? h - 3 : h - 1;
    block(dark, s, 0, y, 5.5, 0.61, 1.3);
    block(high ? amber : ice, s - 0.71, 0, y - 0.21, 4.41, 0.23, 0.49, lit);
    block(high ? amber : 0x7ae1ff, s - 1, 0, y - 0.4, 18, 8, 1, glow);
  }

  for (const { geom, mat, list } of groups.values()) {
    const mesh = new T.InstancedMesh(geom, mat, list.length);
    list.forEach(([matrix, color], i) => {
      mesh.setMatrixAt(i, matrix);
      mesh.setColorAt(i, color);
    });
    root.add(mesh);
  }
  const broken = new T.InstancedMesh(cube, metal, 30);
  broken.frustumCulled = false;
  root.add(broken);
  const lights = [new T.PointLight(0xff8122, 0, 22, 1.6), new T.PointLight(0x71d9ff, 0, 28, 1.6)];
  scene.add(...lights);
  for (let j = 0; j < 30; j++) broken.setColorAt(j, new T.Color(j % 15 === 0 ? timber : steel));
  return (t, p) => {
    const s = p.s;
    root.visible = s > 520 && s < 1225;
    if (!root.visible) {
      lights[0].intensity = lights[1].intensity = 0;
      return;
    }
    const active = T.MathUtils.smoothstep(s, 788, 818) * (1 - T.MathUtils.smoothstep(s, 968, 997));
    const side = Math.cos((s - 814) * 0.063);
    lights[0].position.copy(pt(s + 8, side * 10, 4));
    lights[1].position.copy(pt(s + 10, 0, 9));
    lights[0].intensity = active * 65;
    lights[1].intensity = active * (49 + (p.stable ? 0 : Math.cos(t * 9) * 7));
    // A fractured cross-beam pitches forward as hangers fail. Debris
    // remains high until the player has cleared the whole span.
    for (let j = 0; j < 30; j++) {
      const station = j < 15 ? 852 : 958,
        k = j % 15,
        x = k === 0 ? 0 : (k - 7.5) * 1.6;
      const f = T.MathUtils.clamp((s - station + 38 - k * 0.28) / 42, 0, 1.5);
      const drop = 4.8 * f * f;
      tmp.position.copy(pt(station, x, 15.7 - drop));
      tmp.rotation.set(f * 0.43, k === 0 ? 0 : f * j * 0.58, k === 0 ? 0.12 * f : f * j);
      tmp.scale.set(k === 0 ? 26 : 0.55, k === 0 ? 0.76 : 0.74, k === 0 ? 0.76 : 0.41);
      tmp.updateMatrix();
      broken.setMatrixAt(j, tmp.matrix);
    }
    broken.instanceMatrix.needsUpdate = true;
  };
}
