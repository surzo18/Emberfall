// Distance along the descent in metres. X is measured from the local centre.
export const caldera = {
  id: 'caldera',
  name: 'Kaldera',
  length: 2360,
  seconds: 86,
  width: 19,
  sections: ['Hrana krátera', 'Čadičový kaňon', 'Lávové polia', 'Posledný zlom'],
  gates: [560, 1160, 1770],
  rivers: [258, 682, 989, 1312, 1577, 1872, 2110, 2260],
  // [distance, lateral position, radius]. Keep a readable escape route on either side.
  basalt: [
    [46, -5, 2.1],
    [95, 1, 2.7],
    [145, 6, 2.5],
    [193, -2, 2.1],
    [318, 4, 3],
    [365, -4, 2.8],
    [425, 0, 2.4],
    [425, 7, 2],
    [497, -5, 2.6],
    [610, 2, 3],
    [746, -3, 3.2],
    [790, 5, 3],
    [855, -5, 2.4],
    [899, 0, 3.4],
    [1063, 4, 3.4],
    [1106, -3, 2],
    [1212, -5, 2.8],
    [1212, 4.7, 2.5],
    [1253, 1, 2],
    [1380, -2, 3],
    [1427, 5, 3],
    [1495, -5, 2.8],
    [1640, 2, 3.5],
    [1700, -3, 3.1],
    [1814, 5, 3],
    [1943, -3, 2.8],
    [1943, 6, 2.6],
    [1987, 4, 2.7],
    [2034, -2, 2.3],
    [2181, 1, 3],
    [2314, -4, 2.6],
  ],
  ramps: [
    [164, 0],
    [387, 2],
    [813, -2],
    [1126, 3],
    [1458, -1],
    [1730, 3],
    [2008, -4],
  ],
  bombs: [
    [341, 0],
    [473, 3],
    [774, 0],
    [931, -3],
    [1090, 2],
    [1355, 5],
    [1479, 1],
    [1667, -3],
    [1909, 1],
    [2070, 4],
    [2147, -3],
    [2230, 1],
  ],
  caches: [
    [15, 1],
    [71, -4],
    [116, -4],
    [171, 0],
    [207, 5],
    [290, -3],
    [400, 2],
    [454, -5],
    [525, 1],
    [585, -4],
    [643, -4],
    [704, 4],
    [801, -2],
    [873, 4],
    [950, 4],
    [1030, -4],
    [1133, 3],
    [1184, 0],
    [1278, -4],
    [1341, 0],
    [1400, -5],
    [1464, -1],
    [1523, 3],
    [1610, -4],
    [1729, 3],
    [1840, 0],
    [1920, 1],
    [2012, -4],
    [2082, -4],
    [2165, 6],
    [2216, -4],
    [2291, 3],
  ],
};
export const center = (s) =>
  16 * Math.sin(s * 0.009) + 10 * Math.sin(s * 0.018 - 0.8) + 4 * Math.cos(s * 0.033);
export const elevation = (s) => -s * 0.253 + 2.6 * Math.sin(s * 0.034) + 0.55 * Math.cos(s * 0.078);
export const floor = (s, x) =>
  elevation(s) + 0.0065 * x * x + 0.031 * x * Math.sin(s * 0.025) + 0.055 * Math.sin(x * 1.6 + s * 0.55);
export function objects(level) {
  let list = [];
  function add(kind, s, x = 0, r = 1) {
    list.push({ kind, s, x, r, index: list.length });
  }
  level.basalt.forEach((a) => add('rock', ...a));
  level.rivers.forEach((s, i) => add('river', s, 0, 6 + i * 0.47));
  level.ramps.forEach((a) => add('ramp', ...a, 2.85));
  level.bombs.forEach((a) => add('bomb', ...a, 2.75));
  level.gates.forEach((s) => add('gate', s));
  level.caches.forEach(([s, x], i) => {
    for (let j = 0; j < (i % 3 === 0 ? 3 : 2); j++) add('cell', s + 7 * j, x, 1.9);
  });
  add('end', level.length);
  return list.sort((a, b) => a.s - b.s);
}
export function fresh(level = caldera) {
  return {
    level,
    items: objects(level),
    s: 0,
    x: 0,
    vx: 0,
    speed: 13,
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
    queue: 0,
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
  p.hit = Math.max(0, p.hit - dt);
  p.shake = Math.max(0, p.shake - dt * 3);
  if (k.jump) p.queue = 0.14;
  if (p.queue > 0 && p.air === 0) {
    p.vy = 9.6;
    p.queue = 0;
    emit('jump');
  }
  p.queue = Math.max(0, p.queue - dt);
  if (!k.boost || p.energy >= 15) p.lock = false;
  const active = k.boost && p.energy > 0 && !p.lock && !k.brake;
  if (active && p.boost < 0.02) emit('boost');
  p.boost = Math.max(0, Math.min(1, p.boost + dt * (active ? 6 : -4)));
  p.energy = Math.min(100, Math.max(0, p.energy + (active ? -29 : 1.55) * dt));
  if (p.energy <= 0) p.lock = true;
  const target = k.brake ? 13 : 27 + 2.4 * Math.sin(p.s * 0.014) + p.boost * 18;
  p.speed += (target - p.speed) * Math.min(1, dt * (k.brake ? 3.5 : active ? 2.45 : 1.3));
  p.vx += (k.steer * (k.brake ? 10 : 14) - p.vx) * dt * (p.air > 0 ? 5 : 10);
  p.lean += (k.steer - p.lean) * dt * 6.8;
  const edge = p.level.width / 2 - 0.65;
  p.x = Math.min(edge, Math.max(-edge, p.x + p.vx * dt));
  if (Math.abs(p.x) >= edge && p.vx * p.x > 0) {
    p.vx = 0;
    p.speed = Math.max(12, p.speed - dt * 21);
  }
  p.s += p.speed * dt;
  p.progress = Math.min(1, p.s / p.level.length);
  if (p.vy !== 0 || p.air > 0) {
    p.air += p.vy * dt - 11.5 * dt * dt;
    p.vy -= 23 * dt;
    if (p.air <= 0) {
      p.air = p.vy = 0;
      p.shake = 0.32;
      emit('land');
    }
  }
  function hit(o, loss) {
    o.impact = p.elapsed;
    if (p.hit > 0) return;
    p.hit = 1.02;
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
    if (o.kind === 'bomb' && !o.warned && d < Math.max(50, p.speed * 2.7)) {
      o.warned = true;
      emit('eruption', o);
    }
    if (o.kind === 'river' && !o.warned && d < Math.max(35, p.speed * 1.53)) {
      o.warned = true;
      emit('warn', o);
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
    } else if (o.kind === 'ramp' && d <= 3.5 && d >= 0 && dx < o.r && p.air < 0.25) {
      p.vy = 13;
      p.speed += 4;
      p.energy = Math.min(100, p.energy + 12);
      emit('ramp', o);
      o.done = true;
    } else if (o.kind === 'rock' || o.kind === 'bomb') {
      if (dx * dx + d * d < (o.r + 0.32) ** 2 && p.air < o.r * 1.13) {
        hit(o, 3);
        o.done = true;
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
  if (p.remaining <= 0) {
    p.remaining = 0;
    p.status = 'lose';
    emit('lose');
  } else if (p.s >= p.level.length) {
    p.status = 'win';
    emit('win');
  }
}
