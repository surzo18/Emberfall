import {
  lastLanding,
  collapseAt,
  rifts,
  inside,
  lineAcross,
  mineOffset,
  freshRoutes,
  enter,
  soar,
  smooth,
} from './routes.js';
import { moves, freshStyle, fly, land, launch, suspension } from './freestyle.js';
// Distance along the descent in metres. X is measured from the local centre.
export const caldera = {
  id: 'caldera',
  name: 'Kaldera',
  rifts,
  length: 2360,
  seconds: 86,
  width: 19,
  sections: ['Hrana krátera', 'Čadičový kaňon', 'Lávové polia', 'Posledný zlom'],
  gates: [560, 1400, 1770],
  // [start, fractured side, length]. Leave a safe line past adjacent rocks.
  breaks: [
    [530, -1, 17.5],
    [635, 1, 18.75],
    [1520, -1, 20],
    [2197.5, 1, 17.5],
  ],
  rivers: [682, 922, 1577, 2260],
  // [distance, lateral position, radius]. Keep a readable escape route on either side.
  basalt: [
    [46, -5, 2.1],
    [80, 1, 2.35],
    [582, 3, 2.6],
    [610, 2, 3],
    [746, -3, 3.2],
    [790, 5, 3],
    [855, -5, 2.4],
    [899, 0, 3.4],
    [1427, 5, 3],
    [1495, -5, 2.8],
    [1640, 2, 3.5],
    [1700, -3, 3.1],
    [2314, -4, 2.6],
  ],
  ramps: [
    [102, -3],
    [813, -2],
    [1458, -1],
    [1730, 3],
  ],
  bombs: [
    [774, 0],
    [1479, 1],
    [1667, -3],
    [2230, 1],
  ],
  caches: [
    [15, 1],
    [61, -4],
    [115, -3],
    [525, 1],
    [585, -4],
    [643, -4],
    [704, 4],
    [801, -2],
    [873, 4],
    [950, 4],
    [1400, -5],
    [1464, -1],
    [1523, 3],
    [1610, -4],
    [1729, 3],
    [2216, -4],
    [2291, 3],
  ],
};
const bends = (s) => 16 * Math.sin(s * 0.009) + 10 * Math.sin(s * 0.018 - 0.8) + 4 * Math.cos(s * 0.033);
const profile = (s) => -s * 0.253 + 2.6 * Math.sin(s * 0.034) + 0.55 * Math.cos(s * 0.078);
export const center = (s) => lineAcross(s, bends);
export const elevation = (s) =>
  lineAcross(s, profile) -
  rifts.reduce((drop, r) => drop + 0.127 * Math.min(320, Math.max(0, s - r.start)), 0);
export function hillside(s) {
  const range = Math.min(...rifts.map((r) => Math.max(0, r.start - s, s - r.end)));
  return smooth(range / 18);
}
export const floor = (s, x) =>
  elevation(s) +
  hillside(s) * (0.0065 * x * x + 0.031 * x * Math.sin(s * 0.025) + 0.055 * Math.sin(x * 1.6 + s * 0.55));
