import { charge, duration } from './flow.js';
// Take-off and gravity are measured along the slope normal.
const gravity = 22;
export const moves = {
  left: { label: '360° vľavo', duration: 0.535, value: 300, yaw: 1, pitch: 0 },
  right: { label: '360° vpravo', duration: 0.535, value: 300, yaw: -1, pitch: 0 },
  back: { label: 'Salto vzad', duration: 0.6, value: 450, yaw: 0, pitch: 1 },
  front: { label: 'Salto vpred', duration: 0.6, value: 450, yaw: 0, pitch: -1 },
};
// Leave time to clear the ground and to see the landing before touching down.
const takeoffTime = 0.082,
  settleTime = 0.06;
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
    spoiled: false,
  };
}
export function freshStyle() {
  return {
    ...resetAir(),
    jumpTarget: null,
    savedMove: null,
    score: 0,
    landed: 0,
    closeCalls: 0,
    comboBest: 0,
    styleStreak: 0,
    touchdown: -10,
    compress: 0,
    tuck: 0,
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
  p.spinTime = Math.min(0, p.flight - takeoffTime);
  emit(moves[move].yaw ? 'spin' : 'flip', null, -moves[move].yaw);
}
export function fly(p, k, dt, emit) {
  if (!p.hang) return false;
  if (k.trick && Object.hasOwn(moves, k.trick) && !p.spoiled) {
    const pending = p.trick ? moves[p.trick].duration - p.spinTime : Math.max(0, takeoffTime - p.flight);
    if (!p.next && p.airLeft >= pending + moves[k.trick].duration + settleTime) {
      if (p.trick) p.next = k.trick;
      else begin(p, k.trick, emit);
    }
  }
  const grip = k.grip && !p.spoiled && p.flight >= 0.1 && p.airLeft > 0.24;
  p.grab += (Number(!!grip) - p.grab) * (1 - Math.exp(-dt * 18));
  if (grip && !p.grabbed) {
    p.grabHold += dt;
    if (p.grabHold >= 0.23) {
      p.grabbed = true;
      p.pot += 250;
      emit('grab');
    }
  } else if (!grip) p.grabHold = 0;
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
      if (p.next && !p.spoiled) {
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
  // The board comes down automatically. Only an actual collision spoils
  // a trick. A late button cannot erase a move that was already landed.
  p.shake = Math.max(p.shake, p.spoiled ? 0.76 : 0.16);
  p.impactLoad = Math.min(1, p.hang * 0.43 + Math.abs(p.vx) * 0.02);
  p.balance = Math.min(0.88, p.balance + p.impactLoad * 0.24);
  if (!p.spoiled) {
    if (p.grabbed) p.grabs++;
    const count = p.combo.length + Number(p.grabbed);
    const points = Math.round(p.pot * (1 + Math.min(3, p.styleStreak) * 0.25));
    p.score += points;
    if (count) {
      p.landed += count;
      p.comboBest = Math.max(p.comboBest, count);
      p.styleStreak++;
    }
    p.energy = Math.min(100, p.energy + count * 5);
    p.speed = Math.max(10, p.speed - p.impactLoad * 1.6);
    emit('land');
    if (count) emit('trick', null, points);
    charge(p, Number(p.grabbed) * 18 + p.combo.length * 29 + (p.overLava && p.combo.length ? 32 : 0), emit);
  }
  p.overLava = false;
  Object.assign(p, resetAir());
}
export function suspension(p, dt, glance) {
  const u = (p.elapsed - p.touchdown) * 9;
  p.compress =
    u < 4 ? (1 + p.impactLoad * 0.42) * Math.sin(Math.min(Math.PI, u * 0.79)) * Math.exp(-u * 0.46) * 1.8 : 0;
  p.tuck += (Math.max(0, Math.min(1, p.air * 0.73)) - p.tuck) * (1 - Math.exp(-dt * 12));
  p.glance += ((glance ? 1 : 0) - p.glance) * (1 - Math.exp(-dt * 9));
  p.edge = Math.max(0, p.edge - dt * 2.7);
}

// Keep the simulation, countdown and pursuit on a single clock during slow motion.
export function timeScale(p) {
  if (p.stable) return 1;
  const flow = p.flow > duration - 0.65 ? 0.62 + 0.38 * ((duration - p.flow) / 0.65) ** 2 : 1;
  if (!p.trick) return flow;
  const left = moves[p.trick].duration - p.spinTime;
  const ease = Math.min(1, p.flight / 0.1, p.next ? 1 : left / 0.105);
  return flow + (0.47 - flow) * ease * ease * (3 - 2 * ease);
}
// Integrate a smooth acceleration, constant angular velocity and mirrored
// deceleration. This keeps the middle of the turn readable at low frame rates.
function sweep(u) {
  const edge = 0.18;
  if (u > 1 - edge) return 1 - sweep(1 - u);
  if (u >= edge) return (u - edge * 0.5) / (1 - edge);
  const x = u / edge;
  return (edge * x * x * x * (1 - 0.5 * x)) / (1 - edge);
}
export function rotation(p) {
  const move = moves[p.trick];
  if (!move || p.stable) return { spin: 0, flip: 0 };
  const u = Math.min(1, Math.max(0, p.spinTime / move.duration));
  const phase = Math.PI * 2 * sweep(u);
  return { spin: move.yaw * phase, flip: move.pitch * phase };
}
