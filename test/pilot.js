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
    jump:
      (p.s >= 1898 && p.s < 1920 && !p.committed) || (!!river && river.s - p.s < 0.34 * p.speed && !p.hang),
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

// Follow either the thermal updraft or the three outside time gates.
export function plan(p, route = 0, style = 0) {
  const k = pilot(p, !!(route & (p.s < 750 ? 1 : 2)));
  const s = p.s;
  function aim(x, f = 0.16, eps = 1.1) {
    const dx = x - p.x - f * p.vx;
    k.steer = Math.abs(dx) < eps ? 0 : Math.sign(dx);
  }
  if (s < 0) {
    const side = -p.slides[0]?.side || 1;
    let target = 0;
    if (style > 0) target = s < -475 ? 24 * side : s < -245 ? 29 * side : s < -90 ? 21 * side : 0;
    else if (s > -454 && s < -315) target = side * 12;
    aim(target, 0.29);
    if (p.hang && p.airLeft > 1 && !p.trick && style === 0) k.trick = 'back';
  } else if (p.secret) {
    const target = s < 1116 ? -2.6 : s < 1192 ? 2.6 : s < 1269 ? -2.6 : 0;
    aim(target, 0.15, 0.65);
  } else if (route & 4 && s > 966 && s < 1040) aim(0, 0.15, 0.55);
  else if (s > 32 && s < 87) aim(6);
  else if (s > 650 && s < 737) aim(5);
  else if (s > 735 && s < 802) aim(-5);
  else if (s > 802 && s < 850) aim(2);
  else if (s > 1440 && s < 1507) aim(6);
  else if (s > 1637 && s < 1672) aim(5);
  else if (s > 1740 && s < 1820) aim(-p.slides.at(-1).side * 5);
  else if (s > 2386 && s < 2415) aim(-6);
  if (s > 1462 && s < 1507 && p.variant) aim(-0.6);
  if (s > 2348 && s < 2386 && p.variant) aim(1.7);
  if (p.spill) k.jump = p.spill < 1;
  return k;
}