export function objects(level) {
  let list = [];
  function add(kind, s, x = 0, r = 1) {
    list.push({ kind, s, x, r, index: list.length });
  }
  level.basalt.forEach((a) => add('rock', ...a));
  level.rivers.forEach((s, i) => add('river', s, 0, 6 + i * 0.47));
  level.breaks?.forEach((a) => add('break', ...a));
  level.ramps.forEach((a) => add('ramp', ...a, 2.85));
  level.bombs.forEach((a) => add('bomb', ...a, 2.75));
  level.gates.forEach((s) => add('gate', s));
  level.caches.forEach(([s, x], i) => {
    for (let j = 0; j < (i % 3 === 0 ? 3 : 2); j++) add('cell', s + 7 * j, x, 1.9);
  });
  for (const r of level.rifts || [])
    if (!r.final) {
      for (const [d, side] of [
        [71, -1],
        [148, 1],
        [231, -1],
      ]) {
        const x = side * r.side * 1.95;
        add('crate', r.start + d, x, 1.58);
        for (const delta of [-15, -7, 0, 8]) add('cell', r.start + d + delta, -x, 1.85);
      }
      add('ramp', r.start + 260, 0, 2.85);
    }
  add('end', level.length);
  return list.sort((a, b) => a.s - b.s);
}
export function fresh(level = caldera, variant = 0) {
  return {
    ...freshStyle(),
    ...freshRoutes(variant),
    level,
    items: objects(level),
    s: 0,
    x: 0,
    vx: 0,
    speed: 13,
    wave: -54,
    rear: false,
    cause: null,
    ruptures: 0,
    air: 0,
    vy: 0,
    energy: 40,
    boost: 0,
    lean: 0,
    hit: 0,
    remaining: level.seconds,
    elapsed: 0,
    penalty: 0,
    progress: 0,
    cells: 0,
    section: 0,
    status: 'ready',
    shake: 0,
    pressingBoost: false,
    lock: false,
    chain: 0,
    bonus: 0,
  };
}
export function step(p, k, dt, emit = () => {}) {
  if (p.status !== 'ride') return;
  const prev = p.s;
  p.elapsed += dt;
  p.remaining -= dt;
  // The flow accelerates down successive slopes independently of the rider.
  // Secondary surges catch up across open ground. Near the rider the
  // front has a fixed speed, leaving time to recover from one impact.
  const gap = p.s - p.wave;
  // On the last pitch the eruption sends a faster surge through the chute.
  // Even with the surge, a rider carrying speed can recover from a hit.
  const rush = smooth((p.s - lastLanding) / 38);
  const waveSpeed =
    23.8 + 4.8 * p.progress + 1.6 * rush + Math.max(0, gap - 58 + 43 * rush) * (0.44 + 0.51 * rush);
  p.wave += dt * waveSpeed;
  p.rear = !!k.rear && !p.gliding;
  p.hit = Math.max(0, p.hit - dt);
  p.shake = Math.max(0, p.shake - dt * 3);
  suspension(p, dt, k.glance);
  if (p.gliding) {
    if (p.hang) {
      if (fly(p, { jump: k.jump }, dt, emit)) land(p, emit);
      p.entryHeight = p.air;
    }
    soar(p, k, dt, emit);
    p.progress = Math.min(1, p.s / p.level.length);
    finish(p, emit);
    return;
  }
  if (!k.boost || p.energy >= 15) p.lock = false;
  const active = !!k.boost && p.energy > 0 && !p.lock && !k.brake;
  if (active && !p.pressingBoost) emit('boost');
  p.pressingBoost = active;
  p.boost = Math.max(0, Math.min(1, p.boost + dt * (active ? 6 : -4)));
  p.energy = Math.min(100, Math.max(0, p.energy + (active ? -29 : 1.55) * dt));
  if (p.energy <= 0) p.lock = true;

  // Speed follows the hill grade. Airborne riders keep their momentum.
  const air = p.hang > 0;
  const slope = (elevation(p.s - 2) - elevation(p.s + 2)) / 4;
  const grip = air ? 0.26 : 1;
  p.brake += ((k.brake && !air ? 1 : 0) - p.brake) * (1 - Math.exp(-dt * 10));
  const steer = k.steer || 0;
  const edgeSpeed = 10.4 + Math.min(4.9, p.speed * 0.164) - p.brake * 3.1;
  const requested = steer * edgeSpeed;
  const reversing = steer * p.vx < 0;
  const gripRate = (reversing ? 8.2 : steer ? 7.3 : 9.6) + p.brake * 3;
  p.vx += (requested - p.vx) * (1 - Math.exp(-grip * gripRate * dt));
  p.lean += (steer * 0.48 + (0.52 * p.vx) / edgeSpeed - p.lean) * (1 - Math.exp(-8.1 * dt));
  const drag = 0.0175 * p.speed * p.speed;
  const carving = Math.abs(p.vx) * 0.092 + (reversing ? 2.45 : 0);
  const drive = 6.9 + 26 * slope + 23 * p.boost;
  const braking = p.brake * Math.max(0, p.speed - 10) * 3.9;
  const a = air ? p.boost * 6 - 1.6 : drive - drag - carving - braking;
  p.speed = Math.max(10, Math.min(49, p.speed + a * dt));
  const edge = p.rift ? 4.15 : p.level.width / 2 - 0.65;
  p.x = Math.min(edge, Math.max(-edge, p.x + p.vx * dt));
  if (Math.abs(p.x) >= edge && p.vx * p.x > 0) {
    if (Math.abs(p.vx) > 6 && !p.edge) {
      p.edge = 1;
      p.shake = Math.max(0.31, p.shake);
      p.speed = Math.max(11, p.speed - 2.7);
      emit('edge', null, Math.sign(p.x));
    }
    p.vx = -p.vx * 0.22;
    p.speed = Math.max(10, p.speed - dt * 17);
  }
  p.s += p.speed * dt;
  p.progress = Math.min(1, p.s / p.level.length);
  if (prev < collapseAt && p.s >= collapseAt) {
    emit('collapse');
    p.shake = Math.max(0.56, p.shake);
  }
  p.tilt += (Math.atan(slope) - p.tilt) * (1 - Math.exp(-dt * 5));
  if (p.rift) {
    p.offset = mineOffset(p.rift, p.s);
    if (p.s >= p.rift.end) {
      p.x += p.offset;
      p.x = Math.max(-8.85, Math.min(8.85, p.x));
      p.offset = 0;
      p.rift = null;
      p.energy = Math.min(100, p.energy + 20);
      emit('mineExit');
    }
  } else {
    const r = inside(p.s);
    if (r && prev < r.start) {
      enter(p, r, emit);
      if (p.gliding) {
        finish(p, emit);
        return;
      }
    }
  }
  const wantsTrick = k.trick && Object.hasOwn(moves, k.trick);
  const lip =
    !air &&
    (k.jump || wantsTrick) &&
    p.items.find(
      (o) => o.kind === 'ramp' && !o.done && o.s - p.s >= 0 && o.s - p.s <= 6 && Math.abs(o.x - p.x) < o.r,
    );
  const takeoff = (k.jump || wantsTrick) && !air;
  function ramp(o) {
    launch(p, true);
    p.speed = Math.min(49, p.speed + 4);
    p.energy = Math.min(100, p.energy + 12);
    emit('ramp', o);
    o.done = true;
  }
  if (lip) ramp(lip);
  else if (takeoff) {
    launch(p, false);
    emit('jump');
  }
  const touching = fly(p, k, dt, emit);
  function hit(o, loss) {
    o.impact = p.elapsed;
    if (p.hit > 0) return;
    p.hit = 1.02;
    p.styleStreak = 0;
    if (p.hang) p.spoiled = true;
    p.shake = 1;
    p.speed = 11;
    p.lean *= 0.45;
    p.energy = Math.max(0, p.energy - 12);
    p.remaining -= loss;
    p.penalty += loss;
    p.chain = 0;
    emit('hit', o, loss);
  }
  for (const o of p.items) {
    const d = o.s - p.s;
    if (d > 105) break;
    if (o.done) continue;
    const dx = Math.abs(o.x - p.x);
    if ((inside(o.s) ?? null) !== p.rift) continue;
    if (o.kind === 'bomb' && !o.warned && d < Math.max(50, p.speed * 2.7)) {
      o.warned = true;
      emit('eruption', o);
    }
    if (o.kind === 'river' && !o.warned && d < Math.max(35, p.speed * 1.53)) {
      o.warned = true;
      emit('warn', o);
    }
    if (o.kind === 'break') {
      if (!o.warned && d <= 65) {
        o.warned = true;
        emit('fracture', o);
      }
      if (d <= 0 && d >= -o.r && p.x * o.x > 0.5 && p.air < 0.1) {
        hit(o, 4);
        o.done = true;
      } else if (d < -o.r) {
        o.done = true;
        if (prev <= o.s + o.r && !p.hit) {
          p.ruptures++;
          emit('safe', o);
        }
      }
      continue;
    }
    if (d > 6) continue;
    if (o.kind === 'river') {
      if (d <= 0 && d >= -o.r && p.air < 0.1) {
        hit(o, 4);
        o.done = true;
      }
      if (d < -o.r && !o.done) {
        emit('clear', o);
        o.done = true;
      }
      continue;
    }
    if (o.kind === 'cell') {
      if (dx < o.r && Math.abs(d) < 1.9 && p.air < 3.5) {
        p.cells++;
        p.chain++;
        p.energy = Math.min(100, p.energy + 13);
        o.done = true;
        emit('crystal', o);
        if (p.chain % 6 === 0) {
          p.bonus++;
          p.remaining++;
          emit('chain', o);
        }
      }
    } else if (o.kind === 'ramp' && d <= 3.5 && d >= 0 && dx < o.r && !p.hang) {
      ramp(o);
    } else if (o.kind === 'rock' || o.kind === 'bomb' || o.kind === 'crate') {
      if (dx * dx + d * d < (o.r + 0.32) ** 2 && p.air < o.r * 1.13) {
        hit(o, 3);
        o.done = true;
      } else if (d <= 0 && prev < o.s && dx >= o.r + 0.32 && dx < o.r + 1.23 && p.air < 0.5 && !p.hit) {
        p.closeCalls++;
        p.score += 100;
        p.energy = Math.min(100, p.energy + 7);
        emit('near', o);
      }
    } else if (o.kind === 'gate' && d <= 0 && prev < o.s) {
      p.remaining += 3;
      p.bonus += 3;
      p.energy = Math.min(100, p.energy + 25);
      p.section++;
      o.done = true;
      emit('gate', o);
    }
    if (d < -6) o.done = true;
  }
  if (touching) land(p, emit);
  finish(p, emit);
}
function finish(p, emit) {
  if (p.remaining <= 0 || p.wave >= p.s) {
    p.cause = p.wave >= p.s ? 'wave' : 'time';
    p.remaining = Math.max(0, p.remaining);
    p.status = 'lose';
    emit('lose');
  } else if (p.s >= p.level.length) {
    p.status = 'win';
    emit('win');
  }
}
