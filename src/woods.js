import * as T from 'three';
import { front } from './blast.js';
import { center, floor } from './course.js';
import { paint, random } from './surfaces.js';

const { sin, cos, PI } = Math;
const tau = 2 * PI;
const smooth = T.MathUtils.smoothstep;

// One cutout per bough. Individual sprays grow out from the central shoot.
function needles(rand) {
  return paint(256, (g, w) => {
    function twig(x, y, a, l, depth) {
      const u = x + l * cos(a),
        v = y + l * sin(a);
      g.strokeStyle = depth ? '#87877b' : rand() < 0.16 ? '#efcf99' : rand() < 0.5 ? '#b8c2bb' : '#919e99';
      g.lineWidth = [1.6, 3, 6][depth];
      g.beginPath();
      g.moveTo(x, y);
      g.lineTo(u, v);
      g.stroke();
      if (!depth) return;
      const count = depth === 2 ? 27 : 16;
      for (let i = 1; i <= count; i++) {
        const t = (i + rand() * 0.63) / count;
        twig(
          x + t * (u - x),
          y + t * (v - y),
          a + (i % 2 ? -1 : 1) * (0.5 + rand() * 0.79),
          l * (0.26 + rand() * 0.25) * (1 - t * 0.76),
          depth - 1,
        );
      }
    }
    twig(w * 0.5, 252, -PI * 0.5, 228, 2);
  });
}

// Build a small number of full, asymmetric tree models once. Each model
// is instanced across a strip of ground. Trunks taper, branches sweep down,
// and only the green tips curve back toward the sun.
function pine(rand, burn, materials) {
  const wood = [],
    shades = [],
    uv = [],
    faces = [];
  function limb(a, b, r, s, n = 5) {
    const axis = b.clone().sub(a).normalize();
    const v = new T.Vector3(0, 0, 1).cross(axis).normalize();
    const u = axis.clone().cross(v);
    const id = wood.length / 3;
    for (let i = 0; i <= n; i++) {
      const angle = (i * tau) / n,
        rad = 1 + 0.12 * sin(5 * angle + 0.3);
      const dir = v.clone().multiplyScalar(cos(angle)).addScaledVector(u, sin(angle)).multiplyScalar(rad);
      const tone = 0.19 + 0.33 * rand();
      for (const [p, size] of [
        [a, r],
        [b, s],
      ]) {
        wood.push(p.x + size * dir.x, p.y + size * dir.y, p.z + size * dir.z);
        uv.push(i * 0.24, p.y / 7);
        shades.push(tone * (1.55 - 0.61 * burn), tone * 0.65, tone * 0.51);
      }
      if (i) {
        const j = id + i * 2;
        faces.push(j - 2, j, j + 1, j - 2, j + 1, j - 1);
      }
    }
  }
  const greens = [],
    colors = [],
    tex = [],
    indices = [];
  const height = 26;
  limb(new T.Vector3(0, -1.3, 0), new T.Vector3(0, 6, 0), 0.7, 0.45, 13);
  limb(new T.Vector3(0, 6, 0), new T.Vector3(0, height, 0), 0.45, 0.055, 13);
  for (let i = 0; i < 60; i++) {
    const t = i / 60,
      y = 3 + 22.9 * t,
      a = 2.4 * i + rand() * 0.42;
    const dx = cos(a),
      dz = sin(a);
    const bare = rand() < burn || t < 0.22;
    const span = (1 - t) * 4.5 + 0.7;
    const width = span * (0.71 + 0.53 * rand()) * (bare ? 0.42 : 1);
    const drop = width * (0.12 + rand() * 0.44);
    const base = new T.Vector3(0, y, 0);
    const mid = new T.Vector3(dx * width * 0.75, y - drop, dz * width * 0.75);
    if (i % 2 || !bare) limb(base, mid, 0.115 * (1 - t) + 0.03, 0.024, 3);
    if (bare) continue;
    for (const side of [-1, 0, 1]) {
      const id = greens.length / 3,
        scale = side === 0 ? 1 : 0.8;
      const tint = (0.34 + 0.5 * rand()) * (1 - 0.5 * burn);
      for (const [fx, fy] of [
        [-1, 0],
        [1, 0],
        [1, 1],
        [-1, 1],
      ]) {
        const d = width * (0.12 + fy * scale);
        const z = width * (side * 0.33 * (0.35 + fy) + fx * 0.51);
        greens.push(
          dx * d + dz * z,
          y - drop * fy + fy * 0.43 - width * Math.abs(side) * 0.21,
          dz * d - dx * z,
        );
        tex.push((fx + 1) * 0.5, fy);
        colors.push(tint * (burn + 0.41), tint * 0.76, tint * 0.55);
      }
      indices.push(id, id + 1, id + 2, id + 2, id + 3, id);
    }
  }
  function mesh(p, c, t, f, m) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(c, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(t, 2));
    g.setIndex(f);
    g.computeVertexNormals();
    return [g, m];
  }
  return [
    mesh(wood, shades, uv, faces, materials.bark),
    mesh(greens, colors, tex, indices, materials.leaves),
  ];
}

