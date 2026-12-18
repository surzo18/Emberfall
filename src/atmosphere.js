import { width } from './highland.js';
import { inside } from './routes.js';
import * as T from 'three';
import { center, floor } from './course.js';
import { paint, random } from './surfaces.js';

// A lightning tree in the plume, with branching tips that cool before the trunk.
function discharge(scene, rand) {
  const group = new T.Group();
  scene.add(group);
  const pos = [],
    alpha = [];
  function fork(x, y, dx, dy, size, depth) {
    const count = depth === 0 ? 36 : 14;
    let a = x,
      b = y;
    for (let i = 1; i <= count; i++) {
      const t = i / count;
      const xx = x + dx * t + (rand() - 0.5) * size;
      const yy = y + dy * t + (rand() - 0.5) * size * 0.6;
      pos.push(a, b, -1, xx, yy, -1);
      const power = (1 - t * 0.85) / (1 + depth * 1.4);
      alpha.push(power, power * 0.85, power * 0.98, power, power * 0.85, power * 0.98);
      if (depth < 2 && i < count * 0.84 && rand() < (depth === 0 ? 0.18 : 0.08))
        fork(xx, yy, (rand() - 0.51) * 0.17, dy * (0.26 + rand() * 0.32), size * 0.52, depth + 1);
      a = xx;
      b = yy;
    }
  }
  fork(0.54, 0.44, -0.15, -0.34, 0.028, 0);
  fork(0.535, 0.43, 0.22, -0.13, 0.018, 0);
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(alpha, 3));
  const bolts = new T.LineSegments(
    geo,
    new T.LineBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  group.add(bolts);
  group.scale.setScalar(490);
  return (t, camera, stable) => {
    const phase = t % 11.8;
    const strength = stable
      ? 0
      : T.MathUtils.smoothstep(phase, 1.4, 1.55) * (1 - T.MathUtils.smoothstep(phase, 1.55, 2.38));
    group.visible = strength > 0.001;
    group.position.copy(camera.position);
    group.rotation.y = 0.095 * Math.sin(Math.floor(t / 11.8) * 7.7);
    bolts.material.opacity = strength;
    return strength;
  };
}

// A single transparent batch of backlit ash wisps and gas escaping along the hot banks.
function vapour(scene, rand) {
  const tex = paint(256, (g, w) => {
    for (let i = 0; i < 510; i++) {
      const a = rand() * Math.PI * 2,
        r = rand() ** 0.68 * 90;
      const x = w / 2 + Math.cos(a) * r,
        y = w / 2 + Math.sin(a) * r;
      const grad = g.createRadialGradient(x, y, 0, x, y, 10 + rand() * 28);
      grad.addColorStop(0, 'rgba(255,255,255,.19)');
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      g.fillStyle = grad;
      g.fillRect(x - 40, y - 40, 80, 80);
    }
  });
  const n = 104;
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  g.instanceCount = n;
  const cells = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  const tint = new T.InstancedBufferAttribute(new Float32Array(n * 4), 4);
  g.setAttribute('cell', cells);
  g.setAttribute('pigment', tint);
  const vapour = new T.Mesh(
    g,
    new T.ShaderMaterial({
      uniforms: { cloud: { value: tex } },
      transparent: true,
      depthWrite: false,
      vertexShader: `
    attribute vec4 cell,pigment;
    varying vec4 color;
    varying vec2 coord;
    void main(){
      coord=uv;
      color=pigment;
      vec4 v=modelViewMatrix*vec4(cell.xyz,1.);
      v.xy+=position.xy*vec2(cell.w*1.44,cell.w);
      gl_Position=projectionMatrix*v;
    }`,
      fragmentShader: `
    varying vec4 color;
    varying vec2 coord;
    uniform sampler2D cloud;
    void main(){
      gl_FragColor=vec4(color.rgb,texture2D(cloud,coord).a*color.a);
    }`,
    }),
  );
  scene.add(vapour);
  vapour.frustumCulled = false;
  const seeds = Array.from({ length: n }, () => [rand(), rand(), rand()]);
  return (t, p) => {
    const chunk = Math.floor(p.s / 4);
    for (let i = 0; i < n; i++) {
      const [a, b, c] = seeds[i],
        index = i >> 1;
      const row = chunk - 16 + ((index - chunk + 5200) % 52);
      const u = (t * (0.13 + 0.095 * b) + a) % 1;
      const s = row * 4 + 3 * c + 1.6 * u;
      const x = (i % 2 === 0 ? -1 : 1) * (width(s) + 0.8 + b * 2.7) + u * 3.2;
      const heat = (1 - u) ** 2;
      cells.setXYZW(i, center(s) + x, floor(s, x) + 0.24 + u * (2.5 + c * 6), -s, (1.8 + c * 3.5) * (1 + u));
      const fade = inside(s) ? 0 : 1 - T.MathUtils.smoothstep(Math.abs(s - p.s), 38, 60);
      tint.setXYZW(
        i,
        0.34 + 0.64 * heat,
        0.235 + 0.14 * heat,
        0.285 - 0.18 * heat,
        Math.sin(Math.PI * u) * (0.29 + 0.27 * heat) * fade,
      );
    }
    cells.needsUpdate = tint.needsUpdate = true;
  };
}

export function createAtmosphere(scene, level) {
  const rand = random(7134);
  const flash = discharge(scene, rand),
    mist = vapour(scene, rand);
  const light = new T.PointLight(0xff5116, 0, 14, 1.65);
  const gleam = new T.PointLight(0x43f9ff, 0, 7, 1.7);
  scene.add(light, gleam);
  let lastCell = -1,
    lastCount = 0;
  return (t, p, camera) => {
    const { s, x } = p;
    mist(t, p);
    // Warm bounce light travels over the gloves, board and road as the rider
    // crosses each river. A short cold reflection follows crystal collection.
    let gap = 12;
    for (let i = 0; i < level.rivers.length; i++) {
      const d = level.rivers[i] - s;
      const distance = d > 0 ? d : Math.min(0, d + 6 + i * 0.47);
      if (Math.abs(distance) < Math.abs(gap)) gap = distance;
    }
    const edge = (x < 0 ? -1 : 1) * (width(s) + 0.6);
    const near = Math.abs(gap) < Math.abs(edge - x);
    const sx = near ? x : edge,
      ss = s + (near ? gap : 1.75);
    light.position.set(center(ss) + p.offset + sx, floor(ss, sx) + 0.68, -ss);
    const pulse = 0.93 + 0.07 * Math.sin(7 * t) + 0.06 * Math.sin(t * 14.5);
    light.intensity = (near ? 5.8 : 17) * pulse;
    if (p.elapsed < lastCell || p.cells < lastCount) lastCell = -1;
    if (p.cells > lastCount) lastCell = p.elapsed;
    lastCount = p.cells;
    gleam.position.set(center(s) + p.offset + x + 0.18, floor(s, x) + p.air + 1.24, -s - 1.42);
    gleam.intensity = 2.8 * Math.max(0, 1 - (p.elapsed - lastCell) * 3.3) ** 2 + 1.18 * p.boost;
    return flash(t, camera, p.stable);
  };
}
