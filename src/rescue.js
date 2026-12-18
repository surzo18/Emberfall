import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

// Tilt-rotor rescue craft. One fused mesh for the airframe, separate rotors.
export function rescueCraft(scene, glowMap) {
  const hull = new T.Group(),
    parts = [],
    rotors = [];
  const dark = 0x2d303a,
    alloy = 0x726f74,
    red = 0xfe5014,
    bone = 0xf5ebce;
  function part(g, c, x, y, z, rx = 0, ry = 0, rz = 0) {
    g.rotateX(rx);
    g.rotateY(ry);
    g.rotateZ(rz);
    g.translate(x, y, z);
    const a = new T.Color(c),
      colors = new Float32Array(g.attributes.position.count * 3);
    for (let i = 0; i < colors.length; i += 3) a.toArray(colors, i);
    g.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(g.index ? g.toNonIndexed() : g);
  }
  const plate = (c, x, y, z, w, h, d, ...args) => part(new T.BoxGeometry(w, h, d), c, x, y, z, ...args);
  const duct = (color, x, y, z, rad, h) =>
    part(new T.CylinderGeometry(rad, rad * 0.92, h, 12), color, x, y, z);
  function beacon(color, x, y, z, r) {
    const light = new T.Sprite(
      new T.SpriteMaterial({
        map: glowMap,
        color,
        transparent: true,
        blending: T.AdditiveBlending,
        depthWrite: false,
      }),
    );
    light.position.set(x, y, z);
    light.scale.set(r, r, 1);
    hull.add(light);
  }
  const steel = new T.MeshStandardMaterial({
    vertexColors: true,
    metalness: 0.18,
    roughness: 0.6,
    flatShading: true,
  });
  part(new T.CylinderGeometry(1.05, 1.56, 5.3, 8), red, 0, 0, 0, Math.PI * 0.5);
  part(new T.SphereGeometry(1.21, 10, 7).scale(0.84, 0.72, 1.39), 0x212c3b, 0, 0.15, 2.01);
  plate(dark, 0, 0.35, 0, 8, 0.35, 1.45);
  plate(bone, 0, 0.59, 0, 7.8, 0.15, 0.86);
  plate(dark, 0, 0, -4, 1.24, 0.96, 4);
  plate(red, 0, 1.06, -5.7, 0.26, 2.8, 1.4, -0.36);
  plate(bone, 0, 2.34, -6.14, 0.28, 0.26, 1.38, -0.36);
  plate(red, 0, 0.68, -5.5, 4.7, 0.23, 1.1);
  plate(red, 0, -0.59, 2.48, 1.6, 0.38, 1.45);
  plate(bone, 0, 0, 3.54, 0.088, 1.22, 0.16, -0.22);
  for (const side of [-1, 1]) {
    const X = 4.35 * side;
    for (let j = 0; j < 3; j++)
      plate(0x171f2d, side * 1.27, 0.1, 0.76 - j * 0.86, 0.28, 0.91, 0.72, 0, side * 0.1, side * 0.13);
    plate(alloy, side * 1.04, -0.94, 0.1, 0.2, 0.26, 4.4);
    plate(red, side * 1.41, -0.37, -0.78, 0.09, 0.63, 1.02);
    for (let i of [-1, 1])
      plate(bone, side * 1.49, -0.37, -0.78, 0.12, i === 1 ? 0.49 : 0.15, i === 1 ? 0.15 : 0.61);
    for (let z of [1.32, -1.62]) plate(dark, side * 1.21, -1.29, z, 0.18, 1.37, 0.19, 0, 0, side * 0.41);
    plate(dark, side * 1.51, -1.93, 0, 0.23, 0.17, 4.7);
    plate(alloy, side * 1.51, -1.86, 2.52, 0.23, 0.17, 0.58, -0.32);
    duct(alloy, X, 0.41, 0, 0.76, 1.74);
    duct(red, X, 0.75, 0, 0.79, 0.78);
    duct(dark, X, 1.34, 0, 0.39, 0.61);
    duct(bone, X, -0.24, 0, 0.78, 0.26);
    part(new T.TorusGeometry(2.42, 0.09, 6, 36), alloy, X, 1.59, 0, Math.PI * 0.5);
    const blades = new T.Group();
    for (let j = 0; j < 3; j++) {
      const blade = new T.Mesh(
        new T.BoxGeometry(2.25, 0.085, 0.24).translate(1.13, 0, 0),
        new T.MeshStandardMaterial({ color: dark }),
      );
      blade.rotation.y = j * 2.0944;
      blades.add(blade);
    }
    blades.position.set(X, 1.58, 0);
    hull.add(blades);
    rotors.push(blades);
    beacon(0xff3d10, X, 1.7, 0.03, 2.6);
    beacon(0x69fcff, X, -0.76, 0, 3.7);
    beacon(0xffda96, side * 0.62, -0.69, 3.25, 2.85);
  }
  hull.add(new T.Mesh(mergeGeometries(parts), steel));
  scene.add(hull);
  return (time, x, y, z) => {
    hull.position.set(x + Math.sin(time * 0.72) * 2.8, y + Math.sin(time * 1.7) * 0.53, z);
    hull.rotation.set(0.08, -0.41 + 0.14 * Math.sin(time * 0.91), Math.sin(time * 1.45) * 0.059);
    rotors.forEach((g, i) => (g.rotation.y = (i ? 1 : -1) * time * 24));
  };
}
