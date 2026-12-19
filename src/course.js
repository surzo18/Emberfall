import { freshLines, wallRise, shaftOffset, rideLines, incidents } from './lines.js';
import { jumpRiver } from './guidance.js';
import { summit, ridge, drop, relief, slides, cuts, workouts } from './highland.js';
import { spill, recover, seismic, cut } from './powder.js';
import { freshHazards, updateHazards } from './hazards.js';
import { crash, reward, freshFlow, updateFlow, charge, breakFlow } from './flow.js';
import { carve } from './carve.js';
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
  length: 2600,
  seconds: 90,
  start: summit,
  width: 19,
  sections: ['Kráter', 'Voľný svah', 'Opustená baňa', 'Horiaci les', 'Pobrežie'],
  flags: [
    [570, 17],
    [630, 21],
    [700, 16],
  ],
  gates: [498, 1400, 1770],
  // [start, fractured side, length]. Leave a safe line past adjacent rocks.
  breaks: [
    [530, -1, 17.5],
    [635, 1, 18.75],
    [1520, -1, 20],
    [2367.5, 1, 17.5],
  ],
  rivers: [682, 922, 1577, 2460],
  // [distance, lateral position, radius]. Keep a readable escape route on either side.
  basalt: [
    [46, -5, 2.1],
    [80, 1, 2.35],
    [570, 25, 2.4],
    [591, -12, 2],
    [618, 12, 2.1],
    [658, -24, 2.4],
    [692, 24, 2.1],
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
    [2520, -4, 2.6],
  ],
  ramps: [
    [102, -3],
    [610, -21],
    [656, 18],
    [813, -2],
    [1458, -1],
    [1730, 3],
  ],
  bombs: [
    [774, 0],
    [1479, 1],
    [1667, -3],
    [2410, 4.65],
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
    [1810, 0],
    [553, -16],
    [617, 21],
    [677, -16],
    [2390, -4],
    [2500, 3],
  ],
};
export const boundaries = [480, 800, 1360, 1920];
export const sectionAt = (s) =>
  s < 0 ? 'Horný svah' : caldera.sections[boundaries.filter((b) => s >= b).length];
const bends = (s) => 16 * Math.sin(s * 0.009) + 10 * Math.sin(s * 0.018 - 0.8) + 4 * Math.cos(s * 0.033);
const profile = (s) => -s * 0.253 + 2.6 * Math.sin(s * 0.034) + 0.55 * Math.cos(s * 0.078);
export const center = (s) => lineAcross(s, bends) + ridge(s);
export const elevation = (s) =>
  lineAcross(s, profile) +
  drop(s) -
  rifts.reduce((drop, r) => drop + 0.127 * Math.min(r.end - r.start, Math.max(0, s - r.start)), 0);
export function hillside(s) {
  const range = Math.min(...rifts.map((r) => Math.max(0, r.start - s, s - r.end)));
  return smooth(range / 18);
}
export const floor = (s, x) =>
  elevation(s) +
  relief(s, x) +
  wallRise(s, x) +
  hillside(s) *
    (0.0065 * Math.min(x * x, 32 ** 2) +
      0.55 * smooth((Math.abs(x) - 9.5) / 9) * Math.sin(s * 0.107 + x * 0.27) +
      0.031 * x * Math.sin(s * 0.025) +
      0.055 * Math.sin(x * 1.6 + s * 0.55));
