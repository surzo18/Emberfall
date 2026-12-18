import { charge } from './flow.js';
import { smooth } from './routes.js';

// Both the terrain mesh and the rider sample the same steepening berm.
export const bankZone = (s) => smooth((s + 490) / 32) * smooth((-363 - s) / 32);
export function wallRise(s, x) {
  const edge = Math.max(0, Math.abs(x) - 17);
  return bankZone(s) * (edge < 11 ? edge * edge * 0.042 : 5.082 + (edge - 11) * 0.924);
}
export const shaft = [
  { s: 1114, side: 1 },
  { s: 1190, side: -1 },
  { s: 1266, side: 1 },
];
// Separate the lower portal from the bridge supports. At the coastward
// lip the tracks rejoin on opposite halves of the slope.
export const shaftOffset = (s) =>
  -2.65 * smooth((s - 1040) / 20) * smooth((1110 - s) / 32) - 4.82 * smooth((s - 1280) / 54);
export const depth = (s) => -17 * smooth((s - 1040) / 75) * smooth((1360 - s) / 75);
export function freshLines() {
  return {
    wall: 0,
    rail: 0,
    rideLift: 0,
    bankRun: 0,
    railRun: 0,
    grinds: 0,
    walls: 0,
    grabs: 0,
    secret: false,
    cleanShaft: false,
    shaftHits: 0,
    crouch: 0,
    committed: false,
    wreckHit: null,
  };
}
export function rideLines(p, k, dt, prev, emit) {
  const usable = !p.hit && !p.hang && !p.spill && !k.jump && !k.trick && p.speed >= 16;
  const side = Math.sign(p.x);
  const bank = bankZone(p.s) * smooth((Math.abs(p.x) - 17) / 10);
  const ease = 1 - Math.exp(-dt * 12);
  p.wall += ((usable ? side * bank : 0) - p.wall) * ease;
  const length = p.s - prev;
  if (usable && bank > 0.21) {
    const old = p.bankRun;
    p.bankRun += length;
    if (old < 24 && p.bankRun >= 24) {
      p.walls++;
      p.score += 450;
      p.energy = Math.min(100, p.energy + 15);
      emit('wall');
      charge(p, 32, emit);
    }
  } else p.bankRun = 0;
  // Contact is optional. Release steering over the polished rail to lock
  // on, then steer or jump to break free before a crate.
  const onDeck = p.rift && !p.gliding && !p.secret && p.s > p.rift.start + 9 && p.s < p.rift.end - 12;
  const canGrind = onDeck && usable && !k.steer && !k.brake && Math.abs(Math.abs(p.x) - 1.64) < 0.74;
  if (canGrind) {
    p.x += (side * 1.64 - p.x) * ease;
    p.vx *= 1 - ease;
    const old = p.railRun;
    p.railRun += length;

    if (old < 26 && p.railRun >= 26) {
      p.grinds++;
      p.score += 300;
      p.energy = Math.min(100, p.energy + 10);
      emit('grind');
      charge(p, 18, emit);
    }
  } else p.railRun = 0;
  p.rail += (Number(canGrind) - p.rail) * ease;
  p.rideLift = p.secret ? depth(p.s) : p.rail * 0.16;
}
export function incidents(p, prev, hit, emit) {
  if (p.free) return;
  const x = p.pattern & 1 ? -8 : 8;
  if (prev < -495 && p.s >= -495) {
    p.shake = Math.max(0.52, p.shake);
    emit('quake', { side: Math.sign(x) });
  }
  if (prev < -419 && p.s >= -419 && Math.abs(p.x - x) <= 5.2 && p.air <= 2.5) {
    p.wreckHit = p.elapsed;
    hit({ kind: 'wreck', s: -419, x }, 3);
  }
  if (prev < 947 && p.s >= 947) {
    p.shake = Math.max(0.56, p.shake);
    emit('quake', { side: 0 });
  }
  if (p.secret)
    for (const { s, side } of shaft) {
      if (prev < s - 48 && p.s >= s - 48) emit('shutter', { side });
      if (prev < s && p.s >= s && p.x * side > -0.75) {
        p.shaftHits++;
        hit({ kind: 'girder', s, x: side * 2 }, 3);
      }
    }
}
