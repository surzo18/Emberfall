import { smooth } from './routes.js';
import { width } from './highland.js';
import { spill } from './powder.js';
import { charge, crash } from './flow.js';

// The edge bites harder under braking. A fast reversal first sheds lateral
// momentum, then cuts across the fall line. Loading a landing costs grip.
export function carve(p, k, dt, slope, emit, bank = 0, bend = 0) {
  const air = p.hang > 0;
  p.brake += ((k.brake && !air ? 1 : 0) - p.brake) * (1 - Math.exp(-dt * 10));
  const steer = k.steer || 0;
  const pace = Math.max(0, Math.min(1, (p.speed - 21) / 27));
  const radius = width(p.s);
  const open = smooth((radius - 9.5) / 18) * (p.s < 0 ? 1 : 0.24);
  const drifting = !!(k.brake && steer && !air && !p.spill && p.speed > 16);
  p.drift += (Number(drifting) - p.drift) * (1 - Math.exp(-dt * 9));
  if (drifting) p.slideTime += dt;
  else {
    if (!k.brake && !air && !p.hit && !p.spill && p.slideTime >= 0.34 && p.slideTime < 1.6 && !p.balance) {
      p.drifts++;
      p.score += 175;
      p.speed = Math.min(49 + p.flowPower * 8, p.speed + 4.5);
      p.energy = Math.min(100, p.energy + 10);
      charge(p, 16, emit);
      emit('drift');
    }
    p.slideTime = 0;
  }
  const edgeSpeed = 10.4 + open * 4.2 + Math.min(5.5, p.speed * 0.16) - p.brake * 3.1 + p.drift * 5;
  // Heading is measured in world space. On open ground the board carries
  // its yaw through a bend. On bridges the edge guides it along the deck.
  const goal = steer * (0.64 + 0.24 * p.drift) - Math.max(-0.24, Math.min(0.24, bank * 0.54));
  const yawRate = air ? 0.36 : steer ? 4.7 - 1.6 * p.drift : 2.7;
  p.turn += (goal * open - p.turn) * (1 - Math.exp(-dt * yawRate));
  if (open === 0) p.turn = 0;
  const cross = p.speed * (Math.sin(p.turn) - bend * Math.cos(p.turn));
  const reversing = steer * p.vx < 0;
  const shear = Math.min(1.25, Math.abs(p.vx) / edgeSpeed);
  const skid = air ? 0 : Math.min(1, shear * (pace * 0.47 + (reversing ? 0.8 : 0)) + 0.55 * p.impactLoad);
  p.slip += (Math.max(p.drift, skid) - p.slip) * (1 - Math.exp(-dt * 9));
  const traction = (air ? 0.26 : 1) * (1 - 0.32 * p.slip);
  const grip = ((reversing ? 7.4 : steer ? 7.6 : 9.2) - pace * 2.35 + p.brake * 5) * traction;
  const camber = p.rift || air ? 0 : -0.085 * p.x;
  const lateral = (steer * edgeSpeed + camber) * (1 - open) + cross * open;
  p.vx += (lateral - p.vx) * (1 - Math.exp(-grip * (1 - 0.46 * p.drift) * dt));
  const lateralGrade = Math.max(-0.2, Math.min(0.2, (-bank * p.vx) / p.speed));
  p.lean += (steer * 0.48 + (0.52 * p.vx) / (edgeSpeed + open * 10) - p.lean) * (1 - Math.exp(-8.1 * dt));
  const drag = 0.0175 * p.speed * p.speed;
  const carving = Math.abs(p.vx) * 0.092 + (reversing ? 2.45 : 0) + p.slip * 2.1;
  const drive = 6.9 + 26 * (slope + open * lateralGrade) + 23 * p.boost + 19 * p.flowPower;
  const braking = p.brake * Math.max(0, p.speed - 10) * (drifting ? 0.68 : 3.9);
  const a = air ? p.boost * 6 - 1.6 + p.flowPower * 3 : drive - drag - carving - braking;
  p.speed = Math.max(10, Math.min(49 + p.flowPower * 8, p.speed + a * dt));

  const limit = p.rift ? 4.15 : radius - 0.65;
  const next = p.x + p.vx * dt;
  const side = Math.sign(next);
  const atEdge = Math.abs(next) >= limit;
  const pushing = atEdge && steer === side;
  const old = p.balance;
  p.balance = Math.min(
    1,
    Math.max(0, p.balance + dt * (pushing && !k.brake ? 1.12 + 0.6 * pace : -1.65 - 1.7 * p.brake)),
  );
  if (atEdge && side * p.vx > 0) {
    if (Math.abs(p.vx) > 6 && !p.edge) {
      p.edge = 1;
      p.shake = Math.max(0.31, p.shake);
      p.speed = Math.max(11, p.speed - 2.7);
      p.balance = Math.min(1, p.balance + 0.13);
      emit('edge', null, side);
    }
    p.vx = 0;
    p.speed = Math.max(10, p.speed - dt * 17);
  }
  if (old < 0.28 && p.balance >= 0.28) emit('danger', null, side);
  p.x = atEdge ? limit * side : next;
  if (p.balance >= 1) {
    if (p.rift || p.hang) crash(p, 'edge', emit);
    else spill(p, side, emit);
  }
}
