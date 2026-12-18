import * as T from 'three';
import { center, elevation, floor } from './course.js';
import { random } from './surfaces.js';

// Build irregular strips directly into material batches. Large faces use metres
// for texture coordinates to keep the size of the basalt grain consistent.
function batch() {
  const pos = [],
    uv = [],
    rgb = [],
    indices = [];
  function grid(n, m, vertex) {
    for (let j = 0; j <= m; j++)
      for (let i = 0; i <= n; i++) {
        const [x, y, z, shade, u, v, heat = 0] = vertex(i / n, j / m, i, j);
        const k = pos.length / 3;
        pos.push(x, y, z);
        rgb.push(shade * 0.94 + heat, shade * 0.82 + heat * 0.115, shade * 1.1 + heat * 0.025);
        uv.push(u / 13, v / 19);
        const a = k - n - 2;
        if (i && j) indices.push(a, a + 1, k, a, k, k - 1);
      }
  }
  function finish(group, material) {
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new T.Float32BufferAttribute(rgb, 3));
    g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
    g.setIndex(indices);
    g.computeVertexNormals();
    group.add(new T.Mesh(g, material));
  }
  return { grid, finish };
}

// Below the rider, preserve the broad channels of a lava field even when
// the small-scale flow pattern has receded into a single mip level.
function lakeMaterial(magma) {
  return new T.ShaderMaterial({
    uniforms: magma.uniforms,
    side: T.DoubleSide,
    vertexShader: `
    varying vec3 p;
    void main(){
      p=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix * modelViewMatrix * vec4(position,1.);
    }`,
    fragmentShader: `
    uniform sampler2D fields;
    uniform float clock;
    varying vec3 p;
    void main(){
      vec2 v=p.xz*vec2(.0046,.0029)+vec2(0.,clock*.004);
      vec2 warp = texture2D(fields,v*.54).gb-.5;
      vec4 plates=texture2D(fields, v+.092*warp);
      vec4 small=texture2D(fields, v*3.1+.08*warp-vec2(clock*.002,0.));
      float heat=.23 + .51*warp.x + .21*warp.y - plates.r + .21*(small.a-.5);
      heat=max(heat,.044-.76*small.r);
      vec3 c=mix(vec3(.181,.075,.1),vec3(.62,.094,.035),smoothstep(-.37,.01,heat));
      c=mix(c,vec3(1.,.26,.016),smoothstep(-.07,.08,heat));
      c=mix(c,vec3(1.,.72,.27),smoothstep(.05,.46,heat));
      float haze=smoothstep(80.,315.,length(cameraPosition-p));
      gl_FragColor=vec4(mix(c,vec3(.62,.275,.22),haze*.82),1.);
    }`,
  });
}

function fireMaterial(M) {
  return new T.ShaderMaterial({
    uniforms: { clock: M.lava.uniforms.clock, glow: { value: M.glow } },
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
    vertexShader: `
      attribute vec4 spray;
      uniform float clock;
      varying vec4 tint;
      void main(){
        vec3 p=position;
        float age=fract(spray.x+clock*spray.y);
        float arc=4.*age*(1.-age);
        float halo=step(spray.y,0.);
        float phase=clock*2.7+spray.x*32.;
        float size=spray.w;
        if(halo<.5){
          p.y+=spray.z*arc;
          p.xz+=vec2(cos(spray.x*937.),sin(spray.x*937.))*age*spray.z*.58;
          tint=vec4(1.,.37+.49*arc,.13,arc*.96);
        } else {
          tint=vec4(1.,.145,.022,.47+.094*sin(phase));
          size*=1.+.08*cos(phase);
        }
        vec4 mv=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(size*680./max(1.,-mv.z),1.,224.);
        tint.a*=smoothstep(3.,16.,-mv.z)*(1.-smoothstep(130.,295.,-mv.z));
      }`,
    fragmentShader: `
      varying vec4 tint;
      uniform sampler2D glow;
      void main(){
        float a=texture2D(glow,gl_PointCoord).a;
        gl_FragColor=vec4(tint.rgb,tint.a*a);
      }`,
  });
}

