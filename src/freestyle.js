import { charge, breakFlow, duration } from './flow.js';
// Take-off and gravity are measured along the slope normal. This keeps the
// touchdown indicator and the collision test on the same timeline.
const gravity = 22;
export const moves = {
  left: { label: '360° vľavo', duration: 0.49, value: 300, yaw: 1, pitch: 0 },
  right: { label: '360° vpravo', duration: 0.49, value: 300, yaw: -1, pitch: 0 },
  back: { label: 'Salto vzad', duration: 0.59, value: 450, yaw: 0, pitch: 1 },
  front: { label: 'Salto vpred', duration: 0.59, value: 450, yaw: 0, pitch: -1 },
};
export const perfectWindow = 0.205;
export function resetAir() {
  return {
    grab: 0,
    grabHold: 0,
    grabbed: false,
    flight: 0,
    hang: 0,
    airLeft: 0,
    trick: null,
    spinTime: 0,
    next: null,
    combo: [],
    pot: 0,
    brace: null,
    spoiled: false,
  };
}
export function freshStyle() {
  return {
    ...resetAir(),
    score: 0,
    landed: 0,
    perfects: 0,
    misses: 0,
    closeCalls: 0,
    comboBest: 0,
    styleStreak: 0,
    touchdown: -10,
    compress: 0,
    tuck: 0,
    bail: 0,
    edge: 0,
    brake: 0,
    tilt: 0,
    glance: 0,
  };
}
export function launch(p, ramp) {
  Object.assign(p, resetAir());
  p.vy = ramp ? 13.85 + Math.min(1, p.speed / 44) : 9.75;
  p.hang = p.airLeft = (2 * p.vy) / gravity;
}
function begin(p, move, emit) {
  p.trick = move;
  p.spinTime = 0;
  emit(moves[move].yaw ? 'spin' : 'flip', null, -moves[move].yaw);
}
export function fly(p, k, dt, emit) {
  if (!p.hang) return false;
  if (k.trick && Object.hasOwn(moves, k.trick) && !p.spoiled) {
    if (!p.trick) begin(p, k.trick, emit);
    else if (!p.next && (p.hang > 1 || p.spinTime > moves[p.trick].duration * 0.4)) p.next = k.trick;
  }
  const grip = k.grip && !p.spoiled && p.flight >= 0.1 && p.airLeft > 0.18;
  p.grab += (Number(!!grip) - p.grab) * (1 - Math.exp(-dt * 18));
  if (grip && !p.grabbed) {
    p.grabHold += dt;
    if (p.grabHold >= 0.23) {
      p.grabbed = true;
      // Holding after a launch is intentional, unlike an early tap.
      if (p.brace === false) p.brace = null;
      p.pot += 250;
      emit('grab');
    }
  } else if (!grip) p.grabHold = 0;
  if (k.jump && p.flight > 0.09 && p.brace === null) p.brace = p.airLeft <= perfectWindow;
  const delta = Math.min(p.airLeft, dt);
  p.flight += delta;
  p.airLeft = Math.max(0, p.hang - p.flight);
  p.air = gravity * 0.5 * p.flight * p.airLeft;
  p.vy = gravity * (p.hang * 0.5 - p.flight);
  if (p.trick) {
    p.spinTime += delta;
    const m = moves[p.trick];
    if (p.spinTime >= m.duration - 1e-8) {
      p.combo.push(p.trick);
      p.pot += m.value * p.combo.length;
      const carry = p.spinTime - m.duration;
      p.trick = null;
      if (p.next) {
        begin(p, p.next, emit);
        p.next = null;
        p.spinTime = carry;
      }
    }
  }
  if (p.airLeft > 1e-7) return false;
  p.vy = p.air = 0;
  return true;
}
export function land(p, emit) {
  p.touchdown = p.elapsed;
  const failed = p.trick !== null || p.spoiled;
  const perfect = p.brace === true && !failed;
  p.shake = Math.max(p.shake, failed ? 0.76 : perfect ? 0.12 : 0.35);
  p.impactLoad = perfect ? 0.05 : failed ? 1 : Math.min(1, p.hang * 0.43 + Math.abs(p.vx) * 0.02);
  p.balance = perfect ? 0 : Math.min(0.88, p.balance + p.impactLoad * 0.24);
  if (failed) {
    breakFlow(p, emit);
    p.styleStreak = 0;
    if (!p.spoiled) {
      p.misses++;
      p.bail = 1;
      p.speed = Math.max(11, p.speed * 0.58);
      emit('bail');
    }
  } else {
    if (p.grabbed) p.grabs++;
    const count = p.combo.length + Number(p.grabbed);
    const points = (p.pot + (perfect ? 150 : 0)) * (1 + Math.min(3, p.styleStreak) * 0.25);
    p.score += Math.round(points);
    if (count) {
      p.landed += count;
      p.comboBest = Math.max(p.comboBest, count);
      p.styleStreak++;
    }
    if (perfect) {
      p.perfects++;
      p.speed = Math.min(49 + 8 * p.flowPower, p.speed + 3);
    }
    p.energy = Math.min(100, p.energy + count * 5 + (perfect ? 9 : 0));
    if (!perfect) p.speed = Math.max(10, p.speed - p.impactLoad * 1.6);
    emit('land');
    if (perfect || count) emit(perfect ? 'perfect' : 'trick', null, Math.round(points));
  }
  if (!failed)
    charge(
      p,
      Number(p.grabbed) * 18 +
        p.combo.length * 29 +
        (perfect ? 23 : 0) +
        (p.overLava && p.combo.length ? 32 : 0),
      emit,
    );
  p.overLava = false;
  Object.assign(p, resetAir());
}
export function suspension(p, dt, glance) {
  const u = (p.elapsed - p.touchdown) * 9;
  p.compress =
    u < 4 ? (1 + p.impactLoad * 0.42) * Math.sin(Math.min(Math.PI, u * 0.79)) * Math.exp(-u * 0.46) * 1.8 : 0;
  p.tuck += (Math.max(0, Math.min(1, p.air * 0.73)) - p.tuck) * (1 - Math.exp(-dt * 12));
  p.glance += ((glance ? 1 : 0) - p.glance) * (1 - Math.exp(-dt * 9));
  p.bail = Math.max(0, p.bail - dt * 1.65);
  p.edge = Math.max(0, p.edge - dt * 2.7);
}

// Keep the simulation, countdown and pursuit on a single clock during slow motion.
export function timeScale(p) {
  if (p.stable) return 1;
  if (p.trick && !p.spoiled) return 0.56;
  return p.flow > duration - 0.65 ? 0.62 + 0.38 * ((duration - p.flow) / 0.65) ** 2 : 1;
}
export function rotation(p) {
  const move = moves[p.trick];
  if (!move || p.stable) return { spin: 0, flip: 0 };
  const available = p.spinTime + p.airLeft;
  // A late attempt cannot physically complete. Pull out before touchdown
  // instead of snapping an inverted head back to the horizon in one frame.
  const short = available < move.duration - 1e-8;
  const u = Math.min(1, p.spinTime / Math.max(1e-6, short ? available : move.duration));
  const phase = short
    ? 0.84 * (available / move.duration) ** 2 * Math.sin(Math.PI * u) ** 2
    : Math.PI * 2 * (u - Math.sin(Math.PI * 2 * u) * 0.124);
  return { spin: move.yaw * phase, flip: move.pitch * phase };
}
