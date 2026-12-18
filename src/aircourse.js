import { archway } from './archway.js';
import * as T from 'three';
import { center, elevation } from './course.js';
import { paint } from './surfaces.js';
import { arch, rifts } from './routes.js';

export function createAirCourse(scene, M) {
  const white = new T.MeshBasicMaterial({ color: 0xfff8d7 });
  const amber = new T.MeshBasicMaterial({ color: 0xff681f });
  const cyan = new T.MeshBasicMaterial({ color: 0x42fffc });
  const metal = new T.MeshStandardMaterial({ color: 0x372c39, metalness: 0.6, roughness: 0.43 });
  const beam = new T.BoxGeometry();
  function block(group, m, x, y, z, w, h, d) {
    const b = new T.Mesh(beam, m);
    b.scale.set(w, h, d);
    b.position.set(x, y, z);
    group.add(b);
    return b;
  }
  function sign(label, hot) {
    const tex = paint(512, (g, w) => {
      g.fillStyle = '#15141b';
      g.fillRect(0, 0, w, w);
      g.fillStyle = hot === 2 ? '#ff4558' : hot ? '#ff771f' : '#47fff8';
      g.fillRect(0, 0, w, 25);
      g.fillRect(0, w - 25, w, 25);
      g.scale(1, 3.8);
      g.font = 'italic 900 94px Condensed, sans-serif';
      g.textAlign = 'center';
      g.fillText(label, 256, 98, 474);
    });
    return new T.MeshBasicMaterial({ map: tex });
  }
  const signs = [sign('BAŇA', true), sign('WINGSUIT', false)];
  const arc = new T.TorusGeometry(1, 0.024, 6, 80);
  const bands = new T.TorusGeometry(1.055, 0.046, 6, 12, Math.PI * 0.32);
  const marker = new T.TorusGeometry(1, 0.011, 4, 72);
  const basalt = new T.CylinderGeometry(4.66, 8.5, 1, 7, 10);
  const vertices = basalt.attributes.position,
    colors = [];
  for (let i = 0; i < vertices.count; i++) {
    const h = vertices.getY(i),
      f = 1 + 0.088 * Math.sin(i * 1.1 + h * 3);
    vertices.setXYZ(i, vertices.getX(i) * f, h, vertices.getZ(i) * f);
    colors.push(0.19 + 0.15 * Math.sin(i * 4) ** 2, 0.09, 0.115);
  }
  basalt.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  basalt.computeVertexNormals();
  const halo = new T.SpriteMaterial({
    map: M.glow,
    transparent: true,
    opacity: 0.75,
    color: 0x1afbf9,
    blending: T.AdditiveBlending,
    depthWrite: false,
  });
  // Project the rider's current line onto the next hoop. Its position
  // includes the short drift after releasing steering and lift.
  const sight = new T.Group();
  scene.add(sight);
  const sightMat = new T.MeshBasicMaterial({ depthTest: false, depthWrite: false, transparent: true });
  const dot = new T.Mesh(new T.RingGeometry(0.28, 0.46, 24), sightMat);
  sight.add(dot);
  for (const dir of [-1, 1]) block(sight, sightMat, dir * 0.8, 0, 0, 0.52, 0.16, 0.012);
  sight.children.forEach((o) => (o.renderOrder = 10));
  function updateSight(p) {
    const ring = p.gliding && p.paths[p.rift.id].rings.find((o) => o.s > p.s);
    sight.visible = !!ring && !p.trick && ring.s - p.s > 4;
    if (!sight.visible) return;
    const d = ring.s - p.s;
    const drift = Math.min(1, d / (0.23 * p.speed));
    const x = p.x + p.vx * 0.15 * drift;
    const y = arch(p.rift, ring.s) + p.altitude + p.lift * 0.2 * drift;
    sight.position.set(center(ring.s) + x, elevation(ring.s) + 1.55 + y, -ring.s);
    sight.scale.setScalar(0.038 * d);
    sightMat.opacity = Math.min(1, (d - 4) * 0.16);
    sightMat.color.setHex(Math.hypot(x - ring.x, y - ring.y) < ring.radius ? 0x55fffc : 0xfff9e3);
  }
  const pieces = rifts.map((r) => {
    const g = new T.Group();
    scene.add(g);
    const fork = new T.Group();
    g.add(fork);
    fork.position.set(center(r.start), elevation(r.start), -r.start);
    if (r.id === 1) {
      const centre = new T.Mesh(new T.PlaneGeometry(5.35, 1.96), sign('ŠTÔLŇA', 2));
      centre.position.set(0, 8.2, 0.31);
      fork.add(centre);
    }
    if (!r.final) {
      for (const side of [-1, 1]) {
        const mine = side === r.side,
          m = mine ? amber : cyan;
        const banner = new T.Mesh(new T.PlaneGeometry(r.id === 1 ? 6.3 : 7.6, 1.96), signs[mine ? 0 : 1]);
        banner.position.set(side * (r.id === 1 ? 6.03 : 4.75), 8.2, 0.25);
        fork.add(banner);
        block(fork, metal, side * 4.75, 8.2, 0, 9.5, 2.25, 0.4);
        for (const i of [0, 1, 2]) block(fork, m, side * (3.25 + 1.5 * i), 6.95, 0, 1.15, 0.16, 0.4);
        {
          const x = side * 9.5;
          block(fork, metal, x, 4, 0, 0.2, 9, 0.29);
          block(fork, m, x, 3.6, 0.165, 0.13, 5.6, 0.11);
        }
        for (const d of [4, 9, 14, 19]) {
          const s = r.start - d;
          for (const k of [-1, 1]) {
            const x = center(s) - center(r.start) + side * 4.7 + k * 0.75;
            const stripe = block(fork, m, x, elevation(s) - elevation(r.start) + 0.2, d, 1.84, 0.06, 0.24);
            stripe.rotation.set(-0.23, -k * 0.55, 0);
          }
        }
      }
    }
    const rings = Array.from({ length: 5 }, (_, i) => {
      const obj = new T.Group();
      g.add(obj);
      obj.add(new T.Mesh(arc, i === 4 ? white : cyan));
      const thin = new T.Mesh(marker, white);
      thin.scale.setScalar(0.944);
      obj.add(thin);
      const wheel = new T.Group();
      obj.add(wheel);
      for (let q = 0; q < 4; q++) {
        const a = q * Math.PI * 0.5;
        const band = new T.Mesh(bands, metal);
        band.rotation.z = a - 0.16 * Math.PI;
        wheel.add(band);
        const bright = new T.Mesh(bands, i === 4 ? amber : cyan);
        bright.rotation.z = band.rotation.z;
        bright.scale.setScalar(1.01);
        bright.position.z = 0.024;
        wheel.add(bright);
        const flare = new T.Sprite(halo);
        flare.position.set(Math.cos(a), Math.sin(a), 0.04);
        flare.scale.setScalar(0.74);
        wheel.add(flare);
      }
      return { obj, wheel };
    });
    const eye = r.id > 0 ? archway(M, r.id) : null;
    const dangers = Array.from({ length: 3 }, (_, i) => {
      if (i === 1 && eye) {
        g.add(eye);
        return eye;
      }

      const rock = new T.Group();
      g.add(rock);
      const shaft = new T.Mesh(basalt, M.rock);
      shaft.scale.y = 245;
      shaft.position.y = -122.5;
      rock.add(shaft);
      for (let j = 0; j < 3; j++) {
        const rim = new T.Mesh(arc, amber);
        rim.scale.setScalar(4.99 + j * 0.2);
        rim.position.y = -1 - j * 1.12;
        rim.rotation.x = 1.57;
        rock.add(rim);
      }
      return rock;
    });
    return { g, r, fork, rings, dangers };
  });
  return (t, p) => {
    updateSight(p);
    for (const { g, r, fork, rings, dangers } of pieces) {
      g.visible = p.s > r.start - 202 && p.s < r.end + 48;
      if (!g.visible) continue;
      fork.visible = p.s < r.start + 1;
      const path = p.paths[r.id];
      const mine = p.rift === r && !p.gliding;
      rings.forEach(({ obj, wheel }, i) => {
        const o = path.rings[i];
        obj.visible = !mine && p.s < o.s + 1 && o.s - p.s < 228;
        if (!obj.visible) return;
        obj.position.set(center(o.s) + o.x, elevation(o.s) + o.y + 1.55, -o.s);
        obj.scale.setScalar(o.radius);
        wheel.rotation.z = (i % 2 ? -1 : 1) * 0.52 * t;
      });
      dangers.forEach((obj, i) => {
        const o = path.stacks[i];
        obj.visible = !p.secret && !o.struck && o.s > p.s - 6;
        obj.position.set(center(o.s) + o.x, elevation(o.s) + (o.arch ? o.y + 1.55 : o.top), -o.s);
      });
    }
  };
}
