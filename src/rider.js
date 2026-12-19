import * as T from 'three';
import { createWing } from './wings.js';

// Dimensions in millimetres. Each ring defines z, centre x/y, width and height.
// Build a single faceted shell for the suit and another for its illuminated insets.
function makeGlove(watch) {
  const shells = [[], []],
    colours = [[], []];
  const rubber = 0x191820,
    grip = 0x292831,
    cloth = 0x373542,
    graphite = 0x474654;
  const metal = 0x787581,
    ash = 0xe7d8b8,
    signal = 0xff5915,
    burnt = 0x9e2d18;
  const cyan = -0x53faff,
    bright = -0xd2ffff;
  const base = new T.Matrix4();
  function frame(parent, x, y, z, rx = 0, ry = 0, rz = 0) {
    return parent
      .clone()
      .multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
  }
  function shell(m, colour, rings, bevel = 0.24) {
    const group = +(colour < 0),
      tint = new T.Color(Math.abs(colour));
    const pos = shells[group],
      rgb = colours[group];
    const tri = (a, b, c) => {
      pos.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z);
      for (let i = 0; i < 3; i++) rgb.push(tint.r, tint.g, tint.b);
    };
    let last;
    for (const [z, x, y, w, h] of rings) {
      const r = Math.min(w, h) * bevel,
        a = w / 2,
        b = h / 2;
      const ring = [
        [a, b - r],
        [a - r, b],
        [r - a, b],
        [-a, b - r],
        [-a, r - b],
        [r - a, -b],
        [a - r, -b],
        [a, r - b],
      ].map(([u, v]) => new T.Vector3(x + u, y + v, z).applyMatrix4(m));
      if (!last) {
        for (let k = 1; k < 7; k++) tri(ring[0], ring[k + 1], ring[k]);
      } else {
        for (let k = 0; k < 8; k++) {
          const j = (k + 1) % 8;
          tri(last[k], last[j], ring[k]);
          tri(last[j], ring[j], ring[k]);
        }
      }
      last = ring;
    }
    for (let k = 1; k < 7; k++) tri(last[0], last[k], last[k + 1]);
  }
  function plate(m, colour, x, y, z, w, h, d, tilt = 0) {
    const t = frame(m, x, y, z, 0, tilt);
    const edge = Math.min(w * 0.09, h * 0.22, d * 0.24);
    shell(t, colour, [
      [-d / 2, 0, 0, w - edge * 2, h - edge * 2],
      [edge - d / 2, 0, 0, w, h],
      [d / 2 - edge, 0, 0, w, h],
      [d / 2, 0, 0, w - edge * 2, h - edge * 2],
    ]);
  }

  // Waterproof sleeve, folded fabric and cuff with recessed wrist strap.
  shell(
    base,
    burnt,
    [
      [25, 0, 0, 99, 81],
      [55, 0, 0, 117, 95],
      [67, 3, 1, 125, 108],
      [75, 2, 1, 115, 98],
      [110, 7, -4, 142, 124],
      [125, 7, -5, 135, 118],
      [230, 10, -10, 166, 135],
    ],
    0.34,
  );
  shell(
    base,
    signal,
    [
      [48, 0, 0, 116, 94],
      [61, 0, 0, 123, 105],
      [66, 3, 1, 127, 110],
    ],
    0.34,
  );
  shell(
    base,
    signal,
    [
      [79, 2, 1, 119, 102],
      [107, 6, -3, 144, 122],
      [112, 6, -4, 142, 120],
    ],
    0.34,
  );
  shell(
    base,
    rubber,
    [
      [-19, 0, 0, 93, 65],
      [-9, 0, 0, 109, 84],
      [28, 0, 0, 121, 96],
      [41, 0, 0, 116, 92],
      [51, 0, 0, 120, 98],
    ],
    0.35,
  );
  for (const [z, c, r] of [
    [-8, graphite, 108],
    [-3, signal, 111],
    [25, graphite, 121],
    [38, ash, 120],
  ]) {
    shell(
      base,
      c,
      [
        [z, 0, 0, r, r - 23],
        [z + 4, 0, 0, r + 2, r - 21],
      ],
      0.34,
    );
  }
  const strap = frame(base, 0, 0, 12, -0.12);
  plate(strap, grip, 0, 43, 0, 62, 14, 32);
  if (watch) {
    plate(strap, metal, 0, 51, 0, 51, 5, 31);
    plate(strap, rubber, 0, 54, 0, 47, 5, 28);
    plate(strap, 0x123241, 0, 57, 0, 40, 1.5, 20);
    for (let i = 0; i < 5; i++) plate(strap, i === 4 ? bright : cyan, i * 7 - 14, 58, 0, 4, 0.9, 11, -0.23);
    for (const x of [-27, 27]) plate(strap, signal, x, 51, 0, 5, 6, 14);
  } else {
    plate(strap, graphite, 0, 51, 0, 50, 5, 25);
    for (let i = -1; i < 2; i++) plate(strap, signal, i * 12, 54, 0, 7, 2, 19, -0.4);
  }

  // Palm, heel and dorsal armour. The index knuckle is closer to the fingertips.
  shell(
    base,
    rubber,
    [
      [-105, 0, 0, 87, 29],
      [-91, 0, 0, 102, 39],
      [-64, 0, 0, 104, 46],
      [-34, -3, -1, 103, 54],
      [-14, -3, 0, 93, 54],
      [2, 0, 0, 90, 52],
    ],
    0.32,
  );
  shell(
    base,
    cloth,
    [
      [-90, 0, 9, 96, 23],
      [-68, 0, 9, 103, 29],
      [-31, -2, 7, 101, 41],
      [-16, 0, 6, 92, 42],
    ],
    0.3,
  );
  shell(base, grip, [
    [-81, 0, 20, 90, 13],
    [-63, 0, 21, 99, 18],
    [-22, 0, 22, 82, 18],
  ]);
  shell(base, signal, [
    [-73, 0, 25, 78, 8],
    [-59, 0, 27, 90, 12],
    [-34, -1, 28, 69, 11],
    [-25, -1, 27, 43, 8],
  ]);
  const badge = frame(base, 0, 34, -50);
  for (const side of [-1, 1]) {
    plate(badge, rubber, side * 9, 0, 0, 7, 3, 25, side * 0.62);
    plate(badge, ash, side * 6, 1, 8, 4, 3, 15, side * 0.62);
    for (let k = 0; k < 3; k++) plate(base, grip, side * (36 + k), 30, -42 - k * 6, 10, 3, 3, side * 0.25);
  }

  function finger(joint, w, len, armour) {
    shell(
      joint,
      rubber,
      [
        [-len - 2, 0, 0, w * 0.68, w * 0.7],
        [-len + 3, 0, 0, w * 0.91, w * 0.94],
        [-len * 0.42, 0, 0, w, w],
        [-1, 0, 0, w, w * 0.96],
        [4, 0, 0, w * 0.8, w * 0.8],
      ],
      0.3,
    );
    plate(joint, armour, 0, w * 0.44, -len * 0.55, w * 0.81, 5, len * 0.62);
    plate(joint, graphite, 0, w * 0.47, -len * 0.14, w * 0.7, 3, 3);
  }
  for (let i = 0; i < 4; i++) {
    const x = [-36, -11, 14, 37][i],
      z = [-96, -100, -96, -85][i];
    const length = [36, 40, 37, 32][i],
      width = [24, 24, 23, 20][i];
    const root = frame(base, x, 0, z, -0.11 - i * 0.035, [0.24, 0.05, -0.13, -0.32][i]);
    plate(root, rubber, 0, 15, 10, width + 1, 19, 32);
    plate(root, graphite, 0, 23, 10, width - 2, 11, 26);
    plate(root, i === 0 ? signal : metal, 0, 29, 5, width - 7, 1.6, 4);
    finger(root, width, length, cloth);
    plate(root, i === 0 ? signal : grip, 0, width * 0.56, -length * 0.63, width * 0.69, 1.8, 5);
    const middle = frame(root, 0, 0, -length, -0.27 - i * 0.075);
    finger(middle, width * 0.93, length * 0.71, grip);
    const tip = frame(middle, 0, 0, -length * 0.71, -0.25 - i * 0.08);
    finger(tip, width * 0.87, length * 0.55, graphite);
  }
  const thumb = frame(base, -36, -8, -32, -0.23, 0.88, -0.28);
  finger(thumb, 36, 45, grip);
  const mid = frame(thumb, 0, 0, -45, -0.04, -0.41);
  finger(mid, 30, 31, graphite);
  plate(mid, signal, 0, 16, -14, 22, 2, 6);
  finger(frame(mid, 0, 0, -31, -0.2, -0.34), 26, 27, grip);

  const arm = new T.Group();
  shells.forEach((coords, i) => {
    if (!coords.length) return;
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(colours[i], 3));
    g.computeVertexNormals();
    // Extend the last sleeve ring toward the shoulder as the hand reaches out.
    if (!i) {
      const cuff = g.attributes.position.clone();
      for (let j = 0; j < cuff.count; j++)
        if (cuff.getZ(j) > 229) {
          cuff.setZ(j, 408);
          cuff.setY(j, cuff.getY(j) - 102);
        }
      // Flex the middle and distal phalanges around the toe edge.
      const curled = g.attributes.position.clone();
      for (let j = 0; j < curled.count; j++) {
        const z = curled.getZ(j);
        if (z >= -105) continue;
        const y = curled.getY(j);
        const angle = -0.68 - 0.71 * T.MathUtils.smoothstep(-z, 116, 173);
        curled.setY(j, y * Math.cos(angle) - (z + 105) * Math.sin(angle));
        curled.setZ(j, -105 + y * Math.sin(angle) + (z + 105) * Math.cos(angle));
      }
      g.morphAttributes.position = [cuff, curled];
    }
    const settings = { vertexColors: true, fog: false };
    const mat = i
      ? new T.MeshBasicMaterial({ ...settings, toneMapped: false })
      : new T.MeshStandardMaterial({ ...settings, roughness: 0.74, metalness: 0.15 });
    arm.add(new T.Mesh(g, mat));
  });
  return arm;
}

