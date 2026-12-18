import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Uniformly tinted primitives fuse into one airframe and two independent rotors.
export function createHelicopter(scene, glowMap) {
  const root = new T.Group();
  scene.add(root);
  const dark = 0x141821,
    alloy = 0x605968,
    orange = 0xff4b0d,
    cream = 0xfff0cc,
    glass = 0x16465b;
  const metal = new T.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.49,
    metalness: 0.22,
    flatShading: true,
    side: T.DoubleSide,
  });
  const parts = [];
  function part(geometry, color, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) {
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    g.deleteAttribute('uv');
    const rgb = new Float32Array(g.attributes.position.count * 3),
      c = new T.Color(color);
    for (let i = 0; i < rgb.length; i += 3) c.toArray(rgb, i);
    g.setAttribute('color', new T.BufferAttribute(rgb, 3));
    parts.push(g);
  }
  function finish(group) {
    group.add(new T.Mesh(mergeGeometries(parts), metal));
    parts.length = 0;
  }
  const box = (c, x, y, z, w, h, d, ...rot) => part(new T.BoxGeometry(w, h, d), c, x, y, z, ...rot);
  const duct = (c, x, y, z, r, h, ...rot) => part(new T.CylinderGeometry(r, r, h, 12), c, x, y, z, ...rot);
  function brace(c, x, y, z, X, Y, Z, r) {
    const a = new T.Vector3(x, y, z),
      b = new T.Vector3(X, Y, Z),
      q = new T.Quaternion();
    const g = new T.CylinderGeometry(r, r, a.distanceTo(b), 7);
    g.applyQuaternion(q.setFromUnitVectors(new T.Vector3(0, 1, 0), b.sub(a).normalize()));
    part(g, c, (x + X) / 2, (y + Y) / 2, (z + Z) / 2);
  }
  function glow(c, x, y, z, r) {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        color: c,
        blending: T.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    root.add(light);
    light.position.set(x, y, z);
    light.scale.setScalar(r);
    return light;
  }
  // Body stations from tail to nose. Quarter panels shape the curved canopy.
  const stations = [
    [-9.65, 1.08, 0.14, 0.18],
    [-8, 1, 0.21, 0.23],
    [-7.6, 0.95, 0.23, 0.26],
    [-7.2, 0.89, 0.23, 0.28],
    [-4, 0.42, 0.49, 0.5],
    [-2.35, 0.17, 1.28, 1.08],
    [-1.28, 0.01, 1.44, 1.31],
    [1.68, 0, 1.44, 1.34],
    [2.12, -0.04, 1.42, 1.28],
    [3.25, -0.18, 1.09, 0.92],
    [3.86, -0.38, 0.67, 0.55],
    [4.12, -0.42, 0.16, 0.18],
  ];
  const ring = ([z, y, w, h], j) => {
    const a = (j * Math.PI) / 8;
    const edge = (x) => Math.sign(x) * Math.pow(Math.abs(x), 0.72);
    return [edge(Math.sin(a)) * w, y + edge(Math.cos(a)) * h, z];
  };
  for (let i = 1; i < stations.length; i++) {
    for (let j = 0; j < 16; j++) {
      const a = ring(stations[i - 1], j),
        b = ring(stations[i - 1], j + 1),
        c = ring(stations[i], j),
        d = ring(stations[i], j + 1);
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute([...a, ...b, ...c, ...c, ...b, ...d], 3));
      g.computeVertexNormals();
      const f = Math.min(j, 15 - j);
      const tint =
        i > 8 && i < 11 && f < 4
          ? f < 2
            ? glass
            : 0x142839
          : i === 2 || i === 4
            ? cream
            : f >= 6
              ? dark
              : f === 5
                ? cream
                : orange;
      part(g, tint);
    }
  }
  for (const s of [-1, 1]) {
    brace(dark, 0, 1.3, 1.97, s * 0.05, -0.27, 3.98, 0.058);
    brace(dark, s * 1.35, 0.12, 2.1, s * 0.69, -0.32, 3.92, 0.069);
    brace(cream, s * 0.11, 1.28, 2.12, s * 1.17, 0.77, 2.27, 0.063);
    box(cream, 1.44 * s, 0.08, 0, 0.1, 1.81, 3.15);
    box(orange, 1.5 * s, -0.41, 0.03, 0.05, 0.97, 2.87);
    for (const z of [-1.03, 0, 1.03]) {
      box(dark, s * 1.48, 0.5, z, 0.15, 0.88, 0.95);
      box(glass, s * 1.56, 0.54, z, 0.022, 0.7, 0.765);
      box(alloy, s * 1.575, 0.045, z + 0.26, 0.045, 0.093, 0.24);
    }
    for (const z of [-1.34, 1.27]) {
      brace(alloy, s * 0.9, -0.9, z, s * 1.56, -1.92, z, 0.087);
      duct(orange, s * 1.55, -1.85, z, 0.13, 0.31, Math.PI / 2);
    }
    brace(dark, s * 1.56, -1.96, -2.16, s * 1.56, -1.96, 2.1, 0.11);
    brace(dark, s * 1.56, -1.96, 2.1, s * 1.56, -1.67, 2.73, 0.11);
    box(cream, 1.55 * s, -0.45, 0, 0.05, 0.74, 0.19);
    box(cream, 1.55 * s, -0.45, 0, 0.05, 0.19, 0.74);
    duct(alloy, s * 0.67, 1.38, -0.55, 0.47, 3.2, Math.PI / 2);
    duct(cream, s * 0.67, 1.38, 0.68, 0.48, 0.31, Math.PI / 2);
    duct(dark, s * 0.67, 1.38, 0.97, 0.416, 0.12, Math.PI / 2);
    duct(dark, s * 0.67, 1.38, -2.22, 0.375, 0.63, Math.PI / 2);
    for (let n = 0; n < 6; n++) box(dark, s * 1.13, 1.4, -1.54 + n * 0.18, 0.05, 0.37, 0.075, 0.28);
    glow(s < 0 ? 0x50ffda : 0xff3120, s * 1.62, 0.21, -1.46, 1.93);
    duct(cream, s * 0.53, -0.8, 3.46, 0.16, 0.28, Math.PI / 2);
    glow(0xfff8be, s * 0.53, -0.76, 3.68, 2.83);
  }
  box(orange, 0, 1.25, -0.3, 1.36, 0.98, 2.56);
  box(orange, 0, 1.78, -9.17, 0.24, 3.19, 1.07, -0.38);
  box(cream, 0, 2.85, -9.59, 0.257, 0.41, 1.12, -0.38);
  box(orange, 0, 1.01, -7.3, 3.5, 0.15, 0.7);
  duct(alloy, 0, 2.21, 0, 0.206, 1.22);
  duct(dark, 0, 2.49, 0, 0.51, 0.27);
  duct(cream, 0, 2.77, 0, 0.34, 0.18);
  const strobe = glow(0xff391e, 0, 3.49, -9.75, 2.87);
  finish(root);

  function rotor(count, size, x, y, z, vertical) {
    const blades = new T.Group();
    root.add(blades);
    blades.position.set(x, y, z);
    if (vertical) blades.rotation.z = Math.PI / 2;
    const hub = new T.Group();
    blades.add(hub);
    const alpha = new T.MeshBasicMaterial({
      transparent: true,
      opacity: 0.195,
      side: T.DoubleSide,
      depthWrite: false,
      color: dark,
    });
    for (let i = 0; i < count; i++) {
      const a = (i * Math.PI * 2) / count;
      const arm = (c, r, w, d) =>
        box(c, Math.cos(a) * size * r, 0, -Math.sin(a) * size * r, w * size, 0.047, size * d, 0, a);
      arm(dark, 0.51, 0.95, 0.048);
      arm(cream, 0.926, 0.044, 0.049);
      arm(orange, 0.975, 0.05, 0.049);
      const smear = new T.Mesh(new T.RingGeometry(size * 0.22, size, 14, 1, a - 0.45, 0.45), alpha);
      smear.rotation.x = -Math.PI * 0.5;
      hub.add(smear);
    }
    finish(hub);
    return hub;
  }
  const blades = rotor(5, 8, 0, 2.63, 0, false),
    tail = rotor(4, 1.31, 0.27, 1.99, -9.42, true);
  return {
    root,
    update(t) {
      blades.rotation.y = t * 27;
      tail.rotation.y = -t * 63;
      strobe.material.opacity = 0.17 + 0.83 * Math.max(0, Math.sin(t * 5.6)) ** 18;
    },
  };
}
