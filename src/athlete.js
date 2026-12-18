import * as T from 'three';
import { createDeck } from './deck.js';
import { moves } from './freestyle.js';

const black = 0x15141d,
  slate = 0x323340,
  grey = 0x616377,
  white = 0xfff0d7,
  red = 0xc53513,
  orange = 0xff6017,
  amber = 0xffb52b,
  cyan = 0x61fffb;

// Cross sections in millimetres. One vertex-coloured mesh per moving part.
function part(material, build) {
  const pos = [],
    colors = [],
    color = new T.Color();
  function face(c, vertices) {
    color.setHex(c);
    for (let i = 2; i < vertices.length; i++) {
      for (const v of [vertices[0], vertices[i - 1], vertices[i]]) {
        pos.push(v.x / 1000, v.y / 1000, v.z / 1000);
        colors.push(color.r, color.g, color.b);
      }
    }
  }
  function shell(c, rows, n = 10) {
    let prev;
    for (const [y, rx, rz, z = 0, x = 0] of rows) {
      const ring = Array.from({ length: n }, (_, i) => {
        const a = ((i + 0.5) * 2 * Math.PI) / n;
        return new T.Vector3(x + rx * Math.sin(a), y, z + rz * Math.cos(a));
      });
      if (!prev) face(c, [...ring].reverse());
      else
        for (let i = 0; i < n; ++i) {
          const j = (i + 1) % n;
          face(c, [prev[i], prev[j], ring[j], ring[i]]);
        }
      prev = ring;
    }
    face(c, prev);
  }
  function box(c, x, y, z, w, h, d, rz = 0, rx = 0, ry = 0) {
    const rot = new T.Euler(rx, ry, rz, 'YXZ');
    const pts = Array.from({ length: 8 }, (_, i) =>
      new T.Vector3(((i & 1 ? 1 : -1) * w) / 2, ((i & 2 ? 1 : -1) * h) / 2, ((i & 4 ? 1 : -1) * d) / 2)
        .applyEuler(rot)
        .add(new T.Vector3(x, y, z)),
    );
    for (const idx of [
      [0, 2, 3, 1],
      [4, 5, 7, 6],
      [1, 3, 7, 5],
      [0, 4, 6, 2],
      [0, 1, 5, 4],
      [2, 6, 7, 3],
    ])
      face(
        c,
        idx.map((i) => pts[i]),
      );
  }
  build(shell, box);
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  return new T.Mesh(g, material);
}

function jacket(shell, box) {
  shell(black, [
    [-90, 133, 98],
    [2, 179, 128],
    [164, 146, 108],
  ]);
  shell(orange, [
    [59, 199, 147],
    [182, 166, 135],
    [395, 217, 155],
    [481, 219, 127],
    [535, 104, 97],
  ]);
  shell(red, [
    [81, 197, 149],
    [110, 197, 147],
  ]);
  shell(slate, [
    [26, 192, 140],
    [75, 198, 150],
  ]);
  box(grey, 0, 49, -144, 76, 45, 21);
  box(black, 0, 303, -133, 19, 412, 30);
  shell(black, [
    [468, 134, 115],
    [529, 141, 127],
    [600, 88, 84],
  ]);
  shell(grey, [
    [518, 143, 130],
    [535, 139, 125],
  ]);
  // Protective avalanche pack, two webbing loops, chevrons and beacon.
  shell(
    black,
    [
      [91, 121, 49, 139],
      [146, 164, 77, 145],
      [433, 167, 84, 138],
      [507, 118, 62, 128],
    ],
    8,
  );
  shell(
    slate,
    [
      [148, 131, 41, 194],
      [214, 150, 55, 195],
      [402, 149, 58, 193],
      [459, 100, 44, 177],
    ],
    8,
  );
  box(black, 0, 204, 245, 162, 69, 15);
  for (let i = -2; i <= 2; ++i) box(cyan, i * 27, 204, 255, 16, 30, 7, -0.22);
  for (const s of [-1, 1]) {
    box(slate, 112 * s, 377, -121, 56, 260, 47, -s * 0.14);
    box(grey, 118 * s, 379, -152, 44, 46, 16);
    box(white, 125 * s, 457, -145, 30, 15, 12);
    box(red, 132 * s, 320, 197, 29, 235, 48);
    box(white, 40 * s, 345, 249, 28, 149, 13, s * 0.56);
    box(orange, 24 * s, 309, 255, 15, 75, 11, s * 0.56);
    box(grey, s * 146, 47, 85, 66, 79, 80);
  }
  box(orange, 0, 145, 233, 196, 10, 7);
}