export function createChasms(scene, M, level) {
  const basalt = M.rock.clone();
  basalt.side = T.DoubleSide;
  const pool = lakeMaterial(M.lava),
    fire = fireMaterial(M);
  const chunks = level.rifts.map(({ start, end, final }, index) => {
    const rand = random(8137 + index * 193);
    const group = new T.Group();
    group.name = 'Kaldera / rift ' + (index + 1);
    scene.add(group);
    const rock = batch(),
      lava = batch(),
      width = end - start;
    const bottom = elevation(end) - (final ? 106 : 89);
    const columns = index === 1;
    const embers = [],
      seeds = [];
    function spark(s, x, y, size, lift = 0) {
      embers.push(center(s) + x, y, -s);
      seeds.push(rand(), lift ? (1 + rand() * 0.45) / Math.sqrt(lift * 0.69) : 0, lift, size);
    }
    function vent(s, x, y, power) {
      spark(s, x, y + 1, 36);
      for (let j = 0; j < 68; j++)
        spark(s, x, y, 0.35 + rand() ** 3 * 1.7, (0.11 + 0.89 * rand() ** 2) * power);
    }
    const lake = new T.Mesh(new T.PlaneGeometry(390, width + 30), pool);
    lake.rotation.x = -Math.PI * 0.5;
    lake.position.set(center((start + end) / 2), bottom, -(start + end) / 2);
    if (!final) group.add(lake);

    // Every tower grows from the lake floor. Upper rings slope and narrow
    // independently to create sheared crowns and fractured, lit strata.
    function tower(s, x, radius, top, facets = columns ? 6 : 8) {
      const rot = rand() * 6.28,
        tilt = (rand() - 0.5) * 0.49;
      const base = bottom - 5,
        h = top - base,
        light = 0.081 + 0.102 * rand();
      const cut = columns ? 0.15 : 0.52;
      const ridges = Array.from({ length: facets }, () => 0.89 + rand() * 0.2);
      const rings = [0, 0.09, 0.38, 0.72, 0.92, 1, 1];
      const radii = columns ? [1.23, 1.08, 1.02, 1, 0.99, 0.87, 0] : [1.45, 1.26, 1.07, 0.97, 0.76, 0.44, 0];
      rock.grid(facets, 6, (u, v, i, j) => {
        const angle = rot + u * Math.PI * 2;
        const w = radii[j] * ridges[i % facets] * radius;
        const t = rings[j],
          dx = Math.cos(angle) * w,
          dz = Math.sin(angle) * w;
        const y = base + h * t + cut * (dx * Math.cos(rot * 5) + dz * Math.sin(rot * 5));
        const l = light * (0.34 + 0.68 * t) * (j === 5 ? 1.52 : 1) * (0.9 + 0.12 * Math.sin(angle * 5));
        return [
          center(s) + x + dx + radius * t * tilt,
          y,
          -s + dz,
          l,
          u * radius * 6,
          y + dz * 0.42,
          j < 2 ? 0.92 * (1 - j * 0.8) : 0,
        ];
      });
    }
    // Basalt shelves close the lip right up to the exact road vertices.
    // Keep the drop sheer in the landing corridor.
    for (const edge of [start, end]) {
      const direction = edge === start ? 1 : -1;
      const y = elevation(edge);
      rock.grid(176, 14, (u, v) => {
        const x = (u - 0.5) * 88;
        const cap = floor(edge, T.MathUtils.clamp(x, -9.5, 9.5)) - Math.max(0, Math.abs(x) - 14) * 0.29;
        const depth = (cap - bottom + 7) * v;
        const out = T.MathUtils.smoothstep(depth, 31, 86) * (5 + 2 * Math.cos(x * 0.43) + rand() * 5);
        const fire = Math.exp(-0.32 * Math.abs(Math.abs(x) - 12)) * 0.47;
        return [
          center(edge) + x,
          cap - depth,
          -edge - direction * out,
          0.069 + rand() * 0.083,
          x,
          cap - depth,
          fire + 0.6 * v ** 9,
        ];
      });
      // Jagged apron where the narrow road terminates.
      for (let j = 0; j < 45; j++) {
        const s = edge + direction * (3 + rand() * 12);
        const x = (rand() - 0.5) * 92;
        tower(s, x, 3 + rand() * 7, Math.min(y, elevation(s)) - 39 - rand() * 45);
      }
    }

    if (final) {
      rock.finish(group, basalt);
      return { start, end, group };
    }
    // Lava tongues branch on the way down and widen into impact pools.
    function fall(s, x, y, side, along, w) {
      const offset = rand() * 6.28;
      for (let n = -1; n <= 1; n++) {
        const spread = w * (n === 0 ? 0.34 : 0.145);
        lava.grid(4, 26, (u, v) => {
          const a = Math.sin(offset + 9 * v + n * 2) * w * 0.14;
          const across =
            n * w * (0.27 + 0.29 * v) +
            a * v +
            (u - 0.5) * 2 * spread * (1 + 0.34 * Math.sin(20 * v + n + offset));
          const outward =
            (0.12 + Math.sqrt(v) * (2.1 + w * 0.4) + 0.43 * Math.sin(u * 3.14 + v * 21 + n)) *
            (side ? 1 : 1 + 3.45 * v);
          const xx = x + side * (outward - 10 * Math.exp(-93 * v)) + along * across;
          const ss = s + along * outward + side * across;
          const z = y - (y - bottom + 3) * v;
          return [center(s) + xx, z, -ss, 1, across, z];
        });
      }
      for (let j = 0; j < 8; j++) {
        const v = j / 8;
        spark(s + along * (2 + v * 11), x + side * 6, y - (y - bottom) * v, 2.1 * w + 8);
      }
      vent(s + along * 16, x + side * 6, bottom, 30);
    }
    for (const side of [-1, 1]) {
      for (const edge of [start, end])
        fall(edge, side * 12, floor(edge, side * 9.5) - 0.07, 0, edge === start ? 1 : -1, 4.7);
      // A low basalt caldera, a towering column forest, then an open
      // crater with fountains shooting out of the molten basin.
      rock.grid(92, 12, (u, v) => {
        const s = start + width * u;
        const rim = elevation(s) + (columns ? 55 : final ? -15 : 12) + Math.cos(s * 0.053) * 21 + rand() * 16;
        const x = side * (88 + Math.sin(s * 0.081) * 11 + rand() * 13);
        const y = bottom - 5 + (rim - bottom + 5) * v;
        return [center(s) + x, y, -s, 0.083 + 0.078 * rand(), s, y, (1 - v) ** 6 * 0.79];
      });
      for (let j = 0; j < (columns ? 124 : 69); j++) {
        const s = start + rand() * width;
        const radius = columns ? 3 + rand() * 4 : 4 + rand() * 10;
        const x = side * (48 + radius * 1.6 + rand() * 29);
        const ridge = 0.5 + 0.5 * Math.sin(0.066 * s + side * 4);
        const top = elevation(s) + (columns ? 12 : final ? -51 : -28) + ridge * 41 + rand() * 29;
        tower(s, x, radius, top);
      }
      for (let j = 0; j < 27; j++) {
        const s = start + rand() * width;
        const x = side * (rand() * 50 + 3);
        tower(s, x, 2 + rand() * 8, elevation(s) - 44 - rand() * 41);
      }
      const count = columns ? 2 : final ? 5 : 3;
      for (let j = 0; j < count; j++) {
        const s = start + (width * (j + 0.26 + rand() * 0.48)) / count;
        const y = elevation(s) + rand() * 24 + (columns ? 20 : final ? -24 : -6);
        tower(s, side * 64, 11, y);
        fall(s, side * 54, y - 4, -side, 0, 5 + rand() * 5);
      }
    }
    for (let j = 0; j < (final ? 19 : 6); j++) {
      const s = start + width * rand();
      const x = (rand() - 0.5) * 92;
      vent(s, x, bottom, Math.min(elevation(s) - bottom - 38, (final ? 98 : 47) * (0.51 + rand() * 0.72)));
    }
    rock.finish(group, basalt);
    lava.finish(group, M.lava);
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(embers, 3));
    g.setAttribute('spray', new T.Float32BufferAttribute(seeds, 4));
    group.add(new T.Points(g, fire));
    return { start, end, group };
  });
  return (_t, p) => {
    for (const { start, end, group } of chunks) group.visible = p.s > start - 236 && p.s < end + 181;
  };
}
