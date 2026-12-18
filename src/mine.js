import * as T from 'three';
import { center, elevation } from './course.js';
import { collapseAt, mineOffset } from './routes.js';
import { paint, random } from './surfaces.js';

// A weathered service deck. The texture covers one 9.5 m track for every
// eight metres of travel, so the bed joins cleanly between sections.
function trackTexture() {
  const rand = random(918);
  const texture = paint(1024, (g, n) => {
    const rect = (c, x, y, w, h) => {
      g.fillStyle = c;
      g.fillRect(x, y, w, h);
    };
    rect('#201e27', 0, 0, n, n);
    for (let i = 0; i < 8; i++) {
      const y = i * 128;
      for (let j = 0; j < 4; j++) {
        const x = 256 * j;
        rect(rand() > 0.5 ? '#625962' : '#645d66', x + 2, y + 2, 252, 124);
        rect('#978a7f', x + 3, y + 3, 250, 2);
        for (let k = 0; k < 4; k++) {
          const bx = x + 12 + (k & 1) * 232,
            by = y + 12 + (k >> 1) * 104;
          rect('#27212c', bx - 4, by - 4, 8, 8);
          rect('#a79a94', bx - 3, by - 3, 6, 3);
        }
        for (let a = 1; a < 6; a++)
          for (let b = 1; b < 11; b++) {
            g.save();
            g.translate(x + b * 24 - 4, y + a * 21);
            g.rotate((a + b) % 2 ? 0.79 : -0.79);
            rect('#383743', -6, -1, 12, 4);
            rect('#817675', -6, -2, 12, 2);
            g.restore();
          }
      }
    }
    for (let side of [-1, 1]) {
      g.save();
      g.translate(512, 0);
      g.scale(side, 1);
      rect('#362f33', 356, 0, 156, n);
      rect('#ff9026', 346, 0, 5, n);
      for (let y = 0; y < n; y += 16) rect('#131320', 361, y, 83, 10);
      for (let y = -64; y < n; y += 64) {
        g.fillStyle = '#ffae37';
        g.beginPath();
        g.moveTo(455, y);
        g.lineTo(503, y + 32);
        g.lineTo(503, y + 63);
        g.lineTo(455, y + 31);
        g.fill();
      }
      rect('#211e26', 157, 0, 39, n);
      rect('#a65023', 161, 0, 31, n);
      rect('#bda688', 169, 0, 15, n);
      for (let y = 0; y < n; y += 64) rect('#352e34', 151, y, 52, 10);
      for (const y of [216, 728]) {
        g.fillStyle = '#ffaf42';
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(94, y + 45);
        g.lineTo(94, y + 65);
        g.lineTo(0, y + 20);
        g.fill();
      }
      g.restore();
    }
    const pixels = g.getImageData(0, 0, n, n);
    for (let i = 0; i < pixels.data.length; i += 4) {
      const noise = (rand() - 0.5) * 36;
      for (let k = 0; k < 3; k++) pixels.data[i + k] += noise;
    }
    g.putImageData(pixels, 0, 0);
  });
  texture.wrapT = T.RepeatWrapping;
  return texture;
}