function helmet(shell, box) {
  shell(black, [
    [-46, 84, 95, -24],
    [-6, 119, 145, -13],
    [92, 138, 169],
    [161, 120, 133],
  ]);
  shell(
    white,
    [
      [44, 134, 141, 17],
      [118, 146, 169, 6],
      [179, 123, 136, 9],
      [211, 76, 83, 12],
      [220, 37, 44],
    ],
    14,
  );
  shell(
    orange,
    [
      [74, 145, 173, 9],
      [137, 143, 169, 11],
      [185, 117, 129, 10],
    ],
    14,
  );
  shell(
    black,
    [
      [29, 144, 135, -49],
      [92, 152, 152, -44],
      [131, 142, 147, -48],
    ],
    14,
  );
  // Faceted wraparound lens inset into the seal.
  shell(
    0x116584,
    [
      [42, 112, 64, -116],
      [57, 139, 84, -121],
      [113, 135, 88, -121],
      [121, 116, 69, -121],
    ],
    12,
  );
  shell(
    cyan,
    [
      [83, 138, 88, -123],
      [107, 137, 90, -123],
    ],
    12,
  );
  box(black, 0, 139, -154, 225, 18, 142, 0, 0.065);
  box(orange, 0, 149, -155, 215, 7, 135, 0, 0.065);
  box(slate, 0, 0, -157, 106, 58, 43, 0.0, -0.17);
  for (let i = -2; i <= 2; i++) box(black, i * 17, 4, -181, 9, 29, 8, 0.2);
  for (const s of [-1, 1]) {
    box(slate, 137 * s, 43, 12, 39, 106, 95, 0.1 * s);
    box(orange, 158 * s, 47, 10, 11, 45, 50);
    box(black, s * 67, 196, 29, 20, 16, 109, 0, 0, -s * 0.19);
    box(white, s * 45, 128, 171, 66, 21, 19, -s * 0.32);
  }
}

function sleeve(shell, box) {
  shell(slate, [
    [-47, 41, 41],
    [34, 83, 81],
    [192, 89, 82],
    [306, 65, 68],
    [350, 42, 41],
  ]);
  shell(orange, [
    [-39, 47, 47],
    [18, 99, 94],
    [117, 93, 95],
    [152, 89, 87],
  ]);
  shell(white, [
    [133, 93, 93],
    [153, 90, 90],
  ]);
  shell(black, [
    [242, 78, 79],
    [308, 88, 87],
    [341, 61, 64],
  ]);
  box(grey, 0, 293, 62, 94, 83, 44);
}
function gauntlet(shell, box) {
  shell(slate, [
    [-42, 49, 51],
    [51, 83, 89],
    [178, 65, 71],
    [263, 52, 55],
  ]);
  shell(orange, [
    [91, 83, 86],
    [194, 72, 74],
  ]);
  shell(black, [
    [205, 72, 73],
    [264, 67, 65],
  ]);
  shell(grey, [
    [217, 74, 75],
    [231, 72, 75],
  ]);
  shell(black, [
    [262, 48, 38],
    [318, 67, 48],
    [402, 54, 39],
    [423, 41, 32],
  ]);
  box(slate, 0, 302, 33, 111, 85, 37);
  box(orange, 0, 342, 43, 108, 19, 19);
  for (let i = 0; i < 4; i++) box(grey, (i - 1.5) * 26, 369, 32, 17, 43, 20);
  box(black, 0, 318, -50, 60, 106, 56, 0.0, -0.48);
}

