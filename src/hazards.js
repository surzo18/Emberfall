// Stations are where the rider would draw level. Leave the centreline and
// the opposite half clear, including the escape line around nearby basalt.
const stations = [
  ['roller', 720, -4.25, 3.38],
  ['jet', 845, -4.05, 3.18],
  ['roller', 1610, 4.25, 3.38],
  ['jet', 1720, -4.05, 3.18],
];

export function freshHazards() {
  return { hazards: stations.map(([kind, s, x, r]) => ({ kind, s, x, r })), threat: null };
}

const clamp = (x) => Math.min(1, Math.max(0, x));

// Use distance for the slide out of the bank and the bounce. In particular
// the roller cannot overtake the rider from behind after braking or pausing.
export function hazardPose(o, position) {
  const d = o.s - position;
  if (o.kind === 'jet') {
    const u = clamp((58 - d) / 22) * clamp((d + 40) / 31);
    return { s: o.s, x: o.x, height: u * u * (3 - 2 * u) };
  }
  const bank = clamp((d - 41) / 48);
  const x = o.x + Math.sign(o.x) * (8.5 * bank * bank + 0.27 * Math.sin(d * 0.12));
  const bounce = d < 41 ? 1.65 * Math.abs(Math.sin((41 - d) * 0.17)) * Math.exp((d - 41) * 0.05) : 0;
  return { s: o.s - 0.46 * d, x, height: 17 * bank * (2 - bank) + bounce };
}

export function updateHazards(p, dt, hit, emit) {
  p.threat = null;
  for (const o of p.hazards) {
    const d = o.s - p.s;
    if (o.done || d > 65) continue;
    if (d < -8) {
      o.done = true;
      continue;
    }
    const roller = o.kind === 'roller';
    if (!o.warned) {
      o.warned = true;
      emit(roller ? 'rumble' : 'geyser', o);
    }
    const pose = hazardPose(o, p.s);
    if (pose.s >= p.s) p.threat = o;
    if (
      Math.hypot(pose.s - p.s, pose.x - p.x) < o.r + 0.32 &&
      (!roller || p.air < pose.height + o.r * 1.93)
    ) {
      o.done = true;
      o.struck = true;
      p.threat = null;
      hit(o, 3);
    }
  }
}