function bridge(scene, r, materials) {
  const { start, end, final } = r;
  const X = (s) => center(s) + (final ? 0 : mineOffset(r, s));
  const root = new T.Group();
  scene.add(root);
  const pieces = [];
  const tmp = new T.Object3D();
  const steel = 0x453944,
    rust = 0xaa4320,
    dark = 0x282534,
    gold = 0xff8319,
    white = 0xffecad;
  const points = [],
    uvs = [],
    indices = [],
    shades = [];
  const abutment = final ? start + 65 : end;
  const span = final ? 5 : 4;
  const strip = (a, b, side) => {
    const startVertex = points.length / 3;
    const origin = new T.Vector3(X((a + b) / 2) + side * 4.75, elevation((a + b) / 2), -(a + b) / 2);
    const piece = { origin, side, a, first: startVertex, pose: new T.Matrix4() };
    pieces.push(piece);
    const half = side * 4.75;
    // Beams spanning stations use the actual vector between their endpoints,
    // keeping the transverse members horizontal even across sharp bends.
    const lists = materials.lists;
    function segment(s, x, h, t, y, k, w, d, color, lit = false) {
      const startPt = new T.Vector3(X(s) + x + half, elevation(s) + h, -s);
      const endPt = new T.Vector3(X(t) + y + half, elevation(t) + k, -t);
      const axis = endPt.clone().sub(startPt);
      tmp.position.lerpVectors(startPt, endPt, 0.5);
      tmp.scale.set(w, d, axis.length() + 0.01);
      tmp.up.set(0, Math.abs(axis.y) === axis.length() ? 0 : 1, Math.abs(axis.y) === axis.length() ? 1 : 0);
      tmp.lookAt(endPt);
      tmp.updateMatrix();
      lists[lit ? 1 : 0].push({ mat: tmp.matrix.clone(), color, piece });
    }
    function bar(s, x, h, y, k, w, d, c, lit = false) {
      segment(s, x, h, s, y, k, w, d, c, lit);
    }
    const count = Math.ceil((b - a) * 2);
    for (let j = 0; j <= count; j++) {
      const s = a + ((b - a) * j) / count;
      const shade = 0.83 + 0.11 * Math.cos(((s - start) * Math.PI) / 4);
      for (let sign of [-1, 1]) {
        points.push(X(s) + half + sign * 4.75, elevation(s), -s);
        uvs.push((sign + 1) / 2, (s - start) / 8);
        shades.push(shade, shade, shade);
      }
      const i = startVertex + j * 2;
      if (j) indices.push(i - 2, i - 1, i, i, i - 1, i + 1);
    }
    piece.last = points.length / 3;
    bar(a, -4.85, -0.35, 4.85, -0.35, 0.41, 0.58, rust);
    for (const dir of [-1, 1]) {
      const rail = dir * 4.68;
      const along = (x, h, h2, w, d, c, lit = false) => segment(a, x, h, b, x, h2, w, d, c, lit);
      along(dir * 1.64, 0.055, 0.055, 0.2, 0.15, 0xbfb5ac);
      along(dir * 1.64, 0.144, 0.144, 0.095, 0.028, 0xffc056, true);
      along(rail, -0.4, -0.4, 0.41, 0.76, steel);
      along(rail, -2.62, -2.62, 0.24, 0.3, rust);
      along(rail, -0.5, -2.6, 0.24, 0.21, steel);
      along(rail, -2.6, -0.5, 0.24, 0.21, steel);
      if (final && side !== dir) continue;
      bar(a, rail, -0.3, rail, 1.12, 0.18, 0.18, rust);
      along(rail, 1.03, 1.03, 0.12, 0.12, steel);
      along(rail, 0.52, 0.52, 0.07, 0.07, dark);
      along(rail, 0.15, 0.15, 0.14, 0.14, gold, true);
      bar(a, rail, 0.91, rail, 1.21, 0.23, 0.23, white, true);
      if (final) {
        // Tall trusses remain visible above the convex lip. Each half of a
        // portal goes with its own deck segment as the centre seam splits.
        const inward = -dir * 4.75;
        const top = 14.5;
        const x = dir * 4.5;
        bar(a, x, -2.62, x, top + 0.5, 0.8, 0.86, steel);
        bar(a, x * 0.9, 2, x * 0.9, top, 0.18, 0.84, gold, true);
        along(x, top, top, 0.94, 0.9, rust);
        along(x, top - 5, top - 5, 0.51, 0.5, steel);
        along(x, 1, top - 5, 0.56, 0.52, steel);
        if ((a - start) % 10 === 0) {
          bar(a, x, top, inward, top, 1.05, 1.1, rust);
          bar(a, x, top - 6, 0, top, 0.71, 0.87, steel);
          bar(a, x, top - 2, inward, top - 2, 0.44, 0.49, steel);
          for (let n = 0; n < 5; n++) {
            const l = x - n * dir * 1.84;
            bar(a, l, top, l - dir * 1.84, top - 2, 0.25, 0.25, steel);
          }
          bar(a, dir * 2, top - 2.44, -dir * 3.1, top - 2.44, 0.32, 0.5, white, true);
          bar(a, x, top + 0.5, x, top + 1.6, 0.62, 0.64, 0xff3610, true);
        }
        continue;
      }
      const bay = (a - start) / span;
      // Alternate covered galleries with open sections exposing the caldera.
      const gallery =
        r.side < 0
          ? (bay >= 11 && bay < 23) || (bay >= 49 && bay < 63)
          : (bay >= 6 && bay < 13) || (bay >= 31 && bay < 53) || (bay >= 66 && bay < 72);
      if (gallery || bay % 10 === 2) {
        const x = dir * 4.85;
        bar(a, x, -2.6, x, 9.95, 0.59, 0.65, steel);
        bar(a, x, 8.7, dir * 2.85, 10.05, 0.42, 0.49, rust);
        bar(a, x, 1.65, x, 3.8, 0.72, 0.72, rust);
        bar(a, x, 2.1, x, 2.53, 0.76, 0.76, white, true);
        bar(a, x, 5.25, x, 5.35, 0.68, 0.68, gold, true);
        bar(a, dir * 4.65, 8.44, dir * 3.04, 9.61, 0.12, 0.19, gold, true);
        if (dir > 0) {
          bar(a, -5.24, 10.15, 5.24, 10.15, 0.85, 0.82, steel);
          bar(a, -1.7, 9.61, 1.7, 9.61, 0.27, 0.25, white, true);
        }
        if (gallery) {
          along(x, 9.9, 9.9, 0.45, 0.65, rust);
          along(dir * 2.45, 10.66, 10.66, 5.4, 0.41, dark);
          along(x, 6.1, 6.1, 0.38, 0.65, rust);
          along(x, 2.7, 9.9, 0.43, 0.45, steel);
          along(dir * 4.52, 6, 6, 0.12, 0.19, gold, true);
        }
      }
      if (bay % 8 === 4) {
        for (let i = 0; i < 11; i++) {
          const h = -2.6 - i * 10,
            x = dir * (4 + i * 0.44);
          bar(a, x, h, x + dir * 0.44, h - 10, 1.42, 1.13, steel);
          bar(a, x, h, -x - dir * 0.44, h - 10, 0.6, 0.54, rust);
          if (dir > 0) bar(a, -x, h, x, h, 1, 0.75, dark);
        }
      }
    }
  };
  for (let a = start; a < abutment; a += span) {
    for (const side of final ? [-1, 1] : [0]) strip(a, Math.min(abutment, a + span), side);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
  geo.setAttribute('color', new T.Float32BufferAttribute(shades, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  const deck = new T.Mesh(geo, materials.deck);
  root.add(deck);
  const batches = materials.lists.map((list, i) => {
    const mesh = new T.InstancedMesh(materials.unit, i ? materials.light : materials.metal, list.length);
    list.forEach(({ mat, color }, j) => {
      mesh.setMatrixAt(j, mat);
      mesh.setColorAt(j, new T.Color(color));
    });
    root.add(mesh);
    return { mesh, list };
  });
  if (final) {
    deck.frustumCulled = false;
    for (const { mesh } of batches) mesh.frustumCulled = false;
  }
  const identity = new T.Matrix4(),
    delta = new T.Matrix4(),
    v = new T.Vector3();
  let last = -1;
  return (p) => {
    root.visible = p.s >= start - 230 && p.s <= abutment + 185;
    if (!root.visible) return;
    // The deck gives way just behind the rider. Each beam is attached to
    // its original piece, so retries restore all supports as well as the road.
    const u = final
      ? T.MathUtils.clamp((p.s - collapseAt) / 72, 0, 1)
      : p.bridges & (1 << r.id)
        ? T.MathUtils.clamp(p.s - start - 5, 0, end - start + 46)
        : 0;
    if (u === last) return;
    last = u;
    // A chain failure travels from the far span to the lip. Each half
    // separates independently, then tumbles toward the sea under gravity.
    for (const { origin, a, side, first, last, pose } of pieces) {
      const f = final
        ? T.MathUtils.clamp((u - (1 - (a - start) / 65) * 0.42 - (side > 0 ? 0.09 : 0)) * 2.2, 0, 1)
        : T.MathUtils.clamp((u - a + start) / 40, 0, 1);
      if (!final && f === 0 && pose.equals(identity)) continue;
      const drop = f * f;
      tmp.position.copy(origin);
      tmp.position.y -= drop * (47 + 17 * Math.cos(a));
      tmp.position.x += side * (11 * f + drop * 8);
      tmp.rotation.set(f * ((a % 7) - 3) * 0.51, f * side * 0.68, -side * (1.9 + 0.43 * Math.sin(a)) * f);
      tmp.scale.setScalar(1);
      tmp.updateMatrix();
      pose.multiplyMatrices(tmp.matrix, delta.makeTranslation(-origin.x, -origin.y, -origin.z));
      for (let j = first; j < last; j++) {
        v.fromArray(points, 3 * j).applyMatrix4(pose);
        geo.attributes.position.setXYZ(j, v.x, v.y, v.z);
      }
    }
    geo.attributes.position.needsUpdate = true;
    if (final) geo.computeVertexNormals();
    for (const { mesh, list } of batches) {
      list.forEach(({ mat, piece }, j) => mesh.setMatrixAt(j, delta.multiplyMatrices(piece.pose, mat)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  };
}

export function createMines(scene, M, level) {
  const deck = new T.MeshStandardMaterial({
    map: trackTexture(),
    metalness: 0.29,
    roughness: 0.65,
    vertexColors: true,
    side: T.DoubleSide,
  });
  const metal = new T.MeshStandardMaterial({ roughness: 0.71, metalness: 0.4 });
  const light = new T.MeshBasicMaterial();
  const unit = new T.BoxGeometry();
  const bridges = level.rifts.map((r) => bridge(scene, r, { unit, deck, metal, light, lists: [[], []] }));
  return (t, p) => {
    for (const update of bridges) update(p);
  };
}
