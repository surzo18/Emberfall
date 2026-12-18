import * as T from 'three';
import { center, floor } from './course.js';
import { freshHazards, hazardPose } from './hazards.js';
import { random } from './surfaces.js';

const { sin, cos, PI } = Math;

// Pull apart contiguous patches of the shell around an incandescent core.
// Shared vertex displacement keeps triangles in the same patch joined.
function shell(M, rand) {
  const body = new T.Group();
  const basalt = new T.IcosahedronGeometry(1, 12);
  const crust = basalt.attributes.position;
  const colors = [];
  const seeds = Array.from({ length: 38 }, () =>
    new T.Vector3().setFromSphericalCoords(1, Math.acos(2 * rand() - 1), rand() * PI * 2),
  );
  const tmp = new T.Vector3(),
    v = new T.Vector3();
  for (let i = 0; i < crust.count; i += 3) {
    tmp.set(0, 0, 0);
    for (let j = 0; j < 3; j++) tmp.add(v.fromBufferAttribute(crust, i + j));
    const plate = seeds.reduce((best, c) => (tmp.dot(best) > tmp.dot(c) ? best : c));
    const shade = 0.09 + 0.055 * rand() + 0.04 * plate.y;
    for (let j = 0; j < 3; j++) {
      v.fromBufferAttribute(crust, i + j);
      const scale =
        0.94 +
        0.055 * sin(7 * v.x + v.z) * sin(8 * v.y - 4 * v.z) +
        0.037 * cos(15 * v.z) * sin(9 * v.x + v.y);
      v.lerp(plate, 0.079).multiplyScalar(scale + 0.084);
      crust.setXYZ(i + j, v.x, v.y, v.z);
      colors.push(shade * 1.1, shade * 0.83, shade * 0.91);
    }
  }
  basalt.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  basalt.computeVertexNormals();
  body.add(new T.Mesh(basalt, M.rock), new T.Mesh(new T.IcosahedronGeometry(0.936, 7), M.lava));
  return body;
}

// Thin glowing annulus and chevrons hug the real road mesh even when the
// boulder runs across a bend. Their arrows point toward clear pavement.
function marker(parent, r, side) {
  const points = [],
    colors = [];
  const put = (x, z, c) => {
    points.push([x, z]);
    colors.push(...c);
  };
  const hot = [1, 0.085, 0.01],
    white = [1, 0.82, 0.39];
  for (let i = 0; i < 72; i++) {
    const a = (i / 36) * PI,
      b = ((i + 1) / 36) * PI;
    const inner = r + 0.12,
      outer = r + (i % 6 < 4 ? 0.53 : 0.23);
    for (const [angle, radius] of [
      [a, inner],
      [a, outer],
      [b, outer],
      [a, inner],
      [b, outer],
      [b, inner],
    ]) {
      put(cos(angle) * radius, sin(angle) * radius, i % 6 === 0 ? white : hot);
    }
  }
  for (const row of [-1, 1])
    for (const offset of [-1.4, 0, 1.4]) {
      for (const [u, v] of [
        [0, 0],
        [1, 1],
        [1, 0],
        [0, 0],
        [0, 1],
        [1, 1],
      ]) {
        put(side * (u * 0.81 + offset + v * 0.54), r + 1.85 + row * u * 1.3, white);
      }
    }
  const geo = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(points.length * 3), 3).setUsage(T.DynamicDrawUsage);
  geo.setAttribute('position', pos);
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  const mat = new T.MeshBasicMaterial({
    vertexColors: true,
    transparent: true,
    side: T.DoubleSide,
    depthWrite: false,
  });
  const decal = new T.Mesh(geo, mat);
  decal.frustumCulled = false;
  parent.add(decal);
  return (s, x, t) => {
    for (let i = 0; i < points.length; i++) {
      const [a, b] = points[i],
        d = s - b;
      pos.setXYZ(i, center(d) + x + a, floor(d, x + a) + 0.115, -d);
    }
    pos.needsUpdate = true;
    mat.opacity = 0.86 + 0.14 * sin(9 * t);
  };
}

