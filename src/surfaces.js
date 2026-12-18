import * as T from 'three';
export function random(seed = 817) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function paint(size, draw) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  draw(canvas.getContext('2d'), size);
  const t = new T.CanvasTexture(canvas);
  t.colorSpace = T.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}
export function materials() {
  const rand = random();
  const noise = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  function n(x, y, k, height = k) {
    let a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b;
    const f = (i, j) => noise[(i & (k - 1)) + ((j & (height - 1)) << 8)];
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (
      ((1 - u) * f(a, b) + u * f(a + 1, b)) * (1 - v) + v * ((1 - u) * f(a, b + 1) + u * f(a + 1, b + 1))
    );
  }
  // Difference between the two closest cooling centres. Repeat the cells at
  // both edges so the fractures continue cleanly across the tile boundary.
  function fissure(x, y, k) {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    let first = Infinity,
      second = Infinity;
    for (let i = ix - 1; i <= ix + 1; i++)
      for (let j = iy - 1; j <= iy + 1; j++) {
        const id = (i & (k - 1)) + ((j & (k - 1)) << 8);
        const dx = i + 0.5 + noise[id] * 0.79 - x;
        const dy = j + 0.5 + noise[id + 113] * 0.79 - y;
        const d = dx * dx + dy * dy;
        if (d < first) {
          second = first;
          first = d;
        } else if (d < second) second = d;
      }
    return Math.sqrt(second) - Math.sqrt(first);
  }

  function repeat(t) {
    t.wrapS = t.wrapT = T.RepeatWrapping;
    t.generateMipmaps = true;
    t.minFilter = T.LinearMipmapLinearFilter;
    t.magFilter = T.LinearFilter;
    t.needsUpdate = true;
    return t;
  }
  function surface(road) {
    const size = 512;
    const heights = new Float32Array(size * size);
    const tex = paint(size, (g, w) => {
      const pixels = g.createImageData(w, w);
      for (let j = 0, k = 0; j < w; j++)
        for (let i = 0; i < w; i++, k++) {
          const u = i / w,
            v = j / w;
          const mass = n(u * 4, v * 4, 4) + 0.52 * n(u * 8, v * 8, 8);
          const mid = n(u * 16, v * 16, 16) + 0.61 * n(u * 32, v * 32, 32);
          const grain = n(u * 64, v * 64, 64) + 0.69 * n(u * 128, v * 128, 128);
          const grit = rand() - 0.5;
          let h, iron, edge;
          if (road) {
            // Scored strips of compressed ash alternate with looser gravel.
            const x = u + 0.026 * mass + 0.004 * mid;
            const grooves = n(x * 128, v * 4, 128, 4) + 0.54 * n(x * 256, v * 8, 256, 8);
            const dust = n(x * 32, v * 4, 32, 4);
            const gritBed = 0.68 + 0.44 * dust - 0.44 * mid;
            // Small gullies in the pumice bed run downhill. One sharp,
            // sun-facing side on each lip reads at speed through the mips.
            const grainLine = n(x * 16 + 0.23 * mid, v * 4, 16, 4);
            const furrow = Math.abs(grainLine + 0.1 * grooves);
            const rut = Math.max(0, 1 - furrow * 17);
            edge = Math.max(0, 1 - Math.abs(furrow - 0.082) * 28) * 0.52;
            iron = Math.max(0, mass - 0.62 * grain + dust * 0.71);
            h =
              0.19 * mass +
              0.18 * mid +
              0.21 * grooves +
              0.14 * dust +
              0.09 * edge -
              0.155 * rut +
              gritBed * (0.39 * grain + 0.32 * grit);
          } else {
            const vein = fissure(
              u * 8 + 0.45 * mass + 0.21 * mid + 0.075 * grain,
              v * 8 + 0.56 * mid + 0.15 * grain,
              8,
            );
            const fracture = Math.max(0, 1 - vein * 11);
            edge = Math.max(0, 1 - Math.abs(vein - 0.125) * 16) * Math.max(0, 0.68 + mid - grain);
            iron = Math.max(0, 0.27 + mass + grain * 0.52 - mid) * Math.max(0, 1 - vein * 3.1);
            // Vesicles and thin oxidized seams break up the basalt faces.
            const pits = Math.max(0, grain * 1.7 + grit * 0.67 - 0.48);
            const strata = n(u * 16, v * 128 + 6 * mass + mid, 16, 128);
            h =
              0.31 * mass +
              0.3 * mid +
              0.17 * strata +
              0.23 * grain +
              0.19 * grit -
              0.46 * fracture +
              edge * 0.12 -
              0.39 * pits;
          }
          heights[k] = h;
          const tone = (road ? 158 : 169) + h * 164 + edge * 11;
          pixels.data[4 * k] = tone + grain * 14 + 34 * iron;
          pixels.data[4 * k + 1] = tone;
          pixels.data[4 * k + 2] = tone + 5 - mid * 12 - 23 * iron;
          pixels.data[4 * k + 3] = 255;
        }
      g.putImageData(pixels, 0, 0);
      if (road) {
        // Fine angular gravel with a downslope shadow and warm upper facet.
        for (let i = 0; i < 4200; i++) {
          const x = rand() * w,
            y = rand() * w;
          const r = 0.44 + rand() ** 6 * 3.1;
          g.fillStyle = 'rgba(20,13,22,.55)';
          g.beginPath();
          g.moveTo(x - r, y + r * 0.1);
          g.lineTo(x - r * 0.12, y - r);
          g.lineTo(x + r, y - r * 0.55);
          g.lineTo(x + r * 0.66, y + r * 0.82);
          g.lineTo(x - r * 0.23, y + r * 1.3);
          g.fill();
          g.fillStyle = rand() < 0.07 ? 'rgba(234,125,62,.85)' : 'rgba(255,235,219,.61)';
          g.beginPath();
          g.moveTo(x - r, y);
          g.lineTo(x - r * 0.12, y - r);
          g.lineTo(x + r, y - r * 0.55);
          g.lineTo(x - r * 0.22, y - r * 0.24);
          g.fill();
        }
      }
    });
    // Bake wrap-aware tangent normals, keeping the per-frame shader cost low.
    const normals = new Uint8Array(size * size * 4);
    for (let j = 0, k = 0; j < size; j++)
      for (let i = 0; i < size; i++, k++) {
        const x = heights[j * size + ((i - 1) & 511)] - heights[j * size + ((i + 1) & 511)];
        const y = heights[((j + 1) & 511) * size + i] - heights[((j - 1) & 511) * size + i];
        const m = 127 / Math.sqrt(1 + x * x + y * y);
        normals.set([128 + x * m, 128 + y * m, 128 + m, 255], 4 * k);
      }
    const normalMap = new T.DataTexture(normals, size, size);
    normalMap.flipY = true;
    normalMap.anisotropy = 4;
    return { map: repeat(tex), normalMap: repeat(normalMap) };
  }
  const rock = new T.MeshStandardMaterial({
    ...surface(false),
    flatShading: true,
    roughness: 0.83,
    vertexColors: true,
    normalScale: new T.Vector2(1.42, 1.42),
  });
  const road = new T.MeshStandardMaterial({
    ...surface(true),
    roughness: 0.79,
    vertexColors: true,
    side: T.DoubleSide,
    normalScale: new T.Vector2(0.85, 0.85),
  });

  // One tile packs cooling-plate boundaries, a velocity field and clinker.
  const size = 512;
  const bytes = new Uint8ClampedArray(size * size * 4);
  for (let j = 0, k = 0; j < size; j++)
    for (let i = 0; i < size; i++, k += 4) {
      const u = i / size,
        v = j / size;
      const a = n(u * 4, v * 4, 4),
        b = n(v * 8, u * 8, 8);
      const detail = n(u * 32, v * 32, 32) + 0.63 * n(u * 64, v * 64, 64) + 0.29 * n(u * 128, v * 128, 128);
      const plate = fissure(u * 8 + a * 0.76 + detail * 0.13, v * 8 + b * 0.5 + detail * 0.16, 8);
      bytes[k] = plate * 325;
      bytes[k + 1] = 128 + 172 * a + 66 * b;
      bytes[k + 2] = 128 + 190 * n(v * 4 + 32, u * 4 + 32, 4) + 68 * n(u * 16, v * 16, 16);
      bytes[k + 3] = 128 + 148 * detail;
    }
  const fields = repeat(new T.DataTexture(new Uint8Array(bytes.buffer), size, size));
  const lava = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, fogColor: { value: new T.Color(0x865453) }, fields: { value: fields } },
    side: T.DoubleSide,
    vertexShader: `varying vec3 surfacePoint;
      varying float dist;
      void main(){
        vec4 v=vec4(position,1.);
        #ifdef USE_INSTANCING
          v=instanceMatrix*v;
        #endif
        // Omit group translation in texture space so the advancing wave
        // carries its own glowing crust instead of sliding through it.
        surfacePoint=mat3(modelMatrix)*v.xyz;
        vec4 q=modelViewMatrix*v;
        dist=-q.z;
        gl_Position=projectionMatrix*q;
      }`,
    fragmentShader: `varying vec3 surfacePoint;
      varying float dist;
      uniform sampler2D fields;
      uniform float clock;
      vec3 flow(vec2 uv, float rate){
        vec2 st=uv+vec2(0.,rate*clock);
        vec2 warp=texture2D(fields,st*.83+vec2(.013*clock,0.)).gb-.5;
        vec4 plates=texture2D(fields,st+.121*warp);
        vec4 rough=texture2D(fields,st*2.7+.17*warp+vec2(.006,-.028)*clock);
        float heat=.27-plates.r+.41*warp.x+.26*warp.y+.18*(rough.a-.5);
        // Dark rafts of cooling basalt, broken by hairline secondary veins.
        float filaments = .056-1.54*rough.r+.16*warp.x + .12*(plates.a-.5);
        heat=max(heat,filaments);
        // Narrow hot seams where crust shears against the secondary flow.
        float lace=(1.-smoothstep(.0,.09,rough.r))*smoothstep(.32,.68,rough.a);
        heat+=.19*lace + .08*(rough.a-.5);
        vec3 c=vec3(.070,.046,.069)+vec3(.21,.105,.094)*plates.a;
        c*=.81+.4*rough.a;
        c=mix(c,vec3(.55,.069,.018),smoothstep(-.19,-.015,heat));
        c=mix(c,vec3(.98,.19,.012),smoothstep(-.044,.081,heat));
        c=mix(c,vec3(1.,.51,.045),smoothstep(.032,.246,heat));
        c=mix(c,vec3(1.,.92,.52),smoothstep(.211,.52,heat+.092*(plates.a-.5)));
        vec3 sparks=vec3(.27,.29,.26)*lace*smoothstep(-.03,.31,heat);
        return c+sparks;
      }
      void main(){
        vec3 p=surfacePoint;
        // The wave has no vertex normals. Use the actual face orientation to
        // project the flow onto sloping ground, wall faces and waterfall edges.
        vec3 w=abs(cross(dFdx(p),dFdy(p)));
        w=w/max(max(max(w.x,w.y),w.z),1e-10);
        w=w*w*w*w;
        w/=max(dot(w,vec3(1.)),.00001);
        vec3 c=flow(p.xz*vec2(.105,.077),.084)*w.y;
        c+=flow(p.xy*vec2(.132,.066),.18)*w.z;
        c+=flow(p.zy*vec2(.132,.066),.18)*w.x;
        gl_FragColor=vec4(mix(c,vec3(.53,.32,.31),smoothstep(42.,202.,dist)),1.);
      }`,
  });
  const glow = paint(128, (g, s) => {
    let gradient = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    for (const [r, a] of [
      [0, 1],
      [0.12, 0.72],
      [0.34, 0.3],
      [0.64, 0.08],
      [1, 0],
    ])
      gradient.addColorStop(r, 'rgba(255,255,255,' + a + ')');
    g.fillStyle = gradient;
    g.fillRect(0, 0, s, s);
  });
  return { road, rock, lava, glow };
}