export function objects(level, variant = 0) {
  let list = [];
  function add(kind, s, x = 0, r = 1) {
    list.push({ kind, s, x, r, index: list.length });
  }
  for (const side of [-1, 1]) for (const [s, x] of level.flags || []) add('flag', s, x * side, 3.8);
  for (const [s, x] of cuts)
    for (const side of [-1, 1]) {
      add('cut', s, side * x, 5.6);
      for (const dir of [-1, 1]) add('rock', s, side * x + dir * 9, 2.65);
      for (const d of [14, 25, 36]) add('cell', s - d, side * x, 2.4);
    }
  level.basalt.forEach((a) => add('rock', ...a));
  level.rivers.forEach((s, i) => add('river', s, 0, 6 + i * 0.47));
  level.breaks?.forEach(([s, x, len]) => add('break', s, variant ? -x : x, len));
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
    ...freshLines(),
    ...freshFlow(),
    ...freshHazards(),
    variant,
    ...freshRoutes(variant),
    level,
    items: objects(level, variant),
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
    flags: 0,
    turn: 0,
    drift: 0,
    slideTime: 0,
    drifts: 0,
    tumble: 0,
    spill: 0,
    spillSide: 1,
    spills: 0,
    recoveries: 0,
    slides: [],
    lines: 0,
    ash: 0,
    from: 0,
    to: level.length,
    training: false,
    free: false,

    rescueTime: 0,
    section: 0,
    status: 'ready',
    shake: 0,
    pressingBoost: false,
    lock: false,
    chain: 0,
    bonus: 0,
  };
}
// Physics stations are relative to the crater. The upper mountain begins
// 640 metres above that origin. Practice uses the very same world coordinates.
export function startRun(pattern = 0, workout = -1) {
  const p = fresh(caldera, pattern & 1);
  const training = workout >= 0;
  const [, from, to] = training ? workouts[workout] : ['', summit, caldera.length];
  Object.assign(p, {
    pattern,
    workout,
    training,
    free: workout === 0,
    from,
    to,
    s: from,
    wave: from - (training ? 500 : 61),
    slides: workout === 0 ? [] : slides(pattern).filter((o) => o.s >= from && o.s < to),
    energy: 65,
    speed: from === summit ? 16 : 27,
  });
  for (const o of p.items) if (p.free || o.s < from) o.done = true;
  p.section = p.level.gates.filter((s) => s < from).length;
  return p;
}
export function step(p, k, dt, emit = () => {}) {
  if (p.status !== 'ride') return;
  const prev = p.s;
  // Accept the press as soon as the cue is visible. Load the board until
  // a normal arc can clear the far bank, even if the player is braking.
  const trickPressed = k.trick && Object.hasOwn(moves, k.trick);
  if ((k.jump || trickPressed) && !p.jumpTarget) p.jumpTarget = jumpRiver(p);
  if (p.jumpTarget && trickPressed) p.savedMove = k.trick;
  p.elapsed += dt;
  if (!p.training) p.remaining -= dt;
  if (p.spill) k = recover(p, k, dt, emit);
  updateFlow(p, dt, emit);
  // The flow accelerates down successive slopes independently of the rider.
  // Secondary surges catch up across open ground. Near the rider the
  // front has a fixed speed, leaving time to recover from one impact.
  const gap = p.s - p.wave;
  // On the last pitch the eruption sends a faster surge through the chute.
  // Even with the surge, a rider carrying speed can recover from a hit.
  const rush = smooth((p.s - lastLanding) / 38);
  // Pressure pulses travel through the open basin and the forest. Close
  // gaps switch to a slower front so a clean line can pull away again.
  const surge = p.slides.reduce(
    (n, o) => Math.max(n, smooth((p.s - o.s + 125) / 70) * smooth((o.s + 65 - p.s) / 70)),
    0,
  );
  const front = 58 - 38 * rush - 43 * surge;
  const waveSpeed =
    23.8 + 4.8 * p.progress + 1.6 * rush + Math.max(0, gap - front) * (0.44 + 0.51 * rush + 0.82 * surge);
  if (!p.training) p.wave += dt * waveSpeed;
  else p.wave = p.s - 500;
  p.ash = surge;
  p.rear = !!k.rear && !p.gliding;
  p.hit = Math.max(0, p.hit - dt);
  p.shake = Math.max(0, p.shake - dt * 3);
  suspension(p, dt, k.glance);
  p.crouch +=
    (Number(!!p.jumpTarget || (p.committed && p.s < 1920 && !p.hang)) - p.crouch) * (1 - Math.exp(-dt * 13));
  if (p.gliding) {
    if (p.hang) {
      if (fly(p, {}, dt, emit)) land(p, emit);
      p.entryHeight = p.air;
    }
    soar(p, k, dt, emit);
    p.progress = Math.min(1, (p.s - p.from) / (p.to - p.from));
    finish(p, emit);
    return;
  }
  if (!k.boost || p.energy >= 15) p.lock = false;
  const active = !!k.boost && p.energy > 0 && !p.lock && !k.brake;
  if (active && !p.pressingBoost) emit('boost');
  p.pressingBoost = active;
  p.boost = Math.max(0, Math.min(1, p.boost + dt * (active ? 6 : -4)));
  p.energy = Math.min(100, Math.max(0, p.energy + (active ? (p.flow > 0 ? 0 : -29) : 1.55) * dt));
  if (p.energy <= 0) p.lock = true;

  // Speed follows the hill grade. Airborne riders keep their momentum.
  const slope =
    p.s < 0 || (p.s > 480 && p.s < 800)
      ? (floor(p.s - 2, p.x) - floor(p.s + 2, p.x)) / 4
      : (elevation(p.s - 2) - elevation(p.s + 2)) / 4;
  const bank = (floor(p.s, p.x + 0.75) - floor(p.s, p.x - 0.75)) / 1.5;
  const bend = (center(p.s + 2) - center(p.s - 2)) / 4;
  carve(p, k, dt, slope, emit, bank, bend);
  if (p.status !== 'ride') return;
  p.s += p.speed * dt * Math.cos(p.turn);
  p.progress = Math.min(1, (p.s - p.from) / (p.to - p.from));
  rideLines(p, k, dt, prev, emit);
  if (prev < 1920 && p.s >= collapseAt && (k.jump || k.trick || p.hang) && !p.spill) p.committed = true;
  if (prev < collapseAt && p.s >= collapseAt) {
    emit('collapse');
    p.shake = Math.max(0.56, p.shake);
  }
  p.tilt += (Math.atan(slope) - p.tilt) * (1 - Math.exp(-dt * 5));
  if (p.rift) {
    p.offset = p.secret ? shaftOffset(p.s) : mineOffset(p.rift, p.s);
    if (p.s >= p.rift.end) {
      p.x += p.offset;
      p.x = Math.max(-8.85, Math.min(8.85, p.x));
      p.offset = 0;
      p.rift = null;
      p.energy = Math.min(100, p.energy + 20);
      if (p.secret) {
        p.secret = false;
        p.rideLift = 0;
        p.cleanShaft = p.shaftHits === 0;
        if (p.cleanShaft) {
          p.score += 1200;
          p.precision += 5;
          charge(p, 45, emit);
        }
        emit('shaftExit');
      } else {
        emit('mineExit');
        if (p.cells - p.mineCells >= 10 && p.minePenalty === p.penalty) reward(p, emit);
      }
    }
  } else {
    const r = inside(p.s);
    if (r && prev < r.start) {
      if (p.training && p.to === r.start) {
        finish(p, emit);
        return;
      }
      if (r.final && !p.committed) {
        crash(p, 'drop', emit);
        return;
      }
      if (r.final && !p.hang) {
        launch(p, false);
        emit('jump');
      }
      p.spill = p.tumble = p.turn = p.slideTime = p.drift = 0;
      enter(p, r, emit);
      if (p.gliding) {
        finish(p, emit);
        return;
      }
    }
  }

  seismic(p, prev, hit, emit);
  incidents(p, prev, hit, emit);
  const wantsTrick = trickPressed;
  const lip =
    !p.hang &&
    !p.spill &&
    (k.jump || wantsTrick) &&
    p.items.find(
      (o) => o.kind === 'ramp' && !o.done && o.s - p.s >= 0 && o.s - p.s <= 6 && Math.abs(o.x - p.x) < o.r,
    );
  // Accept a jump throughout the warning. A rider who reacts immediately
  // crouches until the take-off point instead of landing before the cliff.
  const finalApproach = p.s >= collapseAt && p.s < 1920;
  const launchNow = finalApproach && p.committed && 1920 - p.s <= 0.45 * p.speed;
  if (p.spill || p.hang || p.jumpTarget?.done) {
    p.jumpTarget = null;
    p.savedMove = null;
  }
  const target = p.jumpTarget;
  const riverJump =
    target && target.s - p.s <= Math.min(0.5 * p.speed, 0.79 * Math.max(18, p.speed) - target.r);
  const takeoff =
    (finalApproach ? launchNow : target ? riverJump : k.jump || wantsTrick) && !p.hang && !p.spill;
  function ramp(o) {
    launch(p, true);
    p.speed = Math.min(49 + 8 * p.flowPower, p.speed + 4);
    p.energy = Math.min(100, p.energy + 12);
    emit('ramp', o);
    o.done = true;
  }
  if (lip) ramp(lip);
  else if (takeoff) {
    if (riverJump) {
      p.speed = Math.max(p.speed, 18);
      if (p.savedMove) k = { ...k, trick: p.savedMove };
      p.savedMove = null;
    }
    p.jumpTarget = null;
    launch(p, false);
    emit('jump');
  }
  const touching = fly(p, k, dt, emit);
  function hit(o, loss) {
    o.impact = p.elapsed;
    if (p.hit > 0) return;
    breakFlow(p, emit);
    p.hit = 1.02;
    p.styleStreak = 0;
    if (p.hang) p.spoiled = true;
    p.shake = 1;
    const tumble =
      !p.rift &&
      !p.hang &&
      (o.kind === 'slide' ||
        o.kind === 'wreck' ||
        (o.kind === 'rock' && p.speed > 36 && Math.abs(p.x - o.x) < o.r * 0.7));
    if (tumble) spill(p, Math.sign(p.x - o.x) || Math.sign(p.x), emit);
    else p.speed = 11;
    p.lean *= 0.45;
    p.energy = Math.max(0, p.energy - 12);
    if (!p.training) p.remaining -= loss;
    p.penalty += loss;
    p.chain = 0;
    emit('hit', o, loss);
  }
  for (const o of p.items) {
    const d = o.s - p.s;
    if (d > 105) break;
    if (o.done || o.s < p.from || o.s >= p.to) continue;
    const dx = Math.abs(o.x - p.x);
    if (p.secret || (inside(o.s) ?? null) !== p.rift) continue;
    const central = Math.abs(p.x) <= p.level.width / 2;
    if (o.kind === 'bomb' && !o.warned && d < Math.max(50, p.speed * 2.7)) {
      o.warned = true;
      emit('eruption', o);
    }
    if (o.kind === 'break') {
      if (central && !o.warned && d <= 65) {
        o.warned = true;
        if (d > 0) {
          p.shake = Math.max(p.shake, 0.51);
          emit('fracture', o);
        }
      }
      if (d <= 0 && d >= -o.r && central && p.x * o.x > 0.5 && p.air < 0.1) {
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
      if (d <= 0 && d >= -o.r && central && p.air < 0.1 && p.vy <= 0) {
        hit(o, 4);
        o.done = true;
      }
      if (d < -o.r && !o.done) {
        if (central && p.hang) {
          p.overLava = true;
          if (p.air < 1.15) {
            p.skims++;
            emit('skim');
            charge(p, 26, emit);
          }
        }
        emit('clear', o);
        o.done = true;
      }
      continue;
    }
    if (o.kind === 'cut' && d <= 0 && prev < o.s && dx <= o.r && !p.hit && !p.spill) {
      o.done = true;
      cut(p, o, emit);
    } else if (o.kind === 'flag' && d <= 0 && prev < o.s && dx <= o.r) {
      o.done = true;
      p.flags++;
      p.score += 350;
      p.energy = Math.min(100, p.energy + 15);
      emit('flag', o);
      charge(p, 35, emit);
    } else if (o.kind === 'cell') {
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
    } else if (o.kind === 'ramp' && d <= 3.5 && d >= 0 && dx < o.r && !p.hang && !p.spill) {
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
        charge(p, 32, emit);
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
  updateHazards(p, dt, hit, emit);
  if (touching) land(p, emit);
  finish(p, emit);
}
function finish(p, emit) {
  if (p.status !== 'ride') return;
  if (!p.training && (p.remaining <= 0 || p.wave >= p.s)) {
    p.cause = p.wave >= p.s ? 'wave' : 'time';
    p.remaining = Math.max(0, p.remaining);
    p.status = 'lose';
    emit('lose');
  } else if (p.s >= p.to) {
    p.status = 'win';
    emit('win');
  }
}
