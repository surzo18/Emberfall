import * as T from 'three';
import { center, elevation } from './course.js';
import { random } from './surfaces.js';

// The blast travels faster than the board. The woods use this same front to
// break their trunks in sequence as it overtakes the rider at the last gate.
export const front = (s) => 1828 + 3.2 * (s - 1828);

const smooth = T.MathUtils.smoothstep;
function crust(M) {
  return new T.ShaderMaterial({
    uniforms: { fields: M.lava.uniforms.fields },
    vertexShader: `
      varying vec3 local;
      varying vec3 eye;
      varying float fire;
      void main(){
        local = position;
        fire = instanceColor.r;
        vec4 mv = modelViewMatrix * instanceMatrix * vec4(position,1.);
        eye = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D fields;
      varying vec3 local,eye;
      varying float fire;
      void main(){
        vec3 n=normalize(cross(dFdx(eye),dFdy(eye)));
        float rim=pow(1.-clamp(dot(n,-normalize(eye)),0.,1.),2.);
        vec2 st=(local.xy+local.z*vec2(.62,-.41))*.56;
        vec4 a=texture2D(fields,st);
        vec4 b=texture2D(fields,st*3.1+.14*a.gb);
        float heat=fire*(1.-smoothstep(.015,.23,a.r+.21*b.r-.095));
        float sun=max(.0,dot(n,normalize(vec3(-.6,.68,.3))));
        vec3 stone=vec3(.118,.076,.108)+vec3(.23,.18,.16)*(sun+b.a*.42);
        vec3 lava=mix(vec3(.94,.16,.012),vec3(1.,.88,.27),heat*heat);
        vec3 col=mix(stone,lava,heat)+vec3(.65,.12,.02)*(rim+.24)*fire;
        col=mix(col,vec3(.75,.33,.23),smoothstep(80.,290.,-eye.z)*.76);
        gl_FragColor=vec4(col,1.);
      }`,
  });
}

// A single pool holds the incandescent wake, flying spall and blast dust.
// The soft fade close to the camera keeps the path clear when banking.
function fallout(scene) {
  const capacity = 3600;
  const g = new T.BufferGeometry();
  const pos = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
  const sizes = new T.BufferAttribute(new Float32Array(capacity * 3), 3);
  g.setAttribute('position', pos);
  g.setAttribute('cloud', sizes);
  const points = new T.Points(
    g,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      vertexShader: `
      attribute vec3 cloud;
      varying vec2 tint;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(cloud.x*690./max(.1,-mv.z),1.,200.);
        tint=vec2(cloud.y,cloud.z*smoothstep(3.,16.,-mv.z)*(1.-smoothstep(150.,275.,-mv.z)));
      }`,
      fragmentShader: `
      varying vec2 tint;
      void main(){
        vec2 d=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(d,d));
        float heat=tint.x;
        vec3 c=mix(vec3(.17,.115,.138),vec3(1.,.185,.014),smoothstep(.0,.47,heat));
        c=mix(c,vec3(1.,.94,.53),smoothstep(.38,1.,heat*f));
        gl_FragColor=vec4(c,tint.y*f*f);
      }`,
    }),
  );
  points.frustumCulled = false;
  scene.add(points);
  let count = 0;
  return {
    add(x, y, z, size, heat, alpha) {
      if (count >= capacity || alpha <= 0) return;
      pos.setXYZ(count, x, y, z);
      sizes.setXYZ(count++, size, heat, alpha);
    },
    flush() {
      points.visible = count > 0;
      g.setDrawRange(0, count);
      if (count) pos.needsUpdate = sizes.needsUpdate = true;
      count = 0;
    },
  };
}