export function createAthlete() {
  const root = new T.Group(),
    deck = createDeck();
  const cloth = new T.MeshStandardMaterial({ vertexColors: true, roughness: 0.65, metalness: 0.1 });
  const body = part(cloth, jacket);
  const head = part(
    new T.MeshStandardMaterial({ vertexColors: true, metalness: 0.24, roughness: 0.29 }),
    helmet,
  );
  body.add(head);
  head.position.set(0, 0.565, -0.021);
  root.add(deck.root, body);
  // An asymmetric underside graphic makes the board direction readable mid-flip.
  const base = part(cloth, (_, box) => {
    for (const s of [-1, 1]) {
      box(orange, 0, -36, 469 * s, 359, 5, 352, 0, -0.012 * s);
      for (let j = 0; j < 3; j++) box(black, 0, -41, s * (458 + j * 66), 379, 4, 22, 0, -0.012 * s, 0.45);
      box(white, s * 53, -37, 0, 38, 5, 291, 0, 0, s * 0.44);
      box(orange, s * 145, -35, 0, 22, 5, 532);
    }
    box(cyan, 0, -42, -613, 273, 4, 30);
  });
  root.add(base);
  const upper = part(cloth, sleeve),
    lower = part(cloth, gauntlet);
  const arms = [-1, 1].map((side) => {
    const a = upper.clone(),
      b = lower.clone();
    root.add(a, b);
    return { side, a, b };
  });
  const dir = new T.Vector3(),
    elbow = new T.Vector3(),
    wrist = new T.Vector3(),
    up = new T.Vector3(0, 1, 0);
  // Aim the segments at the hand target with a fixed elbow bend plane.
  function reach(a, b, side) {
    dir.subVectors(wrist, a.position);
    const length = T.MathUtils.clamp(dir.length(), 0.13, 0.732);
    dir.normalize();
    const along = (length * length + 0.32 ** 2 - 0.415 ** 2) / (2 * length);
    elbow
      .set(-0.42, 0.22, side)
      .addScaledVector(dir, -elbow.dot(dir))
      .normalize()
      .multiplyScalar(Math.sqrt(Math.max(0, 0.32 ** 2 - along ** 2)))
      .addScaledVector(dir, along);
    b.position.copy(a.position).add(elbow);
    a.quaternion.setFromUnitVectors(up, elbow.normalize());
    b.quaternion.setFromUnitVectors(
      up,
      dir.multiplyScalar(length).add(a.position).sub(b.position).normalize(),
    );
  }
  const pos = new T.Vector3();
  function update(t, p) {
    deck.update(t, p);
    const move = moves[p.trick];
    const bend = move ? Math.sin(Math.PI * T.MathUtils.clamp(p.spinTime / move.duration, 0, 1)) : 0;
    const grab = move?.pitch ? bend : 0,
      twist = (move?.yaw || 0) * bend;
    // Follow the actual two thigh endpoints, including compression on landing.
    body.position.setScalar(0);
    for (const i of [1, 3]) {
      const thigh = deck.root.children[i];
      pos.set(0, 0.495, 0).applyQuaternion(thigh.quaternion).add(thigh.position);
      body.position.addScaledVector(pos, 0.5);
    }
    body.rotation.set(
      -0.27 - 0.2 * p.tuck - 0.98 * grab,
      -1.05 + 0.47 * twist - 0.44 * grab,
      -0.19 * p.lean + 0.13 * twist,
      'YXZ',
    );
    body.updateMatrix();
    head.rotation.set(0.075 + 0.21 * p.tuck + 0.16 * grab, 0.8 - 0.31 * twist, 0.06 * p.lean, 'YXZ');
    for (const { a, b, side } of arms) {
      a.position.set(0.224 * side, 0.433, 0).applyMatrix4(body.matrix);
      wrist.set(
        0.27 - 0.26 * side + 0.19 * side * twist,
        1.05 + 0.18 * side * twist + 0.13 * side * p.lean + 0.034 * Math.sin(t * 7 + side),
        0.08 + side * (0.83 - 0.19 * bend),
      );
      if (side === 1) wrist.lerp(pos.set(0.206, 0.039, 0.08), grab);
      else wrist.lerp(pos.set(0.48, 0.77, -0.7), grab);
      reach(a, b, side);
    }
  }
  return { root, update };
}
