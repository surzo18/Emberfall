import { resultTime } from './flow.js';
import { rotation } from './freestyle.js';
import { floor } from './course.js';

export const goldRun = (p) =>
  p.status === 'win' && !p.training && p.cleanShaft === true && p.grabs > 0 && p.grinds > 0 && p.walls > 0;

export function rank(p) {
  if (p.training || p.status !== 'win') return null;
  const time = resultTime(p);
  if (time < 80 && !p.penalty && p.score >= 6000 && p.landed >= 1) return 'S';
  if (time < 88 && p.score >= 3000) return 'A';
  if (time < 95) return 'B';
  return time < 100 ? 'C' : 'D';
}
export const gearLevel = (grade) => (grade === 'S' || grade === 'A' ? 2 : grade ? 1 : 0);

// One sample per 50 ms of simulation, in world coordinates relative to
// the course centre. Save the actual route even when the next layout differs.
export function capture(track, p) {
  const last = track.at(-1);
  if (last && (last[0] >= p.elapsed || (p.status !== 'win' && p.elapsed - last[0] < 0.0495))) return;
  const { spin, flip } = rotation(p.stable ? { ...p, stable: false } : p);
  track.push(
    [
      p.elapsed,
      p.s,
      p.x + p.offset,
      floor(p.s, p.x) + p.air + p.rideLift,
      p.lean,
      p.wings,
      spin,
      flip,
      p.tuck,
      p.compress,
    ].map((v) => Math.round(v * 1000) / 1000),
  );
}
export function validRecord(record, length, start = 0) {
  const path = record?.path;
  return (
    Number.isFinite(record?.time) &&
    record.time > 0 &&
    Array.isArray(path) &&
    path.length >= 2 &&
    path.length <= 3000 &&
    path[0]?.[0] === 0 &&
    path[0]?.[1] === start &&
    path.at(-1)?.[1] >= length &&
    path.at(-1)[1] < length + 1 &&
    path.every(
      (a, i) =>
        Array.isArray(a) &&
        a.length === 10 &&
        a.every((v) => Number.isFinite(v) && Math.abs(v) < 4000) &&
        (!i || (path[i - 1][0] < a[0] && path[i - 1][1] < a[1])),
    )
  );
}
function interpolate(path, key, value) {
  let lo = 0,
    hi = path.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (path[mid][key] > value) hi = mid;
    else lo = mid;
  }
  const a = path[lo],
    b = path[hi],
    u = Math.min(1, Math.max(0, (value - a[key]) / (b[key] - a[key])));
  return a.map((v, i) => {
    const d = b[i] - v;
    // Unwrap a full trick back to its neutral pose via the shortest arc.
    return v + u * (i === 6 || i === 7 ? Math.atan2(Math.sin(d), Math.cos(d)) : d);
  });
}
export function replay(path, p) {
  const gap = p.elapsed - interpolate(path, 1, p.s)[0];
  if (p.elapsed > path.at(-1)[0]) return { gap, pose: null };
  const [, s, x, y, lean, wings, spin, flip, tuck, compress] = interpolate(path, 0, p.elapsed);
  return { gap, pose: { s, x, y, lean, wings, spin, flip, tuck, compress } };
}
