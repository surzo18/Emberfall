import { collapseAt, rifts } from './routes.js';
import { vent } from './highland.js';
// The simulation and the prompt share a single acceptance window.
export function jumpRiver(p) {
  if (p.hang || p.spill || p.rift || p.free || Math.abs(p.x) > p.level.width / 2) return null;
  return (
    p.items.find(
      (o) => o.kind === 'river' && !o.done && o.s >= p.s && o.s < p.to && o.s - p.s <= p.speed * 1.04,
    ) || null
  );
}
export function jumpAction(p) {
  if (p.rear || p.free || p.spill || p.gliding || p.hang || p.jumpTarget) return '';
  const cliff = rifts.at(-1).start;
  if (p.s >= collapseAt && p.s < cliff && p.to > cliff && !p.committed) return 'Skoč z útesu';
  return jumpRiver(p) ? 'Preskoč lávu' : '';
}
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
  if (vent > p.s && vent - p.s < 74 && Math.abs(p.x) < 14) return 'Výduch  •  Vyhodí ťa do vzduchu';
  if (p.s < 0 && p.s > -110 && Math.abs(p.x) > 13) return p.x > 0 ? '←  Do sedla' : 'Do sedla  →';
  return '';
}
