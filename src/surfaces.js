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
  function n(x, y, k) {
    let a = Math.floor(x),
      b = Math.floor(y),
      u = x - a,
      v = y - b;
    const f = (i, j) => noise[(i & (k - 1)) + ((j & (k - 1)) << 8)];
    u = u * u * (3 - 2 * u);
    v = v * v * (3 - 2 * v);
    return (
      ((1 - u) * f(a, b) + u * f(a + 1, b)) * (1 - v) + v * ((1 - u) * f(a, b + 1) + u * f(a + 1, b + 1))
    );
  }
  function surface(road) {
    let tex = paint(512, (g, w) => {
      let pixels = g.createImageData(w, w);
      for (let j = 0, k = 0; j < w; j++)
        for (let i = 0; i < w; i++) {
          let u = i / w,
            v = j / w,
            f = 0,
            rough = 0;
          for (let b = 4; b <= 256; b *= 2) {
            let z = n(u * b, v * b, b);
            f += z / Math.pow(b * 0.25, 0.45);
            rough += Math.abs(z);
          }
          let color = road
            ? 138 + f * 40 + rough * 13 + 28 * n(u * 128 + f * 0.7, v * 4, 128) + 45 * (rand() - 0.5)
            : 119 + f * 63 + rough * 16 + 40 * (rand() - 0.5) + 26 * n(u * 64, v * 8, 64);
          pixels.data.set([color, color, color, 255], k);
          k += 4;
        }
      g.putImageData(pixels, 0, 0);
      if (road)
        for (let i = 0; i < 3800; i++) {
          let x = rand() * w,
            y = rand() * w,
            s = rand() ** 5 * 2 + 0.22;
          g.fillStyle = 'rgba(15,9,14,.46)';
          g.fillRect(x, y, s, s * 1.35);
          g.fillStyle = 'rgba(255,230,200,.42)';
          g.fillRect(x, y, s, 0.55);
        }
    });
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    return tex;
  }
  const ash = surface(true),
    stone = surface(false);
  const rock = new T.MeshStandardMaterial({
    map: stone,
    flatShading: true,
    roughness: 0.89,
    vertexColors: true,
    bumpMap: stone,
    bumpScale: 0.21,
  });
  const road = new T.MeshStandardMaterial({
    map: ash,
    vertexColors: true,
    roughness: 0.92,
    bumpMap: ash,
    bumpScale: 0.13,
    side: T.DoubleSide,
  });
  const lava = new T.ShaderMaterial({
    uniforms: { clock: { value: 0 }, fogColor: { value: new T.Color(0x865453) } },
    side: T.DoubleSide,
    vertexShader: `varying vec3 wp;varying float dist; void main(){
   vec4 v=modelMatrix*vec4(position,1.);wp=v.xyz;
   vec4 q=viewMatrix*v;dist=-q.z;gl_Position=projectionMatrix*q;}`,
    fragmentShader: `varying vec3 wp;varying float dist;uniform float clock;
  float hash(vec2 p){vec3 a=fract(vec3(p.xyx)*.1031);a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
  float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
   return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
  void main(){
   vec2 p=vec2(wp.x+wp.y*.36,wp.z*.67+wp.y*.83)*1.6;
   p.y+=clock*1.05;
   p+=noise(p*.85+vec2(clock*.36,0.))*.87;
   float t=noise(p)+.52*noise(p*2.7+clock*.3)+.25*noise(p*6.2)+.18*noise(p*16.);
   float v=abs(t-.91);vec3 c=mix(vec3(1.,.91,.37),vec3(1.,.32,.006),smoothstep(.0,.13,v));
   c=mix(c,vec3(.85,.055,.006),smoothstep(.12,.29,v));
   c=mix(c,vec3(.145,.066,.089),smoothstep(.29,.38,v));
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
