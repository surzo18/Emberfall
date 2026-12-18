// The three cuts align with the terrain chunks. +X is the player's right.
export const rifts = [
  { id: 0, start: 160, end: 480, side: -1, final: false, name: 'Zuby kaldery' },
  { id: 1, start: 1040, end: 1360, side: 1, final: false, name: 'Čierna štrbina' },
  { id: 2, start: 1840, end: 2160, side: 0, final: true, name: 'Bez návratu' },
];
export const lastLanding = rifts.find((r) => r.final).end;
export const collapseAt = rifts.find((r) => r.final).start - 57;
export const smooth = (x) => {
  const a = Math.max(0, Math.min(x, 1));
  return a * a * (3 - 2 * a);
};
export const inside = (s) => rifts.find((r) => s >= r.start && s < r.end);
export function mineOffset(r, s) {
  const u = Math.max(0, Math.min(1, (s - r.start) / (r.end - r.start)));
  return r.side * (4.75 + 22 * Math.sin(Math.PI * u) ** 2);
}
export function approach(s) {
  return rifts.find((r) => s < r.start && r.start - s < 99);
}
export function openSky(s) {
  return rifts.reduce(
    (k, r) => Math.max(k, smooth((s - r.start + 82) / 78) * smooth((r.end + 48 - s) / 46)),
    0,
  );
}
export function lineAcross(s, base) {
  for (const r of rifts) {
    if (s < r.start - 48 || s > r.end + 48) continue;
    const mix = smooth((s - r.start + 48) / 48) * smooth((r.end + 48 - s) / 48);
    const line = base(r.start) + ((base(r.end) - base(r.start)) * (s - r.start)) / (r.end - r.start);
    return base(s) * (1 - mix) + line * mix;
  }
  return base(s);
}
// Flight stations are measured from the virtual plane connecting both lips.
const courses = [
  [
    [8, 1],
    [19, 6],
    [9, -4],
    [20, 1],
    [5, 0],
  ],
  [
    [-10, 1],
    [-22, -6],
    [-8, 6],
    [-17, -3],
    [-5, 0],
  ],
  [
    [-6, 1],
    [13, -6],
    [-12, 5],
    [9, -4],
    [0, 0],
  ],
];
export const arch = (r, s) =>
  12 * Math.sin(Math.PI * Math.max(0, Math.min(1, (s - r.start) / (r.end - r.start))));
