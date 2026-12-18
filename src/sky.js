import * as THREE from 'three';

// A cylindrical panorama, in radians horizontally and fractions of the
// cylinder radius vertically. Draw the turbulent parts once at load time.
const W = 3200,
  H = 1536,
  scale = 820;
const X = W / 2 + 330,
  Y = 484,
  horizon = Y + 64;

function randomSource() {
  let seed = 19377;
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
}

function atmosphere() {
  const rand = randomSource();
  const field = Float32Array.from({ length: 65536 }, () => rand() - 0.5);
  function n(x, y) {
    const ix = Math.floor(x),
      iy = Math.floor(y);
    let u = x - ix,
      v = y - iy;
    u *= u * (3 - 2 * u);
    v *= v * (3 - 2 * v);
    const a = ix & 255,
      b = (ix + 1) & 255,
      c = (iy & 255) << 8,
      d = ((iy + 1) & 255) << 8;
    return (
      (field[c + a] * (1 - u) + field[c + b] * u) * (1 - v) + (field[d + a] * (1 - u) + field[d + b] * u) * v
    );
  }
  function fb(x, y) {
    return (
      n(x, y) +
      n(y * 2.15, x * 2.15) * 0.59 +
      n(x * 4.31, y * 4.31) * 0.34 +
      n(y * 8.92, x * 8.92) * 0.21 +
      n(x * 18.17, y * 18.17) * 0.13 +
      n(y * 36.82, x * 36.82) * 0.075
    );
  }
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const g = canvas.getContext('2d', { alpha: false });
  const data = g.createImageData(W, H);
  const bytes = data.data;
  for (let x = 0; x < W; x++) {
    const dx = x - X;
    const sun = Math.exp(-(((dx + 402) / 290) ** 2));
    const silhouette =
      Y -
      2 +
      Math.min(390, Math.max(0, Math.abs(dx) - 28) * 0.52) +
      fb(x * 0.039, 24) * 9 +
      fb(x * 0.008, 12) * 29 * clamp(Math.abs(dx) / 180);
    const ranges = [0, 1, 2, 3].map(
      (i) => Y + 74 + i * 62 + fb(x * 0.005, 56 + i * 8) * 115 + fb(x * 0.026, 44 + i) * 13,
    );
    for (let y = 0; y < H; y++) {
      let r = 47,
        gr = 35,
        b = 55;
      if (y < 800) {
        const d = Y - y;
        const nx = x * 0.0044 + (y - 420) * 0.0015;
        const ny = y * 0.0127;
        const turbulence = fb(nx, ny);
        const cloud = fb(nx * 1.3 + turbulence * 0.5, ny * 1.32 + turbulence * 0.8);
        const heat = clamp(1.04 - d * 0.0031 + sun * 0.14);
        const fire = clamp(heat * heat * 0.91);
        const shade = clamp((cloud * 0.85 + turbulence * 0.5 + 0.32 - d * 0.0022) * 3);
        const rim = clamp(1 - Math.abs(cloud * 0.85 + turbulence * 0.5 + 0.25 - d * 0.0022) * 8) * heat;
        const l = heat * 0.5 + fire * 0.5;
        r = 32 + l * 233 + sun * 45 * fire;
        gr = 25 + fire * 94 + sun * 60 * fire;
        b = 54 + fire * 12 + sun * 35 * fire;
        const mass = 1 - shade * 0.92;
        const smokeHeat = heat * heat * heat;
        r += (30 + smokeHeat * 130 + cloud * 53 + rim * 92 - r) * mass;
        gr += (21 + smokeHeat * 42 + cloud * 30 + rim * 33 - gr) * mass;
        b += (43 + smokeHeat * 18 + cloud * 31 + rim * 16 - b) * mass;
        if (d >= -12 && Math.abs(dx) < 485) {
          // A tilted column of ash, lit from within by the vent.
          const h = Math.max(0, d);
          const cx = dx - Math.pow(h, 0.995) * 0.45;
          const turb = fb(x * 0.013, y * 0.013);
          const edge = Math.abs(cx + turb * 43 + n(x * 0.007, y * 0.008) * 70);
          const radius = 40 + h * 0.38 + Math.max(0, h - 120) * 1.3;
          const smoke = clamp((radius + cloud * 22 - edge) / 16);
          const light = clamp(0.26 + turb * 0.91 + cloud * 0.3);
          const hot = clamp(1.15 - h * 0.0054 - Math.abs(dx) * 0.0028);
          const blaze = hot * hot;
          r += (36 + light * 31 + blaze * (122 + light * 230) - r) * smoke;
          gr += (22 + light * 25 + blaze * (18 + light * 83) - gr) * smoke;
          b += (46 + light * 21 + blaze * 4 - b) * smoke;
        }
      }
      for (let i = 0; i < 4; i++)
        if (y >= ranges[i]) {
          const light = clamp(1 - (y - ranges[i]) * 0.006) * sun;
          r = 186 - i * 41 + light * 48;
          gr = 73 - i * 12 + light * 29;
          b = 74 - i * 7 + light * 11;
        }
      if (y >= silhouette && y < 910 && Math.abs(dx) < 700) {
        const height = y - Y;
        const a = dx / (height + 91);
        const edge = clamp((height - 145) * 0.006);
        const sn = fb(x * 0.034, y * 0.04);
        const ridge = fb(a * 14 + sn * 0.13, y * 0.015);
        const ridgeSide = n(a * 8, y * 0.008);
        const rock = clamp(0.23 + ridge * 0.75 + ridgeSide * 0.36 + sn * 0.25 + rand() * 0.1);
        const glow = clamp(1 - height * 0.007 - Math.abs(dx) * 0.002);
        const rim = clamp(1 - (y - silhouette) * 0.035);
        const diffuse = clamp(-a * 0.6 + 0.32);
        const l = rock * (0.44 + diffuse * 0.7);
        const fade = clamp(Math.max((height - 240) / 175, (Math.abs(dx) - 510) / 170));
        r += (32 + l * 113 + glow * glow * 171 + edge * 32 + rim * 64 - r) * (1 - fade);
        gr += (19 + l * 52 + glow * glow * 25 + edge * 16 + rim * 22 - gr) * (1 - fade);
        b += (38 + l * 44 + edge * 15 + rim * 8 - b) * (1 - fade);
      }
      const k = (y * W + x) * 4;
      const grain = rand() * 4 - 2;
      bytes[k] = r + grain;
      bytes[k + 1] = gr + grain;
      bytes[k + 2] = b + grain;
      bytes[k + 3] = 255;
    }
  }
  g.putImageData(data, 0, 0);
  g.globalCompositeOperation = 'lighter';
  function halo(x, y, w, h, color) {
    g.save();
    g.translate(x, y);
    g.scale(w, h);
    const gradient = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    gradient.addColorStop(0, color);
    gradient.addColorStop(1, '#00000000');
    g.fillStyle = gradient;
    g.fillRect(-1, -1, 2, 2);
    g.restore();
  }
  function flow(x, y, dx, length, width, branch = true) {
    const line = new Path2D();
    line.moveTo(x, y);
    let drift = 0;
    for (let j = 0; j < length; j += 2) {
      drift = drift * 0.86 + (rand() - 0.5) * 1.15;
      const xx = x + 2 * (dx + drift + rand() - 0.5);
      y += 2;
      if (rand() < 0.04 && j > 32) line.moveTo(xx, y);
      else line.lineTo(xx, y);
      x = xx;
      if (branch && rand() < 0.067)
        flow(x, y, dx + rand() * 1.7 - 0.85, 15 + rand() * 72, width * 0.38, false);
    }
    for (const [factor, color] of [
      [11, '#aa130018'],
      [5, '#ff300038'],
      [2.2, '#ff36007a'],
      [1, '#ff8b27d9'],
    ]) {
      g.strokeStyle = color;
      g.lineWidth = factor * width;
      g.stroke(line);
    }
  }
  g.lineJoin = 'round';
  for (let i = 0; i < 16; i++) {
    const dx = (i - 8) * 0.16;
    flow(X + dx * 17, Y + 5 + rand() * 9, dx, (0.45 + rand() * 0.55) * 224, 0.52 + rand() * 1.5);
  }
  halo(X, Y, 235, 130, '#ff2500b0');
  halo(X, Y, 121, 66, '#ff4000db');
  halo(X, Y - 8, 65, 41, '#ff9b24');
  for (let i = 0; i < 280; i++) {
    const x = X + rand() * 60 - 30;
    const dx = rand() * 2 - 1;
    const h = 7 + rand() ** 3 * 95;
    g.lineWidth = rand() * 1.8;
    g.strokeStyle = rand() < 0.25 ? '#ff8c1566' : '#ff421856';
    g.beginPath();
    g.moveTo(x, Y + 3);
    g.quadraticCurveTo(x + dx * h * 0.28, Y - h * 0.6, x + dx * h * 0.88, Y - h);
    g.stroke();
  }
  // Wisps of smoke across the foothills mask the lower margins of the lava.
  for (let i = 0; i < 75; i++) {
    halo(X + rand() * 1130 - 565, Y + 170 + rand() * 165, 70 + rand() * 210, 5 + rand() * 39, '#ee513615');
  }
  return new THREE.CanvasTexture(canvas);
}

