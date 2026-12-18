import * as T from 'three';

// Ashboard parts are drawn in millimetres. Bake each rigid joint as one hull
// instead of adding a draw call for every bolt, ridge and strap.
const rubber = 0x14141b,
  coal = 0x24242f,
  carbon = 0x30313e,
  knit = 0x393844,
  graphite = 0x525364,
  steel = 0x888a9b,
  alloy = 0xbcbcc4,
  white = 0xffedd2,
  orange = 0xff5715,
  oxide = 0x972d12,
  ice = 0x60fff8;
function frame(x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
}
function geometry() {
  const pos = [],
    rgb = [];
  function face(p, c) {
    const color = new T.Color(c);
    for (let i = 2; i < p.length; i++) {
      for (const v of [p[0], p[i - 1], p[i]]) {
        pos.push(v.x * 0.001, v.y * 0.001, v.z * 0.001);
        rgb.push(color.r, color.g, color.b);
      }
    }
  }
  function loft(m, c, rings) {
    let prev;
    for (const [z, x, y, w, h, cut = 0.23] of rings) {
      const a = w / 2,
        b = h / 2,
        k = Math.min(w, h) * cut;
      const row = [
        [a, b - k],
        [a - k, b],
        [-a + k, b],
        [-a, b - k],
        [-a, -b + k],
        [-a + k, -b],
        [a - k, -b],
        [a, -b + k],
      ].map(([u, v]) => new T.Vector3(x + u, y + v, z).applyMatrix4(m));
      if (prev) {
        for (let i = 0; i < 8; i++) {
          const j = (i + 1) % 8;
          face([prev[i], prev[j], row[j], row[i]], c);
        }
      } else face([...row].reverse(), c);
      prev = row;
    }
    face(prev, c);
  }
  function plate(m, c, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0) {
    const mat = m.clone().multiply(frame(x, y, z, rx, ry, rz));
    const b = Math.min(w, h, d) * 0.13;
    loft(mat, c, [
      [-d * 0.5, 0, 0, w - b * 2, h - b * 2],
      [-d * 0.5 + b, 0, 0, w, h],
      [d * 0.5 - b, 0, 0, w, h],
      [d * 0.5, 0, 0, w - b * 2, h - b * 2],
    ]);
  }
  function stud(m, x, y, z, r = 6) {
    for (const [col, rad, dy] of [
      [alloy, r, 0],
      [rubber, r * 0.46, 1],
    ]) {
      const pts = [];
      for (let j = 0; j < 6; j++) {
        const a = (-j * Math.PI) / 3;
        pts.push(new T.Vector3(x + Math.sin(a) * rad, y + dy, z - Math.cos(a) * rad).applyMatrix4(m));
      }
      face(pts.reverse(), col);
    }
  }
  function mesh(mat) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.computeVertexNormals();
    return new T.Mesh(g, mat);
  }
  return { face, loft, plate, stud, mesh };
}