function wildfire(rand) {
  // Tileable value noise with four independently repeating octaves.
  const size = 256;
  const bytes = new Uint8Array(size * size);
  const field = Float32Array.from(bytes, () => rand());
  function noise(x, y, n) {
    const i = Math.floor(x),
      j = Math.floor(y);
    let u = x - i,
      v = y - j;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const at = (a, b) => field[(a % n) + size * (b % n)];
    return (
      (at(i, j) * (1 - u) + at(i + 1, j) * u) * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v
    );
  }
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let f = 0;
      for (let n = 6; n <= 48; n *= 2) f += (noise((x / size) * n, (y / size) * n, n) * 6) / n;
      bytes[y * size + x] = f * 135;
    }
  const noiseMap = new T.DataTexture(bytes, size, size, T.RedFormat);
  noiseMap.wrapS = noiseMap.wrapT = T.RepeatWrapping;
  noiseMap.magFilter = noiseMap.minFilter = T.LinearFilter;
  noiseMap.needsUpdate = true;
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock: { value: 0 }, noiseMap: { value: noiseMap }, density: { value: 0.014 } },
    vertexShader: `
   uniform float clock,density;
   attribute vec4 spray;
   varying vec4 flame;
   varying float opacity;
   void main(){
     float phase=spray.z,smoke=spray.w;
     float age=fract(phase+clock*.102);
     vec4 p=modelViewMatrix*vec4(position,1.);
     p.x+=smoke*age*(6.+phase*2.);
     p.y+=smoke*age*10.;
     p.xy+=(uv-vec2(.5,.0))*spray.xy*(1.+smoke*age*.54);
     flame=vec4(uv,phase,smoke);
     opacity=exp(-pow(abs(p.z)*density,2.))*smoothstep(.0,6.,-p.z);
     opacity*=mix(1.,.51*sin(3.14159*age),smoke);
     gl_Position=projectionMatrix*p;
   }`,
    fragmentShader: `
   uniform sampler2D noiseMap;
   uniform float clock;
   varying vec4 flame;
   varying float opacity;
   void main(){
     float x=flame.x*2.-1.,y=flame.y;
     float t=clock*(1.+.21*sin(flame.z*10.));
     vec2 q=vec2(x*.38,y*.53-t*mix(.47,.083,flame.w))+flame.z;
     float f=texture2D(noiseMap,q).r-.5;
     float detail=texture2D(noiseMap,q*1.9+vec2(f,.13*t)).r-.5;
     float edge=1.-smoothstep(.56,1.,abs(x));
     if(flame.w>.5){
       float mist=1.-length(vec2(x,2.*y-1.))+.72*f+.3*detail;
       gl_FragColor=vec4(mix(vec3(.16,.095,.135),vec3(.69,.24,.082),max(.0,.48-y+f)),opacity*edge*smoothstep(.04,.77,mist)*sin(y*3.14159));
     }else{
       float r=abs(x+(.9*f+.5*detail)*y);
       float heat=.82-y-.74*r+1.24*f+.36*detail;
       float alpha=smoothstep(.03,.24,heat)*edge*(1.-smoothstep(.69,1.,y))*smoothstep(0.,.078,y);
       vec3 col=mix(vec3(.98,.096,.008),vec3(1.,.69,.043),smoothstep(.16,.64,heat));
       col=mix(col,vec3(1.,.96,.68),smoothstep(.54,.91,heat));
       float glow=max(.0,1.-x*x-2.*y*y)*.55;
       gl_FragColor=vec4(mix(vec3(1.,.23,.035),col,alpha),opacity*max(alpha,glow));
     }
   }`,
  });
}