// The tall interior travels faster than the cooling ropes on the surface.
// Mesh width and drift use the same local coordinates at every height.
function fountain(M, rand) {
  const plume = new T.Group();
  const jet = new T.ShaderMaterial({
    uniforms: { clock: M.lava.uniforms.clock, fields: M.lava.uniforms.fields },
    side: T.DoubleSide,
    vertexShader: `
    uniform float clock;
    varying vec2 coord;
    void main(){
      coord=uv;
      vec3 p=position;
      float u=uv.y;
      float swirl=2.8*clock-u*7.;
      p.xz+=u*vec2(sin(swirl),.48*cos(swirl))*.57;
      p.xz*=.98+.11*sin(13.*u-6.*clock);
      p.y*=1.+.055*cos(swirl*2.+4.*p.x);
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
    }`,
    fragmentShader: `
    uniform float clock;
    uniform sampler2D fields;
    varying vec2 coord;
    void main(){
      vec2 uv=coord*vec2(2.,1.4)-vec2(.045,1.18)*clock;
      vec4 f=texture2D(fields,uv);
      float heat=.58+.5*f.a+.4*f.g-.72*f.r-.49*coord.y;
      vec3 col=mix(vec3(.86,.06,.008),vec3(1.,.51,.045),smoothstep(.2,.72,heat));
      col=mix(col,vec3(1.,.97,.64),smoothstep(.69,.94,heat));
      gl_FragColor=vec4(col,1.);
    }`,
  });
  const geometry = new T.CylinderGeometry(0.11, 1, 14, 16, 24, false).translate(0, 6.3, 0);
  for (let i = 0; i < 7; i++) {
    const a = (i * PI) / 3;
    const piece = new T.Mesh(geometry, jet);
    const width = i === 0 ? 2.16 : 0.65 + 0.33 * rand();
    piece.scale.set(width, i === 0 ? 1.14 : 0.39 + 0.49 * rand(), width);
    if (i) {
      piece.position.set(1.35 * cos(a), 0, 1.35 * sin(a));
      piece.rotation.set(0.16 * sin(a), a, -0.14 * cos(a), 'ZXY');
    }
    plume.add(piece);
  }
  return plume;
}

function sparks(parent, rand, roller) {
  const count = roller ? 130 : 380;
  const spray = new T.InstancedMesh(new T.IcosahedronGeometry(1), new T.MeshBasicMaterial(), count);
  spray.instanceMatrix.setUsage(T.DynamicDrawUsage);
  spray.frustumCulled = false;
  const tmp = new T.Object3D();
  const seeds = Array.from({ length: count }, (_, i) => {
    const a = 2 * PI * rand(),
      dist = rand();
    const h = roller ? 0.27 + rand() ** 3 * 3 : 4 + rand() ** 0.65 * 17;
    const reach = roller ? 2.74 + 1.21 * dist : 1.55 + 3.73 * dist;
    const color = i % 7 === 0 ? 0x43222d : i % 3 === 0 ? 0xff500d : 0xffcb43;
    spray.setColorAt(i, new T.Color(color));
    return {
      x: cos(a) * reach,
      z: sin(a) * reach,
      phase: rand(),
      h,
      a,
      size: 0.027 + 0.15 * rand() ** 3,
      rate: 1.82 / Math.sqrt(h),
    };
  });
  parent.add(spray);
  return (t, height) => {
    for (let i = 0; i < count; i++) {
      const v = seeds[i],
        u = (v.phase + t * v.rate) % 1;
      const d = roller ? 0.6 + u * 0.58 : 0.18 + u * 0.82;
      tmp.position.set(v.x * d, height * 4 * u * (1 - u) * v.h, v.z * d + (roller ? u * 8 : 0));
      const size = v.size * Math.min(1, (1 - u) * 5) * Math.min(1, height);
      tmp.rotation.set(v.a + u * 5, v.x, 0);
      tmp.scale.set(size, size * (1 + Math.abs(0.5 - u) * 3), size);
      tmp.updateMatrix();
      spray.setMatrixAt(i, tmp.matrix);
    }
    spray.instanceMatrix.needsUpdate = true;
  };
}

export function createHazards(scene, M, level) {
  const rand = random(40245);
  const hot = new T.SpriteMaterial({
    map: M.glow,
    color: 0xff4b0d,
    opacity: 0.94,
    depthWrite: false,
    transparent: true,
    blending: T.AdditiveBlending,
  });
  const list = freshHazards().hazards.map((station) => {
    const roller = station.kind === 'roller';
    const group = new T.Group(),
      source = new T.Group();
    group.add(source);
    scene.add(group);
    const body = roller ? shell(M, rand) : fountain(M, rand);
    source.add(body);
    const decal = marker(group, station.r, Math.sign(station.x));
    const spray = sparks(source, rand, roller);
    const glow = new T.Sprite(hot);
    source.add(glow);
    return (p, o) => {
      const d = o.s - p.s,
        t = p.elapsed;
      group.visible = !o.struck && d < 106 && d > -50;
      if (!group.visible) return;
      const { x, s, height } = hazardPose(o, p.s);
      source.position.set(center(s) + x, floor(s, x), -s);
      decal(s, x, t);
      if (roller) {
        body.position.y = o.r * 0.94 + height;
        body.scale.setScalar(o.r);
        body.rotation.set((o.s - s) / o.r, 0.19 * sin(d * 0.073), 0.22 * cos(d * 0.062), 'YXZ');
        glow.position.set(0, 0.27, 1.2);
        glow.scale.set(12, 5, 1);
        spray(t, 1 - T.MathUtils.smoothstep(height, 1, 7));
      } else {
        const power = 0.04 + height * 0.96;
        body.scale.y = power;
        glow.position.set(0, 1 + height * 4, 2.4);
        glow.scale.set(12 + 4 * height, 6 + height * 24, 1);
        spray(t, 0.1 + 0.9 * height);
      }
    };
  });
  return (t, p) => list.forEach((draw, i) => draw(p, p.hazards[i]));
}