export function createBlast(scene, M, level) {
  const rand = random(3772);
  const end = level.rifts.find((r) => r.final).start;
  const geo = new T.IcosahedronGeometry(1, 1);
  const v = geo.attributes.position;
  for (let i = 0; i < v.count; i++) {
    const x = v.getX(i),
      y = v.getY(i),
      z = v.getZ(i);
    const r = 1 + 0.13 * Math.cos(x * 13 + y * 6 - z * 8) + 0.09 * Math.sin(z * 12 + x * 9);
    v.setXYZ(i, x * r, y * r, z * r);
  }
  const shells = new T.InstancedMesh(geo, crust(M), 512);
  shells.frustumCulled = false;
  scene.add(shells);
  const tmp = new T.Object3D(),
    color = new T.Color();
  let n = 0;
  function chunk(x, y, s, w, h, d, turn, side, heat) {
    tmp.position.set(x, y, -s);
    tmp.rotation.set(turn * 0.76, turn * side, side * turn * 0.52);
    tmp.scale.set(w, h, d);
    tmp.updateMatrix();
    shells.setMatrixAt(n, tmp.matrix);
    shells.setColorAt(n++, color.setRGB(heat, 0, 0));
  }
  const particles = fallout(scene);
  const shots = [
    // Trigger station, crossing station, side, height above the slope, size.
    [-584, -459, -1, 21, 3.8],
    [-273, -175, 1, 16, 3.6],
    [5, 106, -1, 22, 4.2],
    [491, 613, 1, 23, 4.7],
    [1376, 1495, -1, 22, 3.7],
    [1684, 1801, 1, 21, 4.2],
    [1819, 1940, -1, 28, 5.3],
    [1841, 1990, 1, 36, 6.1],
    [1914, 2050, -1, 33, 5.5],
    [2020, 2174, 1, 41, 6.6],
    [2151, 2284, -1, 34, 4.8],
    [2322, 2440, 1, 22, 4.8],
  ].map(([start, s, side, height, r]) => ({ start, s, side, height, r, time: null }));
  const wakes = Array.from({ length: 320 }, () => [rand(), rand() - 0.5, rand() - 0.5, rand()]);
  function comet(o, p) {
    if (p.s < o.start) {
      o.time = null;
      return;
    }
    if (p.s > o.s + 90) return;
    if (o.time === null) o.time = p.elapsed;
    const age = p.elapsed - o.time;
    if (age > 3.7) return;
    const { s, r, height } = o,
      side = o.side * (p.pattern & 1 ? -1 : 1);
    const base = center(s),
      ground = elevation(s) + height;
    // The wake samples earlier positions on the same parabolic trajectory.
    const u = age - 1.42;
    const q = s + 23 * u;
    const x = base + side * 94 * u,
      y = ground - 16 * u - 9 * u * u;
    const fade = smooth(age, 0, 0.32) * (1 - smooth(age, 2.77, 3.6));
    chunk(x, y, q, r * 1.14, r * 0.93, r, u * 2.7, side, 1);
    for (const [a, b, c, k] of wakes) {
      const tail = a * 1.26;
      if (tail > age) continue;
      const v = u - tail;
      const sparks = k < 0.51;
      const spread = r * (1.46 + a * (sparks ? 5 : 1.55));
      const size = sparks ? 0.09 + 0.51 * (1 - a) : r * (1.37 + 3.3 * a);
      const heat = sparks ? 0.59 + 0.4 * k : 0.99 - smooth(a, 0.02, 0.57);
      particles.add(
        base + side * 94 * v,
        ground - 16 * v - 9 * v * v + b * spread - 3 * a * a,
        -(s + 23 * v + c * spread),
        size,
        heat,
        fade * (1 - a) * (sparks ? 1.6 : 0.83),
      );
    }
    particles.add(x, y, -q + r, 11 * r, 0.5, fade * 0.56);
  }

  // A splintered rock shelf in front of the cliff separates outward as
  // the bridge breaks. Small blocks get the greatest launch velocity.
  const ledge = Array.from({ length: 172 }, (_, i) => {
    const side = i % 2 ? 1 : -1;
    const s = end + rand() * 11;
    const x = side * (11 + rand() * 38);
    const big = i < 52;
    const w = big ? 3 + rand() * 5 : 0.5 + rand() * 1.9;
    return {
      s,
      x,
      side,
      w,
      h: w * (0.7 + rand()),
      y: elevation(end) - 6 - rand() * 6,
      start: end - 42 + rand() * 24 + Math.abs(x) * 0.24,
      vx: side * (6 + rand() * 18),
      vy: big ? rand() * 14 : 13 + rand() * 25,
      vs: 6 + rand() * 21,
      spin: rand() * 1.8 - 1,
      time: null,
    };
  });
  const sea = elevation(level.length) - 6;
  function fracture(p) {
    if (p.s < end - 211 || p.s > end + 245) return;
    for (const b of ledge) {
      if (p.s < b.start) b.time = null;
      else if (b.time === null) b.time = p.elapsed;
      const age = b.time === null ? 0 : p.elapsed - b.time;
      const s = b.s + age * b.vs,
        x = center(end) + b.x + b.vx * age;
      const y = b.y + age * (b.vy - 8.5 * age);
      if (y < sea - b.h) continue;
      chunk(x, y, s, b.w, b.h, b.w * 1.34, b.spin * (0.3 + age), b.side, 0.12 + 0.68 * smooth(age, 0, 0.9));
      if (age > 0 && age < 2.1) {
        const a = age / 2.1;
        particles.add(
          x - b.vx * a,
          y - b.vy * a,
          -s + b.vs * a,
          b.w * (1.6 + 3 * a),
          0.45 * (1 - a),
          0.7 * (1 - a),
        );
      }
    }
  }

  // Clusters on both sides of the escape line streak past the wingsuit.
  // Leave the central 62 m clear throughout each fragment's flight.
  const ejecta = Array.from({ length: 226 }, (_, i) => {
    const s = end + 46 + rand() * 340,
      side = i % 2 ? 1 : -1;
    const r = 0.34 + rand() ** 4 * 9;
    return {
      s,
      side,
      r,
      offset: 32 + rand() * 54 + r * 1.5,
      high: rand() * 67 - 28,
      trigger: s - 164 - rand() * 30,
      turn: rand() * 5,
      speed: rand() * 2.2 + 1,
      time: null,
    };
  });
  function shower(p) {
    if (p.s < end - 176 || p.s > end + 455) return;
    for (const b of ejecta) {
      if (p.s < b.trigger) {
        b.time = null;
        continue;
      }
      if (p.s > b.s + 120) continue;
      if (b.time === null) b.time = p.elapsed;
      const age = p.elapsed - b.time;
      const s = b.s + age * 7;
      const x = center(s) + b.side * (b.offset + Math.max(0, 4 - age) * 6);
      const u = age - 3.85;
      const y = elevation(s) + b.high - u * (39 + u * 5);
      if (y < sea) continue;
      const r = b.r;
      chunk(
        x,
        y,
        s,
        r * 1.3,
        r * 0.87,
        r,
        b.turn + age * b.speed,
        b.side,
        0.29 + 0.57 * Math.sin(b.turn) ** 2,
      );
      if (r > 2) {
        for (let i = 1; i <= 5; i++) {
          const a = i / 5;
          particles.add(x + b.side * a * 3, y + a * 11, -s + 2 * a, 1.9 * r, 0.5 - 0.45 * a, 0.69 - 0.56 * a);
        }
      }
    }
  }
  const dust = Array.from({ length: 520 }, () => [rand(), rand(), rand(), rand()]);
  function shock(p) {
    const f = front(p.s);
    if (f < 1680 || f > 2020) return;
    const power = smooth(f, 1680, 1800) * (1 - smooth(f, 1930, 2020)) * (p.stable ? 0.4 : 1);
    for (const [a, b, c, k] of dust) {
      const side = a < 0.5 ? -1 : 1;
      const x = side * (11 + 52 * Math.abs(a - 0.5));
      const s = f - 19 * c - x * x * 0.013;
      const y = elevation(s) + b * 27 + Math.sin(k * 21 + f * 0.08) * 2;
      particles.add(
        center(s) + x,
        y,
        -s,
        k < 0.32 ? 9 + b * 7 : 0.16 + k * 0.48,
        k < 0.32 ? 0.03 : 0.91,
        power * (k < 0.32 ? 0.42 : 1),
      );
    }
  }
  let previous = null;
  return (_t, p) => {
    n = 0;
    if (previous !== p) {
      previous = p;
      for (const set of [shots, ledge, ejecta]) for (const b of set) b.time = null;
    }
    if (!p.free && p.status !== 'ready') {
      for (const shot of shots) comet(shot, p);
      shock(p);
      fracture(p);
      shower(p);
    }
    particles.flush();
    shells.visible = n > 0;
    shells.count = n;
    if (n) shells.instanceMatrix.needsUpdate = shells.instanceColor.needsUpdate = true;
  };
}