function shapeBoard(g, lamp) {
  const origin = frame(),
    { plate, stud, face } = g;
  // A spoon nose, a narrow waist and the shorter, kicked-up tail.
  const stations = [
    [-1025, 76, 151],
    [-1000, 139, 125],
    [-957, 186, 87],
    [-900, 213, 53],
    [-824, 220, 28],
    [-705, 215, 11],
    [-480, 200, 5],
    [-260, 188, 7],
    [0, 183, 12],
    [274, 189, 7],
    [478, 199, 5],
    [720, 213, 12],
    [863, 216, 31],
    [955, 190, 67],
    [995, 148, 91],
    [1025, 78, 112],
  ];
  function edge([z, w, y], u, dy) {
    return new T.Vector3(u * w, y + dy, z);
  }
  function band(builder, c, a, b, left, right, dy = 0) {
    builder.face([edge(a, left, dy), edge(b, left, dy), edge(b, right, dy), edge(a, right, dy)], c);
  }
  for (let i = 1; i < stations.length; i++) {
    const a = stations[i - 1],
      b = stations[i];
    band(g, coal, a, b, -1, 1);
    band(g, rubber, a, b, 1, -1, -39);
    for (const side of [-1, 1]) {
      const ranges = [
        [-39, -34, steel],
        [-34, -26, rubber],
        [-26, -17, oxide],
        [-17, -10, orange],
        [-10, 0, graphite],
      ];
      for (const [y0, y1, c] of ranges) {
        const q = [edge(a, side, y0), edge(a, side, y1), edge(b, side, y1), edge(b, side, y0)];
        face(side === 1 ? q : q.reverse(), c);
      }
      function rail(builder, c, u, v, h = 1) {
        band(builder, c, a, b, side === 1 ? u : -v, side === 1 ? v : -u, h);
      }
      rail(g, alloy, 0.967, 1);
      rail(g, orange, 0.89, 0.953);
      rail(lamp, ice, 0.826, 0.85);
      rail(g, graphite, 0.78, 0.797);
      if (i < 6 || i > 10) {
        rail(g, orange, 0.4, 0.746);
        rail(g, white, 0.58, 0.613, 2);
        rail(g, oxide, 0.42, 0.49, 2);
      }
    }
    if (i === 1 || i === 15) band(g, white, a, b, -0.79, 0.79, 3);
  }
  for (const [z, w, h] of [stations[0], stations.at(-1)]) plate(origin, rubber, 0, h - 18, z, 2 * w, 42, 12);
  for (const sign of [-1, 1]) {
    // Boot-independent deck details. Leave clearance for both binding discs.
    const tip = frame(0, 14, sign * 699, 0.125, sign === 1 ? Math.PI : 0);
    for (const side of [-1, 1]) {
      for (let j = 0; j < 4; j++) {
        plate(tip, coal, side * 123, 11, -94 + j * 22, 59, 3, 7, 0, side * 0.54);
      }
      plate(tip, steel, side * 156, 15, 37, 17, 14, 198);
      for (const z of [-45, 115]) stud(tip, side * 156, 23, z, 6);
      // White mountain emblem in a recessed graphite nose plate.
      plate(tip, white, side * 27, 18, -28, 20, 7, 106, 0, side * 0.58);
      plate(tip, orange, side * 17, 20, 6, 9, 7, 62, 0, side * 0.57);
      for (const z of [111, 130, 149]) plate(tip, orange, side * 35, 23, z, 78, 7, 10, 0, -side * 0.37);
    }
    plate(tip, carbon, 0, 8, 2, 151, 12, 175);
    plate(tip, rubber, 0, 16, 53, 115, 8, 28);
    for (let k = -2; k <= 2; k++) lamp.plate(tip, ice, 19 * k, 21, 53, 13, 3, 17, 0, 0.26);
    // Traction pad, interrupted diamond ribs and centre splice.
    for (let i = 0; i < 6; i++)
      plate(origin, carbon, sign * 61, 14, -116 + 44 * i, 102, 7, 15, 0, -sign * 0.33);
    plate(origin, graphite, sign * 154, 14, 0, 19, 10, 393);
    for (const z of [-158, 0, 158]) stud(origin, sign * 154, 20, z, 6);
  }
  plate(origin, orange, 0, 14, 0, 9, 5, 316);
}