export function createSky(scene) {
  const sky = new THREE.Group();
  scene.add(sky);
  const uniforms = {
    skyMap: { value: atmosphere() },
    clock: { value: 0 },
    progress: { value: 0 },
  };
  // Project direction rather than world position so the horizon stays level
  // as the player banks or jumps. Sample in display space, like a sky photo.
  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1024, 48, 24),
    new THREE.ShaderMaterial({
      uniforms,
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `
      varying vec3 vDir;
      void main(){
        vDir=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      uniform sampler2D skyMap;
      uniform float clock,progress;
      varying vec3 vDir;
      void main(){
        vec3 dir=vDir/max(length(vDir.xz),.001);
        // Fold the rear panorama continuously onto its outer cloud banks.
        float angle=atan(dir.x,-dir.z);
        float back=smoothstep(1.33,3.141593,abs(angle));
        vec2 p=vec2(mix(angle,1.58,back),-dir.y)*${scale}.+vec2(${W / 2}.,${horizon}.);
        vec2 d=(p-vec2(${X}.,${Y}.))*.01;
        float t=clock*2.7;
        p.x+=sin(d.y*3.-t*.36)*min(15.,max(-d.y-.2,0.)*4.);
        vec3 c=texture2D(skyMap,vec2(p.x/${W}.,1.-p.y/${H}.)).rgb;
        float pulse=.48+.22*sin(t)+.15*sin(t*3.)+.15*sin(t*5.22);
        float heat=exp(-dot(d,d)*.54);
        float flame=smoothstep(.84,1.,c.r)*smoothstep(.2,.48,c.g)*(1.-smoothstep(.14,.27,c.b))*exp(-.51*dot(d,d));
        c+=heat*vec3(.39,.17,.025)*(pulse+.3*progress);
        c+=vec3(.2,.29,.04)*flame*(.5+.5*sin(p.y*.19+p.x*.15-t*1.6))*step(0.,d.y);
        c=mix(c,vec3(.118,.081,.151),smoothstep(.42,.85,normalize(vDir).y));
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  sphere.frustumCulled = false;
  sphere.renderOrder = -9999;
  sky.add(sphere);

  const rand = randomSource(),
    count = 560;
  const xyz = new Float32Array(count * 3),
    velocity = new Float32Array(count * 4);
  const ventAngle = (X - W / 2) / scale;
  const radius = 720;
  for (let i = 0; i < count; i++) {
    velocity.set([rand(), rand() * 2 - 1, rand() ** 2, rand() * 2 - 1], 4 * i);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(xyz, 3));
  geo.setAttribute('velocity', new THREE.BufferAttribute(velocity, 4));
  const ejecta = new THREE.Points(
    geo,
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms,
      vertexShader: `
      uniform float clock, progress;
      attribute vec4 velocity;
      varying vec3 color;
      void main(){
        vec4 v=velocity;
        float age=fract(clock/(1.3+2.6*v.z)+v.x);
        float a=${ventAngle}+v.w*.032+v.y*age*(.145+.36*v.z);
        float h=4.*age*(1.-age)*(.027+.23*v.z)*(1.+.21*progress)-age*age*(.09+.18*v.z);
        float fade=1.-smoothstep(.72,1.,age);
        color=vec3(1.,.51-.37*age,.065)*fade;
        vec3 p=vec3(sin(a),${(horizon - Y) / scale}+h,-cos(a))*${radius}.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(1.25+3.1*pow(v.x,5.))*fade;
      }`,
      fragmentShader: `
      varying vec3 color;
      void main(){
        vec2 q=gl_PointCoord*2.-1.;
        gl_FragColor=vec4(color,max(0.,1.-dot(q,q)));
      }`,
    }),
  );
  ejecta.frustumCulled = false;
  ejecta.renderOrder = -9998;
  sky.add(ejecta);
  return (time, camera, progress = 0) => {
    sky.position.copy(camera.position);
    uniforms.clock.value = time;
    uniforms.progress.value = progress;
  };
}
