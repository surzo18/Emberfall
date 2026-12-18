import * as T from 'three';
import { center, elevation, floor } from './course.js';
import { random, paint } from './surfaces.js';
import { createHelicopter } from './rescue.js';

function ocean(group, M, sea, end) {
  // The repeated noise channels of the magma displacement map also work
  // as a pair of swells travelling in different directions.
  const mat = new T.ShaderMaterial({
    transparent: true,
    uniforms: { clock: M.lava.uniforms.clock, fields: M.lava.uniforms.fields },
    vertexShader: `
    varying vec3 world;
    uniform float clock;
    void main(){
      world=(modelMatrix*vec4(position,1.)).xyz;
      world.y+=.39*sin(.25*world.z+.17*world.x+clock*1.6)+.165*sin(world.x*.61-world.z*.33+clock*2.);
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);
    }`,
    fragmentShader: `
    uniform sampler2D fields;
    uniform float clock;
    varying vec3 world;
    void main(){
      vec2 uv=world.xz*.011;
      vec2 a=texture2D(fields,uv*.45+vec2(.018,-.012)*clock).gb-.5;
      vec2 b=texture2D(fields,uv*vec2(1.4,2.4)+vec2(-.024,.018)*clock+.077*a).gb-.5;
      vec2 c=texture2D(fields,uv*vec2(5.,11.)+vec2(.058,.034)*clock).gb-.5;
      vec2 scatter=a*.68+b*.52+c*.4;
      vec3 n=normalize(vec3(scatter.x,1.,scatter.y));
      vec3 eye=normalize(cameraPosition-world);
      float rim=pow(1.-clamp(dot(n,eye),0.,1.),3.);
      vec3 r=reflect(-eye,n);
      vec3 sun=normalize(vec3(-.34,.235,-1.));
      float glint=max(dot(r,sun),0.);
      vec3 water=mix(vec3(.033,.15,.235),vec3(.11,.67,.67),clamp(.37+a.x+b.y*.61,0.,1.));
      water=mix(water,vec3(.9,.48,.36),rim*.84);
      water+=vec3(.99,.48,.19)*(.88*pow(glint,57.)+1.94*pow(glint,890.));
      float white=smoothstep(.29,.47,b.x+c.y+a.y*.43);
      water=mix(water,vec3(.85,.96,.93),white*.86);
      float distanceToEye=length(cameraPosition-world);
      float distanceFade=smoothstep(150.,905.,distanceToEye);
      vec3 haze=mix(vec3(.83,.46,.39),vec3(.37,.21,.31),smoothstep(530.,1250.,distanceToEye));
      float coverage=1.-smoothstep(780.,1310.,distanceToEye);
      gl_FragColor=vec4(mix(water,haze,distanceFade*.9),coverage);
    }`,
  });
  const seaPlane = new T.Mesh(new T.PlaneGeometry(2900, 2900, 168, 168), mat);
  // Fade into the distant ridgeline before the edge of the water mesh.
  seaPlane.renderOrder = -9997;
  seaPlane.position.set(0, sea, -end);
  seaPlane.rotation.x = -Math.PI * 0.5;
  group.add(seaPlane);
}