// Boots point along local -Z. The cuff and shin pivot above the fixed sole.
function shoe(g, base) {
  const { plate, loft, stud } = g;
  plate(base, rubber, 0, 19, 0, 165, 25, 342);
  plate(base, steel, 0, 32, 0, 154, 6, 324);
  for (let s of [-1, 1]) {
    plate(base, graphite, s * 83, 45, 0, 17, 42, 273);
    plate(base, orange, s * 83, 64, 30, 18, 8, 178);
    for (let z of [-117, 103]) stud(base, s * 83, 68, z);
  }
  loft(base, rubber, [
    [-162, 0, 58, 87, 26],
    [-132, 0, 52, 136, 35],
    [114, 0, 53, 131, 37],
    [149, 0, 62, 114, 31],
  ]);
  loft(base, carbon, [
    [-153, 0, 81, 91, 36],
    [-120, 0, 85, 136, 60],
    [-30, 0, 96, 132, 88],
    [35, 0, 120, 139, 120],
    [136, 0, 117, 131, 116],
  ]);
  plate(base, oxide, 0, 108, -124, 103, 23, 41, 0.37);
  for (let i = 0; i < 5; i++) plate(base, graphite, 0, 120 + i * 6, -91 + 18 * i, 84, 10, 8, 0.35);
  for (let z of [-100, -4]) {
    plate(base, rubber, 0, z === -100 ? 123 : 156, z, 155, 25, 30, 0.28);
    plate(base, orange, 0, z === -100 ? 138 : 171, z, 122, 8, 19, 0.28);
    plate(base, steel, 47, z === -100 ? 143 : 176, z, 27, 17, 32, 0.28);
    for (let s of [-1, 1]) plate(base, coal, s * 74, z === -100 ? 90 : 108, z, 14, z === -100 ? 67 : 99, 34);
  }
  plate(base, coal, 0, 143, 145, 143, 195, 30, 0.14);
  plate(base, orange, 0, 227, 156, 132, 31, 31, 0.14);
}
function armor(lower, upper) {
  // Segment-local +Y points up the leg. The kneecap faces local -Z.
  const up = frame(0, 0, 0, -Math.PI / 2),
    axis = frame();
  lower.loft(up, coal, [
    [-61, 0, 0, 105, 107],
    [22, 0, 0, 140, 142],
    [132, 0, -8, 158, 168],
    [198, 0, -8, 169, 179],
    [272, 0, 3, 149, 150],
    [372, 0, 0, 147, 155],
    [430, 0, 0, 142, 146],
  ]);
  for (let [y, col, w, h] of [
    [54, oxide, 164, 37],
    [82, steel, 170, 15],
    [115, rubber, 175, 41],
    [167, orange, 172, 40],
    [207, rubber, 178, 34],
    [268, knit, 160, 20],
    [294, carbon, 155, 13],
    [320, knit, 163, 18],
  ]) {
    lower.plate(axis, col, 0, y, 0, w, h, w + 8);
  }
  lower.loft(up, graphite, [
    [1, 0, 65, 58, 30],
    [52, 0, 79, 105, 48],
    [164, 0, 84, 116, 52],
    [237, 0, 65, 83, 43],
  ]);
  for (let k = 0; k < 4; k++) lower.plate(axis, rubber, 0, 84 + 17 * k, -109, 65, 9, 7);
  for (let s of [-1, 1]) {
    lower.plate(axis, orange, s * 83, 164, -19, 16, 130, 67, -0.17);
    lower.plate(axis, steel, s * 81, 350, 2, 20, 100, 81, 0.24);
    lower.plate(axis, oxide, s * 84, 420, 0, 27, 73, 78);
  }
  // Armoured knee and impact annulus.
  for (const [c, r, y, z] of [
    [rubber, 194, 391, -9],
    [carbon, 177, 414, -30],
    [orange, 151, 426, -43],
    [graphite, 124, 438, -43],
  ]) {
    lower.loft(up, c, [
      [y - 64, 0, -z, r * 0.7, r * 0.65],
      [y - 26, 0, -z, r, r],
      [y + 23, 0, -z, r * 0.89, r * 0.91],
      [y + 51, 0, -z, r * 0.64, r * 0.54],
    ]);
  }
  for (let s of [-1, 1]) {
    lower.plate(axis, white, s * 19, 486, -42, 10, 10, 62, 0, s * 0.6);
    lower.stud(axis, s * 62, 468, -45, 5);
  }
  upper.loft(up, knit, [
    [-35, 0, 0, 134, 137],
    [55, 0, 0, 153, 167],
    [247, 0, 0, 188, 197],
    [409, 0, 0, 186, 172],
    [495, 0, 0, 166, 141],
  ]);
  for (let i = 0; i < 4; i++)
    upper.plate(axis, i % 2 ? carbon : coal, 0, 66 + i * 29, 0, 163 + i * 5, 14, 174 + i * 3, 0.05 * i);
  upper.plate(axis, rubber, 0, 180, 0, 194, 41, 194);
  upper.plate(axis, orange, 0, 182, 0, 196, 11, 196);
  upper.plate(axis, carbon, 0, 273, -94, 124, 191, 42);
  // Expedition harness with reflective webbing and a recessed buckle.
  upper.plate(axis, coal, 0, 386, 0, 208, 64, 200);
  upper.plate(axis, oxide, 0, 387, 0, 211, 37, 206);
  upper.plate(axis, orange, 0, 388, 0, 214, 21, 210);
  upper.plate(axis, graphite, 0, 386, -109, 80, 54, 24);
  upper.plate(axis, rubber, 0, 386, -123, 62, 36, 9);
  for (const s of [-1, 1]) {
    upper.plate(axis, white, s * 10, 386, -129, 8, 21, 5, 0, 0, -s * 0.54);
    upper.plate(axis, orange, s * 48, 303, -115, 7, 93, 7);
    upper.plate(axis, steel, s * 41, 340, -117, 9, 10, 7);
  }
  for (let i = 0; i < 3; i++) upper.plate(axis, graphite, 0, 241 + i * 26, -117, 90, 10, 6);
}