export function createWoods(scene, M, level) {
  const rand = random(37903),
    half = level.width * 0.5;
  const bark = M.rock.clone();
  bark.side = T.DoubleSide;
  const leaves = new T.MeshBasicMaterial({
    map: needles(rand),
    side: T.DoubleSide,
    alphaTest: 0.28,
    vertexColors: true,
  });
  const models = [0.06, 0.22, 0.71].map((n) => pine(rand, n, { bark, leaves }));
  const fire = wildfire(rand);
  const ground = M.road.clone();
  ground.side = T.DoubleSide;
  const log = new T.CylinderGeometry(0.7, 1, 1, 8);
  const burnt = new T.MeshStandardMaterial({ color: 0x392327, roughness: 0.89, flatShading: true });
  const coal = new T.IcosahedronGeometry(1, 0);
  const collapseStations = [1440, 1810, 1829, 1844, 1851, 1861, 1877, 1882, 1895, 1906, 1915];
  const chunks = [];
  const tmp = new T.Object3D();
  for (let start = 1360; start < 1920; start += 80) {
    const group = new T.Group();
    scene.add(group);
    chunks.push({ start, group });
    const trees = models.map(() => []),
      logs = [],
      stones = [];
    const pos = [],
      uv = [],
      indexes = [],
      params = [];
    function plume(x, y, z, w, h, smoke) {
      const n = pos.length / 3,
        seed = rand() * 11;
      for (const [u, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 1],
      ]) {
        pos.push(x, y, z);
        uv.push(u, v);
        params.push(w, h, seed, smoke);
      }
      indexes.push(n, n + 1, n + 2, n + 2, n + 3, n);
    }
    const bank = [],
      shades = [],
      tex = [],
      tri = [];
    for (const side of [-1, 1]) {
      const earth = (s, x) =>
        floor(s, side * half) +
        x * (0.31 + 0.161 * sin(s * 0.041 + side) + 0.042 * cos(x * 0.58 + s * 0.14)) -
        0.024;
      for (let j = 0; j <= 64; j++) {
        const s = start + j * 1.25;
        for (let i = 0; i < 19; i++) {
          const x = i * i * 0.21;
          const n = bank.length / 3;
          bank.push(center(s) + side * (half + x - 0.018), earth(s, x), -s);
          const tone = 0.52 + 0.19 * sin(s * 0.21 + side) + 0.13 * cos(x * 2.7 + s);
          shades.push(tone * (0.4 + 0.22 * cos(s * 0.07 + x * 0.26)), tone * 0.092, tone * 0.071);
          tex.push(x / 5, s / 6);
          if (i && j) tri.push(n - 20, n - 19, n, n, n - 1, n - 20);
        }
      }
      for (let i = 0; i < 62; i++) {
        const s = start + rand() * 80;
        const x = i < 15 ? 1.6 + rand() * 3.4 : 5 + rand() * 37;
        if (collapseStations.some((station) => Math.abs(s - station) < 3)) continue;
        const X = center(s) + side * (half + x),
          y = earth(s, x);
        const burn = 0.5 + 0.5 * sin(s * 0.108 + side * 2);
        const kind = rand() < burn * 0.61 ? 2 : rand() < 0.5 ? 1 : 0;
        tmp.position.set(X, y, -s);
        tmp.rotation.set((rand() - 0.5) * 0.24, rand() * tau, side * (rand() - 0.56) * 0.27);
        const h = 0.63 + rand() * 0.72;
        tmp.scale.set(0.74 + rand() * 0.48, h, h);
        tmp.updateMatrix();
        trees[kind].push(tmp.matrix.clone());
        if (rand() < 0.18 + 0.53 * burn) {
          const height = 4 + rand() * (kind === 2 ? 18 : 8);
          plume(X, y - 1, -s, 3 + rand() * 3, height, 0);
          plume(X, y + height * 0.18, -s, 7, 14, 1);
          if (x < 9) plume(X - side * 0.53, y, -s + 0.82, 3.8, 5 + rand() * 5, 0);
        }
      }
      for (let i = 0; i < 100; i++) {
        const s = start + rand() * 80,
          x = 0.82 + rand() * 6;
        tmp.position.set(center(s) + side * (half + x), earth(s, x), -s);
        const w = 0.08 + 0.64 * rand() ** 3;
        tmp.rotation.set(0.1, rand() * tau, rand() * 0.87);
        tmp.scale.set(w, w * 0.92, w * 1.22);
        tmp.updateMatrix();
        stones.push(tmp.matrix.clone());
        if (i < 11) {
          tmp.rotation.set(PI * 0.5 - 0.24, (rand() - 0.5) * 0.68, 0.04, 'YXZ');
          tmp.scale.set(0.22 + rand() * 0.26, 2 + rand() * 4, 0.4);
          tmp.position.y += 0.24;
          tmp.position.x += side * 1.2;
          tmp.updateMatrix();
          logs.push(tmp.matrix.clone());
          plume(tmp.position.x, tmp.position.y - 0.48, -s, 3, 1 + rand() * 3, 0);
        }
      }
    }
    function instances(geo, mat, list) {
      const mesh = new T.InstancedMesh(geo, mat, list.length);
      list.forEach((m, i) => mesh.setMatrixAt(i, m));
      group.add(mesh);
    }
    trees.forEach((list, k) => models[k].forEach(([geo, mat]) => instances(geo, mat, list)));
    instances(log, burnt, logs);
    instances(coal, burnt, stones);
    function surface(p, coords, indices, key, data, size, mat) {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(p, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(coords, 2));
      g.setAttribute(key, new T.Float32BufferAttribute(data, size));
      g.setIndex(indices);
      if (key === 'color') g.computeVertexNormals();
      group.add(new T.Mesh(g, mat));
    }
    surface(bank, tex, tri, 'color', shades, 3, ground);
    surface(pos, uv, indexes, 'spray', params, 4, fire);
  }
  const falling = collapseStations.map((s, i) => {
    const side = i % 2 ? 1 : -1;
    const pivot = new T.Group();
    const x = side * (half + 4.4);
    pivot.position.set(center(s) + x, floor(s, side * half) + 1, -s);
    pivot.scale.setScalar(1.34);
    for (const [g, m] of models[1]) pivot.add(new T.Mesh(g, m));
    scene.add(pivot);
    return { s, side, pivot };
  });
  return (t, p) => {
    fire.uniforms.clock.value = t;
    fire.uniforms.density.value = scene.fog?.density || 0.014;
    const horizon = Math.min(221, 2.45 / fire.uniforms.density.value);
    const behind = p.rear || p.trick || p.cause ? 255 : 106;
    for (const { start, group } of chunks) group.visible = p.s > start - horizon && p.s < start + behind;
    for (const { s, side, pivot } of falling) {
      const d = s - p.s;
      pivot.visible = d < 170 && d > -166;
      if (!pivot.visible) continue;
      if (s > 1810) {
        // The pressure front snaps these trees away from the driving line.
        const age = front(p.s) - s;
        const tilt = 0.19 * smooth(age, 0, 15) + 1.16 * smooth(age, 9, 92);
        pivot.rotation.set(-tilt * (0.68 + 0.21 * cos(s)), 0.12 * sin(s), -side * (tilt * 0.73 + 0.04));
        continue;
      }
      // The crown first sweeps overhead, then hits the ground behind the rider.
      const tilt = 0.095 + 0.66 * smooth(-d, -89, 0) + 0.82 * smooth(-d, 3, 29);
      pivot.rotation.set(0.02, 0, side * tilt);
    }
  };
}
