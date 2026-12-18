import { vent } from './highland.js';
// Do not give a lateral instruction about a distant jet while an intervening
// rock or landing requires another line. Prefer physical location over advice.
export function nearbyThreat(p) {
  const o = p.threat;
  if (!o || Math.abs(p.x) > 9.5) return '';
  const distance = Math.ceil(o.s - p.s);
  if (distance > p.speed * 1.7 + 10) return '';
  const blocked = p.items.some(
    (a) =>
      !a.done &&
      ['rock', 'bomb', 'crate', 'break', 'river'].includes(a.kind) &&
      a.s >= p.s - a.r &&
      a.s < o.s - 4,
  );
  if (blocked) return '';
  const label = o.kind === 'jet' ? 'Gejzír' : 'Balvan';
  return label + (o.x > 0 ? ' vpravo' : ' vľavo') + '  ·  ' + distance + ' m';
}
export function localCue(p, touch) {
  const key = touch ? '↑' : 'ENTER';
  if (p.spill > 0.31) return p.spill > 1.05 ? 'Pád!' : key + '  •  Postav sa';
  if (p.trick || p.rear || p.gliding || p.free) return '';
  const o = p.slides.find((a) => !a.struck && a.s - p.s < 121 && a.s > p.s);
  if (o && (o.inner < 5 || p.x * o.side > 8)) {
    return o.side === 1 ? 'Zával vpravo' : 'Zával vľavo';
  }
  if (vent > p.s && vent - p.s < 74 && Math.abs(p.x) < 14) return 'Výduch  •  Priprav sa na skok';
  if (p.s < 0 && p.s > -110 && Math.abs(p.x) > 13) return p.x > 0 ? '←  Do sedla' : 'Do sedla  →';
  return '';
}