export function createDeck() {
  const root = new T.Group();
  root.name = 'Obsidian / 02';
  const shell = geometry(),
    led = geometry(),
    lower = geometry(),
    upper = geometry();
  shapeBoard(shell, led);
  armor(lower, upper);
  const suit = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.18,
    roughness: 0.65,
    fog: false,
  });
  const lights = new T.MeshBasicMaterial({ vertexColors: true, fog: false });
  const calf = lower.mesh(suit),
    thigh = upper.mesh(suit);
  const legs = [-1, 1].map((side) => {
    const yaw = side < 0 ? -1.03 : -1.85;
    const base = frame(0, 0, side * 0.34 * 1000, 0, yaw);
    shoe(shell, base);
    const shin = calf.clone(),
      top = thigh.clone();
    const pivot = new T.Vector3(0, 141, 55).applyMatrix4(base).multiplyScalar(0.001);
    root.add(shin, top);
    shin.position.copy(pivot);
    return { shin, top, side, pivot, forward: new T.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)) };
  });
  root.add(shell.mesh(suit), led.mesh(lights));
  const harness = geometry();
  const vertical = frame(0, 0, 0, -Math.PI / 2);
  harness.loft(vertical, carbon, [
    [-68, 0, 0, 178, 327],
    [12, 0, 0, 231, 398],
    [125, 0, 0, 240, 404],
  ]);
  harness.plate(frame(), rubber, 0, 48, 0, 254, 68, 416);
  harness.plate(frame(), oxide, 0, 46, 0, 256, 31, 419);
  harness.plate(frame(), graphite, 129, 46, 0, 29, 76, 108);
  harness.plate(frame(), rubber, 143, 45, 0, 12, 48, 72);
  for (const s of [-1, 1]) harness.plate(frame(), orange, 152, 45, s * 13, 8, 34, 10, s * 0.54);
  // Jacket zipper and twin shoulder straps cross the waist under the eyes.
  harness.plate(frame(), coal, 0, 126, 0, 224, 6, 25);
  harness.plate(frame(), steel, 0, 129, 0, 218, 3, 6);
  harness.plate(frame(), orange, 76, 135, 0, 42, 10, 16);
  for (const s of [-1, 1]) {
    harness.plate(frame(), rubber, -2, 130, s * 126, 228, 15, 54);
    harness.plate(frame(), oxide, -2, 139, s * 126, 228, 4, 36);
    harness.plate(frame(), orange, 65, 142, s * 126, 76, 4, 34);
    harness.plate(frame(), graphite, 16, 146, s * 126, 31, 9, 65);
    harness.plate(frame(), steel, 19, 151, s * 126, 9, 4, 55);
  }
  const waist = harness.mesh(suit);
  root.add(waist);
  // Two-link inverse kinematics. Both soles stay locked to the bindings
  // while the knees compress toward the boot toes as the hip drops.
  const up = new T.Vector3(),
    right = new T.Vector3(),
    back = new T.Vector3(),
    basis = new T.Matrix4();
  function orient(mesh, direction, forward) {
    up.copy(direction).normalize();
    right.crossVectors(forward, up).normalize();
    back.crossVectors(right, up);
    mesh.quaternion.setFromRotationMatrix(basis.makeBasis(right, up, back));
  }
  const axis = new T.Vector3(),
    bend = new T.Vector3(),
    joint = new T.Vector3();
  function update(
    time,
    {
      lean = 0,
      boost = 0,
      air = 0,
      brake = 0,
      compress = 0,
      tuck = 0,
      hit = 0,
      rail = 0,
      wall = 0,
      grab = 0,
    } = {},
  ) {
    const squat = Math.min(
      1,
      0.28 * rail +
        0.23 * Math.abs(wall) +
        0.3 * grab +
        0.65 * compress +
        0.65 * tuck +
        0.3 * brake +
        0.21 * boost +
        0.11 * hit +
        0.12 * Math.min(air, 1),
    );
    lights.color.setScalar(0.68 + boost * 0.5 + Math.sin(time * 5) * 0.045);
    waist.position.set(
      -0.198 - 0.036 * brake + 0.046 * lean - 0.075 * wall + 0.038 * rail * Math.sin(time * 7),
      0.924 - 0.202 * squat,
      0.16 + 0.066 * brake,
    );
    for (const { shin, top, pivot, side, forward } of legs) {
      axis.copy(waist.position).sub(pivot);
      axis.y += 0.009 * side * lean;
      axis.z += side * 0.105;
      const length = Math.min(0.907, axis.length());
      axis.normalize();
      const reach = (length * length + 0.416 ** 2 - 0.495 ** 2) / (2 * length);
      bend.copy(forward).addScaledVector(axis, -axis.dot(forward)).normalize();
      joint
        .copy(axis)
        .multiplyScalar(reach)
        .addScaledVector(bend, Math.sqrt(Math.max(0, 0.416 ** 2 - reach ** 2)));
      orient(shin, joint, forward);
      top.position.copy(pivot).add(joint);
      orient(top, axis.multiplyScalar(length).sub(joint), forward);
    }
  }
  update(0, {});
  return { root, update };
}
