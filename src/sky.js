import * as THREE from 'three';

// A cylindrical panorama, in radians horizontally and fractions of the
// cylinder radius vertically. Draw the turbulent parts once at load time.
const W = 4096,
  H = 1024,
  scale = 820,
  horizontal = W / (2 * Math.PI),
  ratio = horizontal / scale;
const X = W / 2 + 330 * ratio,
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
  // Paint an overlapping strip for a periodic noise field, including the
  // distant ridgelines. The rear view has its own full hemisphere.
  const blend = 224;
  for (let x = 0; x < W + blend; x++) {
    const dx = (x - X) / ratio;
    const px = 1930 + dx;
    const windward = clamp((x - W) / blend);
    const seam = windward * windward * (3 - 2 * windward);
    const night = clamp((Math.abs(dx) - 730) / 1540);
    const sun = Math.exp(-(((dx + 402) / 290) ** 2));
    const silhouette =
      Y -
      2 +
      Math.min(390, Math.max(0, Math.abs(dx) - 28) * 0.52) +
      fb(px * 0.039, 24) * 9 +
      fb(px * 0.008, 12) * 29 * clamp(Math.abs(dx) / 180);
    const ranges = [0, 1, 2, 3].map(
      (i) => Y + 74 + i * 62 + fb(px * 0.005, 56 + i * 8) * 115 + fb(px * 0.026, 44 + i) * 13,
    );
    for (let y = 0; y < H; y++) {
      let r = 47,
        gr = 35,
        b = 55;
      if (y < 800) {
        const d = Y - y;
        const nx = px * 0.0044 + (y - 420) * 0.0015;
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
        // Sunlight refracted through the ash layer behind the near peaks.
        const limb = ((dx + 392) / 25) ** 2 + ((d - 9) / 25) ** 2;
        const solar = (clamp(1.4 - limb) + 0.24 * Math.exp(-limb * 0.084)) * (0.05 + shade);
        r += 155 * solar;
        gr += 147 * solar;
        b += 128 * solar;
        if (d >= -12 && Math.abs(dx) < 485) {
          // A tilted column of ash, lit from within by the vent.
          const h = Math.max(0, d);
          const cx = dx - Math.pow(h, 0.995) * 0.45;
          const turb = fb(px * 0.013, y * 0.013);
          const edge = Math.abs(cx + turb * 43 + n(px * 0.007, y * 0.008) * 70);
          const radius = 40 + h * 0.38 + Math.max(0, h - 120) * 1.3;
          const smoke = clamp((radius + cloud * 22 - edge) / 16) * clamp((485 - Math.abs(dx)) * 0.016);
          const billows = fb(px * 0.026 + turb, y * 0.028 - turb);
          const light = clamp(0.26 + turb * 0.91 + cloud * 0.3 + billows * 0.32);
          const hot = clamp(1.15 - h * 0.0054 - Math.abs(dx) * 0.0028);
          const blaze = hot * hot;
          r += (26 + light * 45 + blaze * (122 + light * 230) - r) * smoke;
          gr += (18 + light * 30 + blaze * (18 + light * 83) - gr) * smoke;
          b += (39 + light * 28 + blaze * 4 - b) * smoke;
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
        const sn = fb(px * 0.034, y * 0.04);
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
      const k = (y * W + (x % W)) * 4;
      // The opposite horizon lies in the shadow of the eruption column.
      r *= 1 - night * 0.53;
      gr *= 1 - night * 0.31;
      b += 16 * night;
      const grain = rand() * 4 - 2;
      bytes[k] = (r + grain) * (1 - seam) + seam * bytes[k];
      bytes[k + 1] = (gr + grain) * (1 - seam) + seam * bytes[k + 1];
      bytes[k + 2] = (b + grain) * (1 - seam) + seam * bytes[k + 2];
      bytes[k + 3] = 255;
    }
  }
  g.putImageData(data, 0, 0);
  g.translate(X, 0);
  g.scale(ratio, 1);
  g.translate(-X, 0);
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
  // Distant suspended ash bridges the far slope and the silhouetted ridges.
  g.globalCompositeOperation = 'source-over';
  for (let i = 0; i < 160; i++) {
    halo(X + rand() * 1250 - 625, Y + 186 + rand() * 173, 76 + rand() * 152, 13 + rand() * 29, '#cf79672a');
  }
  const panorama = new THREE.CanvasTexture(canvas);
  panorama.wrapS = THREE.RepeatWrapping;
  // A separate advected ash layer spans the zenith. Store density and
  // turbulence independently so lighting can move through the billows.
  const size = 768;
  const noise = new Uint8Array(size * size * 4);
  for (let i = 0; i < size * size; i++) {
    const u = (i % size) / size,
      v = Math.floor(i / size) / size;
    const mass = fb(24 * u, 24 * v);
    const wisps = fb(38 * u + mass * 0.85, 36 * v + mass * 0.64);
    noise[4 * i] = 255 * clamp(0.5 + mass * 0.72);
    noise[4 * i + 1] = 255 * clamp(0.5 + wisps * 0.78);
    noise[4 * i + 2] = 255 * clamp(0.5 + fb(7 * u, 7 * v) * 0.89);
    noise[4 * i + 3] = 255;
  }
  const ceiling = new THREE.DataTexture(noise, size, size);
  ceiling.magFilter = THREE.LinearFilter;
  ceiling.minFilter = THREE.LinearMipmapLinearFilter;
  ceiling.generateMipmaps = true;
  ceiling.needsUpdate = true;
  return { panorama, ceiling };
}

export function createSky(scene) {
  const sky = new THREE.Group();
  scene.add(sky);
  const { panorama, ceiling } = atmosphere();
  const uniforms = {
    skyMap: { value: panorama },
    cloudMap: { value: ceiling },
    flash: { value: 0 },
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
      uniform sampler2D skyMap, cloudMap;
      uniform float clock,progress,flash;
      varying vec3 vDir;
      void main(){
        vec3 ray=normalize(vDir);
        vec3 dir=ray/max(length(ray.xz),.001);
        float angle=atan(dir.x,-dir.z);
        vec2 p=vec2(angle*${horizontal}+${W / 2}.,${horizon}.-dir.y*${scale}.);
        vec2 d=(p-vec2(${X},${Y}.))*.01;
        float t=clock*2.7;
        float loft=smoothstep(.01,.95,-d.y)*exp(-d.x*d.x*.17);
        p.x+=sin(d.y*3.-t*.36)*loft*7.;
        p.y+=(sin(d.x*2.9-t*.49)*4.+sin(d.y*4.+t*.73)*3.)*loft;
        vec2 uv=vec2(p.x/${W}.,1.-p.y/${H}.);
        // Keep texture derivatives local across the +/- pi wrap.
        vec2 gx=dFdx(uv), gy=dFdy(uv);
        gx.x-=round(gx.x);
        gy.x-=round(gy.x);
        vec3 c=textureGrad(skyMap,uv,gx,gy).rgb;
        float pulse=.48+.22*sin(t)+.15*sin(t*3.)+.15*sin(t*5.22);
        float heat=exp(-dot(d,d)*.54);
        float flame=smoothstep(.84,1.,c.r)*smoothstep(.2,.48,c.g)*(1.-smoothstep(.14,.27,c.b))*exp(-.51*dot(d,d));
        c+=heat*vec3(.39,.17,.025)*(pulse+.3*progress);
        c+=vec3(.2,.29,.04)*flame*(.5+.5*sin(p.y*.19+p.x*.15-t*1.6))*step(0.,d.y);
        // Stereographic coverage avoids a pole singularity during flips.
        if(ray.y>.125){
          vec2 pos=.5 + ray.xz*(.45/(1.+ray.y));
          vec2 drift=.016*vec2(sin(.09*clock),cos(.07*clock));
          vec3 a=texture2D(cloudMap,pos+drift).rgb;
          vec3 b=texture2D(cloudMap,pos*.84+.08-drift*1.35+.026*(a.rb-.5)).rgb;
          float density=dot(a,vec3(.36,.22,.33))+.23*b.g-.105*b.r;
          float ash=smoothstep(.2,.82,density);
          float billow=1.-smoothstep(.015,.16,abs(density-.45));
          float edge=pow(1.-ray.y,2.);
          float plume=pow(max(0.,dot(ray,vec3(.4,.42,-.815))),8.);
          vec3 clouds=mix(vec3(.067,.058,.115),vec3(.25,.191,.275),ash);
          clouds+=vec3(.55,.18,.078)*(edge+.54*plume)*(.16+.48*ash+billow*(.17+.28*b.g));
          clouds+=vec3(.51,.42,.49)*flash*(.15+.68*ash);
          c=mix(c,clouds,smoothstep(.23,.52,ray.y));
        }
        c+=flash*vec3(.22,.15,.13)*exp(-.19*dot(d,d));
        // The ash canopy cuts the skylight first. Scattered incandescent
        // light then sweeps across the cloud deck from the summit behind us.
        float station=progress*2600.;
        float dusk=smoothstep(1555.,1655.,station)*(1.-smoothstep(1785.,1837.,station));
        c=mix(c,c*vec3(.21,.23,.39)+vec3(.025,.018,.039),dusk);
        float blast=smoothstep(1810.,1853.,station)*(1.-smoothstep(2010.,2220.,station));
        float haze=exp(-pow(abs(ray.y-.025)*2.5,2.));
        vec3 fire=c*vec3(1.43,.68,.49)+vec3(.28,.071,.011)*haze;
        fire+=vec3(.35,.17,.032)*exp(-.10*dot(d,d));
        c=mix(c,fire,blast);
        gl_FragColor=vec4(c,1.);
      }`,
    }),
  );
  sphere.frustumCulled = false;
  sphere.renderOrder = -9999;
  sky.add(sphere);

  const rand = randomSource(),
    particles = 560,
    trails = 32,
    segments = 28,
    count = particles + trails * segments;
  const xyz = new Float32Array(count * 3),
    velocity = new Float32Array(count * 4);
  const ventAngle = (X - W / 2) / horizontal;
  const radius = 720;
  for (let i = 0; i < particles; i++) {
    velocity.set([rand(), rand() * 2 - 1, rand() ** 2, rand() * 2 - 1], 4 * i);
  }
  // Trailing points sample earlier positions on each molten fragment's
  // ballistic path. They share the original draw call with the vent sparks.
  for (let i = 0; i < trails; i++) {
    const v = [rand(), (i % 2 ? 1 : -1) * (0.35 + rand() * 0.65), 0.37 + rand() * 0.63, rand() * 2 - 1];
    for (let j = 0; j < segments; j++) {
      const index = particles + i * segments + j;
      velocity.set(v, 4 * index);
      xyz[3 * index] = (j + 1) / segments;
    }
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
        float tail=position.x;
        float ignite=smoothstep(tail*.045,tail*.045+.016,age);
        age=max(0.,age-tail*.045);
        float a=${ventAngle}+v.w*.032+v.y*age*(.145+.36*v.z);
        float h=4.*age*(1.-age)*(.027+.23*v.z)*(1.+.21*progress)-age*age*(.09+.18*v.z);
        float fade=(1.-smoothstep(.72,1.,age))*ignite;
        color=vec3(1.,.51-.37*age,.065)*fade;
        vec3 p=vec3(sin(a),${(horizon - Y) / scale}+h,-cos(a))*${radius}.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        gl_PointSize=(1.25+3.1*pow(v.x,5.))*fade;
        if(tail>0.){
          color=mix(vec3(1.,.75,.22),vec3(.75,.11,.015),smoothstep(.04,.31,tail))*fade*(1.-tail);
          gl_PointSize=(1.6+3.5*pow(1.-tail,5.))*fade;
        }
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
  return (time, camera, progress = 0, flash = 0) => {
    uniforms.flash.value = flash;
    sky.position.copy(camera.position);
    sky.rotation.y = Math.PI * THREE.MathUtils.smoothstep(progress, 0.315, 0.349);
    uniforms.clock.value = time;
    uniforms.progress.value = progress;
  };
}
