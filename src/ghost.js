import * as T from 'three';
import { createAthlete } from './athlete.js';
import { center, elevation } from './course.js';

export function createGhost(scene) {
  const rider = createAthlete();
  const pivot = new T.Group();
  scene.add(pivot);
  const glow = new T.MeshBasicMaterial({
    color: 0x5ffaff,
    transparent: true,
    opacity: 0.32,
    depthWrite: false,
    side: T.DoubleSide,
  });
  glow.forceSinglePass = true;
  rider.root.traverse((o) => {
    if (o.isMesh) o.material = glow;
  });
  rider.root.position.y = -0.83;
  pivot.add(rider.root);
  const suit = new T.Group();
  const skin = new T.BufferGeometry();
  skin.setAttribute(
    'position',
    new T.Float32BufferAttribute(
      [-0.23, 0, -0.55, -1.23, 0, -0.32, -0.27, 0, 0.92, 0.27, 0, 0.92, 1.23, 0, -0.32, 0.23, 0, -0.55],
      3,
    ),
  );
  skin.setIndex([0, 1, 2, 0, 2, 3, 0, 3, 5, 5, 3, 4]);
  suit.add(new T.Mesh(skin, glow));
  const helmet = new T.Mesh(new T.SphereGeometry(0.21, 10, 8), glow);
  helmet.position.z = -0.69;
  suit.add(helmet);
  const torso = new T.Mesh(new T.CapsuleGeometry(0.22, 0.88, 4, 8), glow);
  torso.rotation.x = Math.PI / 2;
  suit.add(torso);
  pivot.add(suit);
  return (t, p, camera) => {
    const o = p.ghost;
    pivot.visible = !!o && p.status === 'ride' && Math.abs(o.s - p.s) < 125;
    if (!pivot.visible) return;
    pivot.position.set(center(o.s) + o.x, o.y + 0.83 + 0.49 * o.wings, -o.s);
    const dist = pivot.position.distanceTo(camera.position);
    pivot.visible = dist > 2;
    if (!pivot.visible) return;
    glow.opacity = 0.38 * T.MathUtils.smoothstep(dist, 2, 5) * (1 - T.MathUtils.smoothstep(dist, 80, 125));
    const yaw = -Math.atan((center(o.s + 6) - center(o.s)) / 6);
    const incline = Math.atan((elevation(o.s + 6) - elevation(o.s)) / 6);
    pivot.rotation.set(incline, yaw, 0, 'YXZ');
    pivot.rotateY(o.spin);
    pivot.rotateX(o.flip);
    pivot.rotateZ(-0.32 * o.lean);
    suit.visible = o.wings > 0.4;
    rider.root.visible = !suit.visible;
    if (rider.root.visible) rider.update(t, o);
  };
}