export function createCoast(scene, M, level) {
  const begin = level.rifts.at(-1).end,
    end = level.length;
  const root = new T.Group();
  scene.add(root);
  const rand = random(442);
  const base = elevation(end),
    sea = base - 6,
    ex = center(end);
  ocean(root, M, sea, end);
  const point = new T.Object3D();
  const steel = new T.MeshStandardMaterial({ roughness: 0.7, metalness: 0.15, flatShading: true });
  const lit = new T.MeshBasicMaterial();
  const dark = 0x20273a,
    amber = 0xff722a,
    white = 0xfff0cc,
    blue = 0x38fffe;
  const box = new T.BoxGeometry(),
    stone = new T.IcosahedronGeometry(1, 1);
  const barrel = new T.CylinderGeometry(0.8, 1, 1, 14);
  const batches = new Map();
  function instance(geo, color, x, y, z, w, h, d, rx = 0, ry = 0, rz = 0, material = steel) {
    if (!batches.has(material)) batches.set(material, new Map());
    const set = batches.get(material);
    if (!set.has(geo)) set.set(geo, []);
    point.position.set(x, y, z);
    point.scale.set(w, h, d);
    point.rotation.set(rx, ry, rz, 'YXZ');
    point.updateMatrix();
    set.get(geo).push([point.matrix.clone(), new T.Color(color)]);
  }
  const block = (...args) => instance(box, ...args);
  const lamp = (c, x, y, z, w, h, d) => block(c, x, y, z, w, h, d, 0, 0, 0, lit);
  const halo = new T.SpriteMaterial({
    map: M.glow,
    color: 0xffe491,
    transparent: true,
    opacity: 0.83,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  function light(x, y, z, w) {
    const glow = new T.Sprite(halo);
    glow.position.set(x, y, z);
    glow.scale.setScalar(w);
    root.add(glow);
  }
  // Basalt causeway leading down to the extraction platform.
  const positions = [],
    colors = [],
    uv = [],
    faces = [];
  const n = Math.ceil((end - begin) / 1.25);
  for (const side of [-1, 1]) {
    for (let i = 0; i <= n; i++) {
      const s = begin + ((end - begin) * i) / n,
        x = center(s) + side * 9.5,
        y = floor(s, side * 9.5);
      for (let j = 0; j < 5; j++) {
        const k = positions.length / 3,
          r = rand(),
          f = 0.098 + r * 0.09;
        positions.push(
          x + side * [-0.07, 2.15, 4.7 + r, 7 + r * 3, 11 + r * 6][j],
          [y - 0.04, y - 0.17, y - 0.38 - r, y - 3 - r * 3, sea - 2][j],
          -s,
        );
        colors.push(f, f * 0.94, f * 1.26);
        uv.push(j * 0.5, s * 0.06);
        if (i && j) faces.push(k - 6, k - 5, k, k - 6, k, k - 1);
      }
      if (i % 2 === 0) {
        const w = 0.85 + rand() * 2.9;
        instance(
          stone,
          rand() > 0.42 ? 0x37414e : 0x575560,
          x + side * (w + 2),
          y - w * 0.94,
          -s,
          w,
          w * (1 + rand()),
          w * 1.9,
          rand(),
          rand() * 2,
          0,
        );
      }
      if (i % 6 === 0) {
        block(dark, x + side * 0.39, y + 0.36, -s, 0.4, 1.56, 0.52);
        lamp(i % 12 === 0 ? white : blue, x + side * 0.39, y + 1.12, -s, 0.47, 0.21, 0.56);
        const b = Math.min(end, s + 7.5);
        const dx = center(b) - center(s),
          dy = floor(b, side * 9.5) - y;
        block(
          0x9d8b7b,
          x + side * 0.45 + dx * 0.5,
          y + 0.65 + dy * 0.5,
          -(b + s) / 2,
          0.23,
          0.46,
          Math.hypot(dx, dy, b - s) + 0.18,
          Math.atan2(dy, Math.hypot(dx, b - s)),
          -Math.atan2(dx, b - s),
        );
      }
    }
  }
  const cliffGeo = new T.BufferGeometry();
  for (const [name, list, count] of [
    ['position', positions, 3],
    ['color', colors, 3],
    ['uv', uv, 2],
  ])
    cliffGeo.setAttribute(name, new T.Float32BufferAttribute(list, count));
  cliffGeo.setIndex(faces);
  cliffGeo.computeVertexNormals();
  const rock = M.rock.clone();
  rock.side = T.DoubleSide;
  root.add(new T.Mesh(cliffGeo, rock));
  // Sheared sea stacks, breaking foam and a pair of striped lighthouses.
  const foam = new T.RingGeometry(0.84, 1, 26);
  function island(x, s, h, w, tower = false) {
    for (let i = 0; i < 16; i++) {
      const a = i * Math.PI * 0.125,
        r = i === 0 ? 0 : rand(),
        height = h * (1.1 - 0.83 * r) * (0.69 + rand() * 0.32),
        size = w * (0.4 + rand() * 0.36);
      instance(
        stone,
        i % 2 ? 0x343546 : 0x4d4350,
        x + Math.cos(a) * r * w,
        sea - 3,
        -s + Math.sin(a) * r * w,
        size,
        height + 4,
        size * 1.16,
        0.06,
        rand() * 3,
        0.11,
      );
      if (i % 3 === 0)
        instance(
          foam,
          0x82e0dc,
          x + r * w * Math.cos(a),
          sea + 0.22,
          -s + r * w * Math.sin(a),
          size * 1.23,
          size * 1.25,
          1,
          -1.57,
          0,
          a,
          lit,
        );
    }
    if (tower) {
      for (let j = 0; j < 7; j++) {
        const w = 4.7 - j * 0.33;
        instance(barrel, j % 2 ? 0xf24b26 : 0xffe6ca, x, sea + h + j * 4 - 4, -s, w, 4.4, w);
      }
      for (const k of [0, 5]) instance(barrel, dark, x, sea + h + 22 + k, -s, 4, 0.9, 4);
      instance(barrel, white, x, sea + h + 24, -s, 2.58, 4, 2.58, 0, 0, 0, lit);
      instance(barrel, dark, x, sea + h + 28, -s, 2.44, 2, 2.44);
      light(x, sea + h + 24, -s + 2, 24);
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 22; i++) {
      const s = begin - 330 + i * 48 + rand() * 31;
      const w = 10 + rand() * 27;
      const height = (s < begin ? 32 : 8) + rand() * (s < begin ? 118 : 49);
      island(center(s) + side * (72 + w * 1.8 + rand() * 136), s, height, w);
    }
  }
  island(ex + 49, end - 94, 17, 14, true);
  island(ex - 70, end + 58, 16, 19, true);
  island(ex + 92, end + 83, 28, 21);
  const padZ = -end - 12;
  block(dark, ex, base - 0.68, padZ, 27, 1.29, 25);
  const pad = paint(512, (g, w) => {
    g.fillStyle = '#283948';
    g.fillRect(0, 0, w, w);
    g.strokeStyle = '#e7e5cd';
    g.lineWidth = 7;
    g.beginPath();
    g.arc(256, 256, 216, 0, Math.PI * 2);
    g.stroke();
    g.setLineDash([12, 5]);
    g.strokeStyle = '#ffa749';
    g.beginPath();
    g.arc(256, 256, 236, 0, Math.PI * 2);
    g.stroke();
    g.fillStyle = '#fff0c8';
    g.font = '900 294px sans-serif';
    g.textAlign = 'center';
    g.fillText('H', 256, 365);
  });
  const deck = new T.Mesh(new T.PlaneGeometry(24, 24), new T.MeshStandardMaterial({ map: pad }));
  deck.rotation.x = -Math.PI * 0.5;
  deck.position.set(ex, base + 0.008, padZ);
  root.add(deck);
  const callsign = paint(512, (g, w) => {
    g.fillStyle = '#0c202a';
    g.fillRect(0, 0, w, w);
    g.scale(1, 4);
    g.fillStyle = '#71ffff';
    g.fillRect(0, 0, w, 5);
    g.fillRect(0, 123, w, 5);
    g.font = '900 84px sans-serif';
    g.textAlign = 'center';
    g.fillText('EVAC 07', 256, 94);
  });
  const sign = new T.Mesh(new T.PlaneGeometry(5, 1.25), new T.MeshBasicMaterial({ map: callsign }));
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      lamp(blue, ex + side * 12.7, base + 0.14, -end - i * 2.9, 0.26, 0.23, 1.85);
      block(dark, ex + side * 11, base - 4, -end - i * 2.9, 0.86, 8, 0.86);
    }
    const x = ex + side * 10.4;
    const label = sign.clone();
    label.position.set(x, base + 9.5, -end + 0.6);
    root.add(label);
    block(dark, x, base + 5.9, -end, 0.68, 13, 0.83);
    lamp(blue, x - side * 0.2, base + 5.75, -end + 0.46, 0.17, 11.8, 0.1);
    for (let i = 0; i < 4; i++) block(amber, x, base + 1 + i * 2.7, -end, 0.77, 0.71, 0.89);
    lamp(white, x, base + 12.15, -end + 1, 2.2, 1.21, 0.2);
    light(x, base + 12, -end + 1.6, 10);
    light(x, base + 1, -end + 0.6, 5);
    for (let i = 0; i < 10; i++) {
      const s = end - 4 - 4 * i;
      const x = center(s) + side * 6.45;
      block(blue, x, floor(s, side * 6.45) + 0.1, -s, 0.22, 0.11, 2.2, -0.26, 0, 0, lit);
    }
  }
  const heli = createHelicopter(root, M.glow);
  const beam = new T.Mesh(
    new T.ConeGeometry(4, 8, 24, 1, true),
    new T.ShaderMaterial({
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec2 coord;void main(){coord=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 coord;void main(){gl_FragColor=vec4(1.,.91,.73,.027+.21*pow(coord.y,3.));}`,
    }),
  );
  root.add(beam);
  const spot = new T.Mesh(
    new T.PlaneGeometry(14, 14),
    new T.MeshBasicMaterial({
      map: M.glow,
      transparent: true,
      depthWrite: false,
      color: white,
      blending: T.AdditiveBlending,
    }),
  );
  spot.rotation.x = -Math.PI / 2;
  root.add(spot);
  const wash = new T.InstancedMesh(
    new T.PlaneGeometry(),
    new T.MeshBasicMaterial({
      map: M.glow,
      color: 0xf0cdac,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    }),
    64,
  );
  wash.frustumCulled = false;
  root.add(wash);
  for (const [material, list] of batches)
    for (const [geo, transforms] of list) {
      const mesh = new T.InstancedMesh(geo, material, transforms.length);
      transforms.forEach(([matrix, tint], i) => {
        mesh.setMatrixAt(i, matrix);
        mesh.setColorAt(i, tint);
      });
      root.add(mesh);
    }
  return (t, p, camera) => {
    root.visible = p.s > level.rifts.at(-1).start - 125;
    if (!root.visible) return;
    const lift = Math.min(13, p.rescueTime || 0),
      move = lift * lift;
    const heliX = ex + 3 + Math.sin(t * 0.88) * 0.85 + move * 0.9;
    const z = padZ - 2 - move * 0.83;
    const height = 6.3 + Math.sin(t * 1.29) * 0.41 + move * 0.53;
    heli.root.position.set(heliX, base + height, z);
    heli.root.rotation.set(
      0.047 + Math.sin(t * 0.67) * 0.04,
      -0.85 + 0.11 * Math.cos(t * 0.8) - Math.min(lift * 0.23, 1.65),
      -0.059 * Math.sin(t * 1.14) - Math.min(0.19, lift * 0.047),
      'YXZ',
    );
    heli.update(t);
    beam.position.set(heliX - 2.2, base + height * 0.5, z + 2);
    beam.scale.y = (height - 1) / 8;
    beam.rotation.z = -0.12;
    spot.position.set(heliX - 1.6, base + 0.076, z + 2);
    beam.visible = spot.visible = wash.visible = lift < 3.6;
    if (p.s < end - 156 || !wash.visible) {
      wash.visible = false;
      return;
    }
    wash.material.opacity = 0.22 * Math.max(0, 1 - lift * 0.27);
    for (let i = 0; i < wash.count; i++) {
      const u = (i * 0.397 + t * 0.86) % 1,
        a = i * 4.43 + t * 0.37;
      const r = 3 + u * 10;
      point.position.set(ex + 3 + Math.cos(a) * r, base + 0.24 + u * u * 1.44, padZ + Math.sin(a) * r);
      point.quaternion.copy(camera.quaternion);
      point.scale.set(2 + u * 7, 0.46 + u * 2.7, 1);
      point.updateMatrix();
      wash.setMatrixAt(i, point.matrix);
    }
    wash.instanceMatrix.needsUpdate = true;
  };
}
