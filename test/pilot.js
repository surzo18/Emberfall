import { approach, arch } from '../src/routes.js';
const direction = (diff, band) => (Math.abs(diff) < band ? 0 : Math.sign(diff));
export function pilot(p, mine) {
  if (p.gliding) {
    const ring = p.paths[p.rift.id].rings.find((o) => o.s > p.s);
    const target = ring ? ring.y - arch(p.rift, ring.s) : 0;
    const dive = direction(p.altitude + p.lift * 0.24 - target, 1);
    return {
      steer: direction((ring?.x || 0) - p.flightX - p.vx * 0.15, 1.3),
      boost: dive === 1,
      brake: dive === -1,
    };
  }
  const fork = approach(p.s);
  const risk = p.items.find(
    (o) => !o.done && Math.abs(o.x) < 9.5 && o.s >= p.s - 3 && ['rock', 'bomb', 'crate'].includes(o.kind),
  );
  const breakage = p.items.find((o) => o.kind === 'break' && o.s + o.r >= p.s);
  const river = p.items.find((o) => o.kind === 'river' && o.s > p.s);
  let target = 0;
  if (p.rift) {
    if (risk?.kind === 'crate' && risk.s - p.s < 52) target = -risk.x;
  } else if (fork && fork.start - p.s < 70) target = fork.side * (mine ? 4.75 : -4.75);
  else if (breakage && breakage.s - p.s < 44) target = -4 * breakage.x;
  else if (risk && risk.s - p.s < 44) target = risk.x > 0 ? -5 : 5;
  return {
    steer: direction(target - p.x - p.vx * 0.09, 0.77),
    boost: p.energy > 18 || (p.boost > 0.25 && p.energy > 1),
    jump: !!river && river.s - p.s < 0.34 * p.speed && !p.hang,
  };
}

// Take a bonus line around the centre fissures before returning to the tunnel.
export function freeride(p, side) {
  const keys = pilot(p, false);
  if (p.s >= 480 && p.s < 748) {
    const x = side * (p.s < 555 ? 17 : p.s < 616 ? 21 : p.s < 715 ? 16 : 6);
    keys.steer = direction(x - p.x - 0.18 * p.vx, 1);
    keys.jump = false;
  }
  return keys;
}