export function createRider(camera) {
  const arms = [makeGlove(true), makeGlove(false)];
  camera.add(...arms);
  const wrist = new T.Vector3(),
    gripOrientation = new T.Quaternion(),
    wristBasis = new T.Matrix4();
  const curl = new T.Quaternion().setFromEuler(new T.Euler(-0.43, -1.13, 0.14, 'YXZ'));
  const suits = arms.map((arm, i) => createWing(camera, arm, i === 0 ? -1 : 1));
  return function update(
    time,
    {
      grab,
      wall,
      rail,
      contact,
      tumble,
      lean,
      speed,
      air,
      boost,
      hit,
      brake,
      compress,
      glance,
      torque,
      arc,
      spinPose = 0,
      flipPose = 0,
      inverted,
      winding,
      aspect,
      fov,
      wings = 0,
      dive = 0,
    },
  ) {
    const height = Math.tan((fov * Math.PI) / 360);
    const spread = Math.min(aspect, 2.1);
    const size = ((0.00084 * height) / 0.727) * Math.min(1, spread / 1.53);
    const motion = Math.min(1, speed / 36);
    const lift = Math.max(0, Math.min(1, air * 0.66));
    arms.forEach((arm, i) => {
      const side = i === 0 ? -1 : 1;
      const wave = Math.sin(time * 2.7 + i * 2.3) * 0.008 + motion * Math.sin(time * 18 + i * 2.5) * 0.006;
      // Open the leading shoulder, draw the trailing hand across the chest
      // and then spread both arms as the eyes pick up the landing.
      const lead = Math.max(0, -spinPose * side);
      const trail = Math.max(0, spinPose * side);
      const fold = Math.abs(flipPose);
      const bank = (lean - 0.8 * wall + 0.38 * rail * Math.sin(time * 7)) * side;
      const sweep = side * torque;
      const depth = 0.34 + 0.01 * bank + 0.044 * lead - 0.035 * trail - 0.032 * inverted - 0.018 * arc;
      const up =
        lift * 0.18 -
        bank * 0.152 +
        hit * 0.105 -
        boost * 0.063 +
        wave +
        arc * 0.122 +
        flipPose * 0.055 +
        fold * 0.055 +
        0.072 * lead +
        0.04 * trail -
        0.122 * sweep +
        brake * 0.065 +
        compress * 0.105 +
        glance * 0.13 +
        rail * 0.2 +
        tumble * 0.24;
      const reach =
        0.797 -
        lift * 0.055 +
        hit * 0.025 -
        glance * 0.18 -
        0.21 * trail -
        0.08 * winding +
        0.073 * sweep -
        0.185 * fold -
        0.06 * arc;
      arm.scale.set(side * size, size, size);
      arm.position.set(side * reach * height * spread * depth, (-0.933 + up) * height * depth, -depth);
      arm.rotation.set(
        0.2 + wave * 2 + up * 0.35 - 0.25 * arc - 0.18 * glance + side * 0.035 - 0.2 * inverted,
        side * (0.17 + bank * 0.18 - 0.13 * lead + 0.38 * trail + 0.13 * sweep + 0.16 * fold),
        side * (0.54 + bank * 0.26 + lift * 0.16 + inverted * 0.46 - 0.27 * trail + 0.19 * sweep),
        'YXZ',
      );
      // Fingers flex around the knees at peak tuck. A real edge grab
      // overrides the free hand pose and still uses the deck contact point.
      const fingers = 0.32 * inverted + 0.17 * winding;
      arm.children[0].morphTargetInfluences[0] = wings;
      arm.children[0].morphTargetInfluences[1] =
        side > 0 ? T.MathUtils.lerp(fingers, 1, T.MathUtils.smoothstep(grab, 0.68, 0.96)) : fingers;
      if (grab > 0 && side > 0) {
        wrist.set(0.064, 0.094, 0.098).applyMatrix4(contact);
        gripOrientation.setFromRotationMatrix(wristBasis.extractRotation(contact)).multiply(curl);
        const reach = T.MathUtils.smoothstep(grab, 0.09, 0.94);
        arm.position.lerp(wrist, reach);
        arm.quaternion.slerp(gripOrientation, reach);
        arm.scale.setScalar(T.MathUtils.lerp(size, 0.00045, reach));
        arm.children[0].morphTargetInfluences[0] = reach;
      }
      if (wings > 0) {
        const mix = (a, b) => a + (b - a) * wings;
        const reach = 0.46 + 0.034 * dive;
        const tip = lean * side;
        const narrow = Math.min(1, spread / 1.53);
        const sail = ((0.001 * height) / 0.727) * Math.sqrt(narrow);
        const flySize = mix(size, sail);
        arm.scale.set(side * flySize, flySize, flySize);
        arm.position.set(
          mix(arm.position.x, side * (0.705 + 0.031 * tip - 0.02 * (1 - narrow)) * height * spread * reach),
          mix(
            arm.position.y,
            (-0.366 - 0.125 * tip - 0.09 * dive + wave - 0.23 * (1 - narrow)) * height * reach,
          ),
          mix(arm.position.z, -reach),
        );
        arm.rotation.set(
          mix(arm.rotation.x, 0.54 - 0.08 * dive + wave * 1.6 + 0.24 * (1 - narrow)),
          mix(arm.rotation.y, -side * (1.27 + 0.05 * tip - 0.38 * (1 - narrow))),
          mix(arm.rotation.z, side * (0.22 + 0.24 * tip - 0.135 * dive)),
          'YXZ',
        );
      }
      suits[i](time, wings, lean * side, dive);
    });
  };
}