export function targets(variant = 0) {
  return rifts.map((r) => {
    const rings = courses[r.id].map(([x, y], i) => {
      const s = r.start + [53, 108, 165, 222, 279][i];
      const change = variant && i > 0 && i < 4;
      return {
        s,
        x: change && r.final ? -x : x,
        y: arch(r, s) + (change ? -y : y),
        radius: i === 4 ? 6.6 : 5.7,
      };
    });
    const stacks = rings.slice(1, 4).map((ring, i) => ({
      s: ring.s,
      x: ring.x + (r.final ? (ring.x > 0 ? -15 : 15) : -r.side * (i === 1 ? 14 : -13)),
      r: 4.7,
      top: ring.y + 9,
    }));
    return { rings, stacks };
  });
}
export function freshRoutes(variant = 0) {
  return {
    paths: targets(variant),
    rift: null,
    gliding: false,
    wings: 0,
    dive: 0,
    lift: 0,
    altitude: 0,
    ringCount: 0,
    ringStreak: 0,
    ringBest: 0,
    flights: 0,
    mines: 0,
    choices: [],
    offset: 0,
    entryHeight: 0,
    flightX: 0,
  };
}
export function enter(p, r, emit) {
  p.rift = r;
  p.gliding = r.final || p.x * r.side <= 0;
  p.choices.push(p.gliding ? 'Let' : 'Baňa');
  if (!p.gliding) {
    p.mines++;
    p.offset = mineOffset(r, p.s);
    p.x -= p.offset;
    emit('mine');
    return;
  }
  p.flights++;
  p.entryHeight = p.air;
  p.flightX = p.x;
  p.speed = Math.max(p.speed, 32);
  p.lift = p.altitude = p.ringStreak = p.brake = 0;
  p.rear = false;
  emit('spread');
}
const clamp = (v, n) => Math.max(-n, Math.min(n, v));
export function soar(p, k, dt, emit) {
  const r = p.rift,
    prev = p.s;
  const steer = k.steer || 0;
  const dive = Number(!!k.boost) - Number(!!k.brake);
  p.dive += (dive - p.dive) * (1 - Math.exp(-4.3 * dt));
  p.boost += (Math.max(0, p.dive) - p.boost) * (1 - Math.exp(-4 * dt));
  p.speed += (45 + 10 * p.dive - p.speed) * (1 - Math.exp(-1.75 * dt));
  p.s += p.speed * dt;

  const out = smooth((r.end - p.s) / 57);
  const spread = smooth((p.s - r.start) / 25);
  p.wings = spread * out;
  p.vx += (steer * 26 - p.vx) * (1 - Math.exp(-5.3 * dt));
  p.lean += (steer * 0.6 + p.vx / 65 - p.lean) * (1 - Math.exp(-5 * dt));
  // Deflect away from the mine and the high cliffs. Relax into the
  // landing chute over the final 57 m, retaining the chosen exit line.
  const width = smooth((p.s - r.start) / 64);
  const left = r.side === -1 ? 0 : -9 - 23 * width;
  const right = r.side === 1 ? 0 : 9 + 23 * width;
  p.flightX = Math.max(left, Math.min(right, p.flightX + p.vx * dt));
  const dist = Math.abs(p.flightX);
  p.x = clamp(p.flightX, 7.8) + Math.sign(p.flightX) * Math.max(0, dist - 7.8) * out;
  p.lift += (-p.dive * 12 - p.lift - 0.8 * p.altitude) * (1 - Math.exp(-4 * dt));
  p.altitude = clamp(p.altitude + p.lift * dt, 13);
  p.air = arch(r, p.s) + p.altitude * spread * out + p.entryHeight * (1 - spread);
  const path = p.paths[r.id];
  for (const o of path.rings)
    if (prev < o.s && p.s >= o.s) {
      const d = Math.hypot(o.x - p.x, o.y - p.air);
      o.cleared = d < o.radius;
      if (o.cleared) {
        p.ringCount++;
        p.ringStreak++;
        p.ringBest = Math.max(p.ringBest, p.ringStreak);
        const value = 200 * p.ringStreak;
        p.score += value;
        p.energy = Math.min(100, p.energy + 10);
        p.speed = Math.min(58, p.speed + 4);
        emit('hoop', o, value);
      } else {
        p.ringStreak = 0;
        emit('missRing');
      }
    }
  for (const o of path.stacks)
    if (!o.struck && Math.hypot(p.s - o.s, p.x - o.x) < o.r && p.air < o.top) {
      o.struck = true;
      p.shake = 1;
      p.hit = 0.85;
      p.speed = 24;
      p.energy = Math.max(0, p.energy - 12);
      p.remaining -= 3;
      p.penalty += 3;
      p.ringStreak = p.styleStreak = p.chain = 0;
      emit('strike', o, 3);
    }
  if (p.s >= r.end) {
    const clean = Math.abs(p.flightX) < 10 && Math.abs(p.altitude) < 8;
    if (clean) {
      p.score += 350;
      p.energy = Math.min(100, p.energy + 15);
      p.speed = 46;
      p.shake = Math.max(0.31, p.shake);
    } else {
      p.speed = 22;
      p.shake = 0.62;
      p.remaining -= 2;
      p.penalty += 2;
      p.styleStreak = p.chain = 0;
    }
    p.gliding = false;
    p.rift = null;
    p.air = p.wings = p.dive = p.lift = p.altitude = p.vx = p.vy = 0;
    p.touchdown = p.elapsed;
    emit(clean ? 'flare' : 'rough');
  }
}
