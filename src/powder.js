import { charge, breakFlow } from './flow.js';
import { launch } from './freestyle.js';
import { vent } from './highland.js';

export function spill(p, side, emit) {
  if (p.spill || p.hang || p.rift) return;
  breakFlow(p, emit);
  p.spill = 1.28;
  p.spillSide = side || 1;
  p.tumble = 0;
  p.speed = Math.max(11, Math.min(p.speed * 0.57, 21));
  p.vx = -p.spillSide * 4;
  p.turn = p.drift = p.slideTime = p.balance = 0;
  p.chain = p.styleStreak = 0;
  p.shake = 0.85;
  p.spills++;
  emit('spill');
}
// Continue moving on the slope during a fall. A timed input plants the edge
// early. Auto recovery is slower, but avoids trapping a player on the ground.
export function recover(p, k, dt, emit) {
  const regain = k.jump && p.spill <= 1.05 && p.spill > 0.31;
  if (regain) {
    p.spill = 0.31;
    p.recoveries++;
    p.energy = Math.min(100, p.energy + 12);
    p.speed = Math.max(23, p.speed);
    emit('recover');
  }
  p.spill = Math.max(0, p.spill - dt);
  const low = p.spill > 0.31 ? 1 : 0;
  p.tumble += (low - p.tumble) * (1 - Math.exp(-15 * dt));
  if (!p.spill) p.tumble = 0;
  return { steer: p.spill < 0.31 ? k.steer : 0 };
}

export function seismic(p, prev, hit, emit) {
  for (const o of p.slides) {
    const d = o.s - p.s;
    if (d > 126 || d < -5 || o.struck) continue;
    if (!o.warned) {
      o.warned = true;
      emit('crack', o);
    }
    if (d < 75 && !o.shook) {
      o.shook = true;
      p.shake = Math.max(0.56, p.shake);
      emit('quake', o);
    }
    const x = p.x * o.side;
    if (d <= 4 && x >= o.inner && x <= o.outer) {
      o.struck = true;
      hit({ kind: 'slide', x: p.x, s: o.s }, 3);
    }
  }
  if (!p.free && prev < vent && p.s >= vent && Math.abs(p.x) < 10 && !p.hang && !p.spill) {
    launch(p, true);
    p.shake = 0.52;
    emit('quake');
    emit('vent');
  }
}
export function cut(p, o, emit) {
  p.lines++;
  p.score += 500;
  p.precision++;
  p.energy = Math.min(100, p.energy + 24);
  p.speed = Math.max(43, p.speed);
  charge(p, 39, emit);
  emit('line', o);
}
